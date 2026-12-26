# Payload benchmark

Measures the bytes a browser exchanges with a production build: HTTP and WebSocket, on the wire and uncompressed, by category and by request.

```sh
bun run db:up:local
bun run bench:payload:setup            # once: builds the dataset
bun run bench:payload my-change        # build, measure, write results/my-change.json
bun run bench:payload my-change --skip-build --only=leader-large-trip
```

A run takes about a minute after the build. Compare it with `results/baseline.json` (before the payload work) or `results/after.json` (after it).

## Cases

| Case | What it loads |
|---|---|
| `signed-out` | Home page without a session |
| `share-large-trip` | Public share link of the 36-activity trip |
| `member-day-trip` | Tracker, one-day trip, member |
| `leader-large-trip` | Tracker, 36-activity trip with branches, leader |
| `admin-trips` | Admin dashboard on the same trip |
| `assistant-long-chat` | Assistant page with a 29-turn conversation |
| `tracker-with-assistant` | Large trip with that conversation open beside it (the worst case) |

Each case records a cold load, a window refocus, 20 idle seconds, the first use of dialogs, editors and another language, and a reload with a warm cache. Anything moved out of the first load therefore still shows up in a later column.

## How it measures

- `setup.mjs` copies the local development database, removes E2E residue and imports the itineraries listed in the untracked `imports/payload-bench.json` (a JSON array of paths). Without that file it uses a public example, so totals differ from the recorded results. Results name the largest trip `<large-trip>`. Every run starts from a fresh copy. The source database is only read; production is never contacted. The process gets explicit placeholder credentials, and `neon-loopback.mjs` answers the Neon driver locally and refuses every other outbound request.
- Totals are counted on the sockets of a local proxy. It applies Brotli (quality 5) as an approximation of the hosting edge, because `next start` does not compress API responses. Production ratios can differ slightly.
- The page text of each run is kept in the untracked `.payload-bench/<label>/`, so two labels can be compared for lost content.
