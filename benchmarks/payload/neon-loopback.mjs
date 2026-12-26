// Preloaded into the benchmarked Next.js process. It implements the small part
// of Neon's HTTP protocol the app uses on top of the local benchmark database.
import pg from "pg";

const target = process.env.PAYLOAD_BENCH_DATABASE_URL;
const hostname = target && new URL(target).hostname;
if (!["127.0.0.1", "localhost"].includes(hostname)) throw new Error("Payload benchmark database must be on loopback");

let pool;
const getPool = () => (pool ||= new pg.Pool({ connectionString: target, max: 8, allowExitOnIdle: true }));
const rawTypes = { getTypeParser: () => (value) => value };
const run = async (client, { query, params }) => {
  const result = await client.query({ text: query, values: params, rowMode: "array", types: rawTypes });
  return {
    command: result.command,
    rowCount: result.rowCount,
    rows: result.rows,
    fields: result.fields.map(({ name, dataTypeID }) => ({ name, dataTypeID })),
  };
};
const isolation = { Serializable: "SERIALIZABLE", RepeatableRead: "REPEATABLE READ", ReadCommitted: "READ COMMITTED" };

async function answer(init) {
  const body = JSON.parse(init.body);
  const headers = new Headers(init.headers);
  try {
    if (!body.queries) return Response.json(await run(getPool(), body));
    const client = await getPool().connect();
    try {
      await client.query(`BEGIN ISOLATION LEVEL ${isolation[headers.get("Neon-Batch-Isolation-Level")] || "READ COMMITTED"}`);
      const results = [];
      for (const query of body.queries) results.push(await run(client, query));
      await client.query("COMMIT");
      return Response.json({ results });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return Response.json({ message: error.message, code: error.code, constraint: error.constraint }, { status: 400 });
  }
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.hostname.endsWith("payload-bench.invalid")) return answer(init);
  if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return originalFetch(input, init);
  throw new Error(`Payload benchmark blocked an outbound request to ${url.hostname}`);
};
