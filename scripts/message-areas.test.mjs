import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { localeMessages } from "../lib/i18n.mjs";
import { catalogs } from "../lib/messages/index.mjs";
import { SERVER_MESSAGE_KEYS as adminMessages } from "../lib/i18n-admin.mjs";
import { SERVER_MESSAGE_KEYS as assistantMessages } from "../lib/i18n-assistant.mjs";
import { SERVER_MESSAGE_KEYS as invitationMessages } from "../lib/i18n-invitations.mjs";

// The browser loads only some messages, so a key in the wrong area shows up as a raw
// key on screen. These checks follow the same static imports the bundler does.
const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(resolve(root, path), "utf8");
const allKeys = Object.keys(localeMessages.vi);
const areaOf = new Map(Object.entries(catalogs.vi).flatMap(([area, messages]) =>
  Object.keys(messages).map((key) => [key, area])));

const resolveImport = (from, specifier) => {
  const path = resolve(dirname(from), specifier);
  return ["", ".jsx", ".js", ".mjs"].map((extension) => path + extension)
    .find((candidate) => /\.(jsx?|mjs)$/.test(candidate) && existsSync(candidate));
};
const staticGraph = (entry) => {
  const files = new Set();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop();
    if (!file || files.has(file)) continue;
    files.add(file);
    for (const [, specifier] of readFileSync(file, "utf8").matchAll(/^\s*(?:import|export)\b[^;]*?from\s*"(\.[^"]+)"/gm)) {
      queue.push(resolveImport(file, specifier));
    }
  }
  return files;
};
const keysIn = (file) => {
  const source = readFileSync(file, "utf8");
  const prefixes = [...source.matchAll(/`([a-zA-Z]+\.[^`$]*)\$\{/g)].map(([, prefix]) => prefix);
  return allKeys.filter((key) => source.includes(`"${key}"`) || prefixes.some((prefix) => key.startsWith(prefix)));
};

const imports = (path) => new Map([...read(path).matchAll(/const (\w+) = dynamic\(\(\) => import\("([^"]+)"\)/g)]
  .map(([, name, specifier]) => [name, resolveImport(resolve(root, path), specifier)]));
const list = (source) => JSON.parse(`[${source || ""}]`);

const screens = imports("components/screens.jsx");
const entries = [
  ...[...read("components/screens.jsx").matchAll(/<MessageArea areas=\{\[([^\]]*)\]\}><(\w+)/g)]
    .map(([, areas, name]) => ({ entry: screens.get(name), areas: list(areas) })),
  ...[...read("components/on-demand-dialogs.jsx").matchAll(/onDemand\(\(\) => import\("([^"]+)"\).*?\)(?:, \[([^\]]*)\])?\);/g)]
    .map(([, specifier, areas]) => ({ entry: resolveImport(resolve(root, "components/x"), specifier), areas: list(areas) })),
  { entry: resolve(root, "components/LocaleProvider.jsx"), areas: [] },
  { entry: resolve(root, "components/v1/AssistantProvider.jsx"), areas: ["companion"] },
  { entry: resolve(root, "app/error.js"), areas: [] },
  { entry: resolve(root, "app/auth/invitation-error/page.js"), areas: [] },
  { entry: resolve(root, "components/SharedTripActions.jsx"), areas: [] },
  { entry: resolve(root, "components/v1/AssistantCompanion.jsx"), areas: ["companion"] },
  { entry: resolve(root, "app/admin/assistant/error.js"), areas: ["companion"] },
];

test("every screen and dialog loads the messages it can show", () => {
  assert.equal(entries.length, 38);
  const missing = [];
  for (const { entry, areas } of entries) {
    const available = new Set(["core", ...areas]);
    for (const file of staticGraph(entry)) {
      for (const key of keysIn(file)) {
        if (!available.has(areaOf.get(key))) {
          missing.push(`${entry.slice(root.length)} needs ${key} (${areaOf.get(key)}), used in ${file.slice(root.length)}`);
        }
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("assistant progress labels sent by the server are in the assistant area", () => {
  const labels = ["tool-runtime", "gemini-adapter", "travel-assistant"].flatMap((name) => keysIn(resolve(root, `lib/v1/${name}.mjs`)))
    .filter((key) => /^assistant[A-Z]/.test(key));
  assert.ok(labels.length > 0);
  assert.deepEqual(labels.filter((key) => !["core", "companion", "assistant"].includes(areaOf.get(key))), []);
});

test("no client component pulls every catalog into its bundle", () => {
  for (const { entry } of entries) {
    const heavy = [...staticGraph(entry)].filter((file) => /lib\/(i18n\.mjs|messages\/)/.test(file));
    assert.deepEqual(heavy, [], entry);
  }
});

test("locales split messages into the same areas without duplicates", () => {
  for (const locale of ["en", "ja"]) {
    for (const [area, messages] of Object.entries(catalogs.vi)) {
      assert.deepEqual(Object.keys(catalogs[locale][area]).sort(), Object.keys(messages).sort(), `${locale}/${area}`);
    }
  }
  const total = Object.values(catalogs.vi).reduce((sum, messages) => sum + Object.keys(messages).length, 0);
  assert.equal(total, allKeys.length);
});

test("server texts map to the message with the same Vietnamese text", () => {
  const mapped = [...adminMessages, ...assistantMessages, ...invitationMessages];
  for (const [text, key] of mapped) assert.equal(localeMessages.vi[key], text);

  // A server error added with a matching message must be mapped too.
  const texts = new Set(mapped.map(([text]) => text));
  const server = ["lib", "app/api"].flatMap((folder) => readdirSync(resolve(root, folder), { recursive: true })
    .filter((path) => /\.m?js$/.test(path) && !/^(messages\/|i18n)/.test(path))
    .map((path) => read(`${folder}/${path}`))).join("\n");
  const unmapped = allKeys.filter((key) => /^(admin|assistant|invitations)Extra\./.test(key)
    && localeMessages.vi[key].split(" ").length > 3
    && server.includes(JSON.stringify(localeMessages.vi[key])) && !texts.has(localeMessages.vi[key]));
  assert.deepEqual(unmapped, []);
});
