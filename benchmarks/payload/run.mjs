// Measures the bytes a browser really exchanges with a production build.
// Usage: node benchmarks/payload/run.mjs <label> [--skip-build] [--only=case,case]
import { spawn, spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import { join } from "node:path";
import zlib from "node:zlib";
import { encode } from "@auth/core/jwt";
import { chromium } from "@playwright/test";
import pg from "pg";
import { createPostgresSql } from "../../lib/sql-adapter.mjs";
import { ADMIN_URL, APP_PORT, appEnvironment, AUTH_SECRET, databaseUrl, DATASET_DATABASE, largestTrip, LEADER, MEMBER, OWNER, projectDir, RUN_DATABASE, SHARE_TOKEN } from "./env.mjs";

const label = process.argv[2];
if (!label || label.startsWith("--")) throw new Error("Usage: run.mjs <label> [--skip-build] [--only=a,b]");
const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7).split(",");
const dataset = createPostgresSql(databaseUrl(DATASET_DATABASE));
const LARGE = await largestTrip(dataset);
await dataset.end();
const CONVERSATION = "dff0f4f4-8bda-4162-96a0-481a270ba4e2";
const IDLE_MS = 20_000;

const openNotifications = async (page) => {
  await page.locator('[aria-controls="viewer-notification-panel"]').first().click();
  await page.locator("#viewer-notification-panel").waitFor();
  await page.keyboard.press("Escape");
};
const switchLanguage = (locale) => async (page) => {
  await page.getByTestId("language-switcher").first().selectOption(locale);
  await page.waitForFunction((value) => document.documentElement.lang === value, locale);
};
const openActivityEditor = async (page) => {
  await page.locator('[aria-controls="schedule-editor-new"]:visible').first().click();
  await page.locator("form textarea:visible").first().waitFor();
};

const CASES = [
  { name: "signed-out", viewer: null, path: "/", interactions: { language: switchLanguage("en") } },
  { name: "share-large-trip", viewer: null, path: `/share/${SHARE_TOKEN}`, interactions: { language: switchLanguage("en") } },
  { name: "member-day-trip", viewer: MEMBER, path: "/?trip=kamakura-2026-08-09", interactions: { notifications: openNotifications, language: switchLanguage("en") } },
  { name: "leader-large-trip", viewer: LEADER, path: `/?trip=${LARGE}`, interactions: { notifications: openNotifications, editor: openActivityEditor, language: switchLanguage("en") } },
  { name: "admin-trips", viewer: OWNER, path: `/admin/trips?trip=${LARGE}`, interactions: { language: switchLanguage("en") } },
  { name: "assistant-long-chat", viewer: OWNER, path: `/assistant?trip=${LARGE}&conversation=${CONVERSATION}`, interactions: { language: switchLanguage("en") } },
  { name: "tracker-with-assistant", viewer: OWNER, path: `/?trip=${LARGE}&chat=1&conversation=${CONVERSATION}`, interactions: { notifications: openNotifications, language: switchLanguage("en") } },
].filter((item) => !only || only.includes(item.name));

const resetDatabase = async () => {
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${RUN_DATABASE} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${RUN_DATABASE} TEMPLATE ${DATASET_DATABASE}`);
  await admin.end();
  const client = new pg.Client({ connectionString: databaseUrl(RUN_DATABASE) });
  await client.connect();
  await client.query("UPDATE trip_share_links SET created_at=NOW(), expires_at=NOW()+INTERVAL '60 minutes'");
  await client.end();
};

const nextCli = join(projectDir, "node_modules/next/dist/bin/next");
const environment = appEnvironment();
if (!process.argv.includes("--skip-build")) {
  const build = spawnSync(process.execPath, [nextCli, "build"], { cwd: projectDir, env: environment, stdio: "inherit" });
  if (build.status) process.exit(build.status);
}
await resetDatabase();
const app = spawn(process.execPath, [nextCli, "start", "-p", String(APP_PORT), "-H", "127.0.0.1"], { cwd: projectDir, env: environment, stdio: ["ignore", "ignore", "inherit"] });

// A stand-in for the hosting edge. `next start` leaves route-handler JSON
// uncompressed while Vercel compresses it, so measuring the server directly would
// credit us for savings production already has. The proxy asks the app for plain
// bodies and applies Brotli to compressible types, flushing as chunks arrive.
// Its client sockets are ground truth for bytes in each direction, including
// headers and upgraded (WebSocket) connections; CDP below attributes them.
// Each case gets its own proxy, so cases run concurrently without mixing bytes.
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|manifest\+json|x-ndjson)|image\/svg\+xml)/;
const openProxy = async () => {
  const sockets = new Set();
  const server = http.createServer((request, response) => {
    const upstream = http.request({ host: "127.0.0.1", port: APP_PORT, method: request.method, path: request.url, headers: { ...request.headers, "accept-encoding": "identity" } }, (answer) => {
      const headers = { ...answer.headers };
      const compress = /\bbr\b/.test(request.headers["accept-encoding"] || "") && COMPRESSIBLE.test(headers["content-type"] || "")
        && !headers["content-encoding"] && ![204, 304].includes(answer.statusCode) && request.method !== "HEAD";
      if (!compress) { response.writeHead(answer.statusCode, headers); answer.pipe(response); return; }
      delete headers["content-length"];
      response.writeHead(answer.statusCode, { ...headers, "content-encoding": "br" });
      const brotli = zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
      brotli.pipe(response);
      answer.on("data", (chunk) => { brotli.write(chunk); if (!headers.etag) brotli.flush(); });
      answer.on("end", () => brotli.end());
      answer.on("error", () => response.destroy());
    });
    upstream.on("error", () => response.destroy());
    response.on("close", () => upstream.destroy());
    request.pipe(upstream);
  });
  server.on("connection", (socket) => sockets.add(socket));
  server.on("upgrade", (request, socket, head) => {
    const upstream = net.connect(APP_PORT, "127.0.0.1", () => {
      const lines = [`${request.method} ${request.url} HTTP/1.1`];
      for (let index = 0; index < request.rawHeaders.length; index += 2) lines.push(`${request.rawHeaders[index]}: ${request.rawHeaders[index + 1]}`);
      upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
      upstream.write(head);
      upstream.pipe(socket); socket.pipe(upstream);
    });
    for (const [one, other] of [[socket, upstream], [upstream, socket]]) one.on("error", () => other.destroy());
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const wire = () => [...sockets].reduce((total, socket) => ({ up: total.up + socket.bytesRead, down: total.down + socket.bytesWritten }), { up: 0, down: 0 });
  return { wire, server, baseUrl: `http://127.0.0.1:${server.address().port}` };
};

const category = (url, type) => {
  const { pathname, searchParams } = new URL(url);
  if (pathname.startsWith("/api/")) return "api";
  if (searchParams.has("_rsc")) return "rsc";
  if (type === "Document") return "document";
  if (type === "Font" || /\.woff2?$/.test(pathname)) return "font";
  if (pathname.endsWith(".js")) return "script";
  if (pathname.endsWith(".css")) return "style";
  return "other";
};
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const summarize = (rows, wireBytes) => ({
  requests: rows.length,
  wireDown: wireBytes.down,
  wireUp: wireBytes.up,
  compressed: sum(rows, "compressed"),
  uncompressed: sum(rows, "uncompressed"),
  webSocket: sum(rows.filter((row) => row.category === "websocket"), "compressed"),
  byCategory: Object.fromEntries([...new Set(rows.map((row) => row.category))].sort().map((name) => {
    const subset = rows.filter((row) => row.category === name);
    return [name, { requests: subset.length, compressed: sum(subset, "compressed"), uncompressed: sum(subset, "uncompressed") }];
  })),
  requestsDetail: rows.map(({ method, url, status, category: kind, compressed, uncompressed }) => ({ method, url, status, category: kind, compressed, uncompressed }))
    .sort((left, right) => right.compressed - left.compressed),
});

async function measureCase(browser, definition) {
  const { wire, server, baseUrl } = await openProxy();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "vi-VN", timezoneId: "Asia/Tokyo" });
  if (definition.viewer) {
    const value = await encode({ token: { ...definition.viewer, sub: definition.viewer.email }, secret: AUTH_SECRET, salt: "authjs.session-token" });
    await context.addCookies([{ name: "authjs.session-token", value, url: baseUrl, httpOnly: true, sameSite: "Lax" }]);
  }
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${new URL(response.url()).pathname}`); });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  const requests = new Map();
  cdp.on("Network.requestWillBeSent", ({ requestId, request, type }) => requests.set(requestId, { method: request.method, url: request.url.replace(baseUrl, ""), category: category(request.url, type), status: 0, compressed: 0, uncompressed: 0, cached: false }));
  cdp.on("Network.requestServedFromCache", ({ requestId }) => { if (requests.has(requestId)) requests.get(requestId).cached = true; });
  cdp.on("Network.responseReceived", ({ requestId, response }) => {
    const row = requests.get(requestId);
    if (row) { row.status = response.status; if (response.fromDiskCache || response.fromPrefetchCache) row.cached = true; }
  });
  cdp.on("Network.dataReceived", ({ requestId, dataLength, encodedDataLength }) => { const row = requests.get(requestId); if (row) { row.uncompressed += dataLength; row.streamed = (row.streamed || 0) + encodedDataLength; } });
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => { const row = requests.get(requestId); if (row) row.compressed = encodedDataLength; });
  cdp.on("Network.webSocketCreated", ({ requestId, url }) => requests.set(requestId, { method: "WS", url, category: "websocket", status: 101, compressed: 0, uncompressed: 0 }));
  for (const event of ["webSocketFrameReceived", "webSocketFrameSent"]) cdp.on(`Network.${event}`, ({ requestId, response }) => {
    const row = requests.get(requestId);
    if (row) { row.compressed += response.payloadData.length; row.uncompressed += response.payloadData.length; }
  });

  const phase = async (action, settle = 1_500) => {
    requests.clear();
    const start = wire();
    await action();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(settle);
    const rows = [...requests.values()].filter((row) => !row.cached && !/^(data|blob):/.test(row.url));
    const end = wire();
    return summarize(rows, { down: end.down - start.down, up: end.up - start.up });
  };
  const visibleText = () => page.evaluate(() => document.body.innerText);

  const result = { name: definition.name, path: definition.path.replace(SHARE_TOKEN, "<token>") };
  result.coldLoad = await phase(() => page.goto(`${baseUrl}${definition.path}`));
  const text = await visibleText();
  result.refocus = await phase(() => page.evaluate(() => window.dispatchEvent(new Event("focus"))));
  result.idle = await phase(() => page.waitForTimeout(IDLE_MS), 0);
  result.interactions = {};
  for (const [name, action] of Object.entries(definition.interactions)) result.interactions[name] = await phase(() => action(page));
  await context.addCookies([{ name: "travel-plan-locale", value: "vi", url: baseUrl }]);
  result.warmReload = await phase(() => page.goto(`${baseUrl}${definition.path}`));
  result.problems = problems;
  await context.close();
  server.close();
  return { result, text };
}

const kb = (bytes) => (bytes / 1024).toFixed(1).padStart(8);
let browser;
try {
  for (let attempt = 0; ; attempt += 1) {
    try { if ((await fetch(`http://127.0.0.1:${APP_PORT}/requests`)).status < 500) break; } catch { /* Server is starting. */ }
    if (attempt > 60) throw new Error("The production server did not start");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  browser = await chromium.launch();
  const results = [];
  // Rendered text contains the itinerary itself, so it stays out of Git.
  const textDirectory = join(projectDir, ".payload-bench", label);
  await mkdir(textDirectory, { recursive: true });
  console.log("KiB on the wire (down)      cold  uncompr  refocus     idle interact   reload");
  const measured = await Promise.all(CASES.map((definition) => measureCase(browser, definition)));
  for (const [index, { result, text }] of measured.entries()) {
    const definition = CASES[index];
    results.push(result);
    await writeFile(join(textDirectory, `${definition.name}.txt`), text);
    const interactions = Object.values(result.interactions).reduce((total, item) => total + item.wireDown, 0);
    console.log(definition.name.padEnd(24), kb(result.coldLoad.wireDown), kb(result.coldLoad.uncompressed), kb(result.refocus.wireDown), kb(result.idle.wireDown), kb(interactions), kb(result.warmReload.wireDown), result.problems.length ? `! ${result.problems.join("; ")}` : "");
  }
  if (!only) await writeFile(join(projectDir, "benchmarks/payload/results", `${label}.json`), `${JSON.stringify({ label, recordedAt: new Date().toISOString(), idleMs: IDLE_MS, cases: results }, null, 2)}\n`.replaceAll(LARGE, "<large-trip>"));
  else await writeFile(join(textDirectory, "partial.json"), JSON.stringify(results, null, 2));
} finally {
  await browser?.close();
  app.kill("SIGTERM");
}
