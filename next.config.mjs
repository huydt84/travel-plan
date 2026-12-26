import { withWorkflow } from "workflow/next";
const nextConfig = {
  async headers() {
    return [{
      source: "/share/:token",
      headers: [
        { key: "Cache-Control", value: "private, no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }];
  },
  experimental: {
    // The default merges every feature's styles into one sheet that even the sign-in
    // page downloads. Price a request at 4 KB of styles the route does not use.
    cssChunking: { type: "graph", requestCost: 4_000 },
    // Builds do this by default, development does not. Without it, development
    // announces preloads under file names it never writes (404) for every screen
    // that is loaded on demand and has on-demand parts of its own.
    turbopackClientSideNestedAsyncChunking: true,
    // Bound production-build and analysis fan-out on developer machines. Four
    // workers preserve useful parallelism without launching one per CPU core.
    cpus: 4,
    // Compile development entries when requested instead of retaining every
    // route from server startup. Long sessions converge as routes are visited.
    preloadEntriesOnStart: false,
    // This project uses custom Workflow loaders. Keeping them in worker threads
    // avoids the per-process runtime duplication of Turbopack's default pool.
    turbopackPluginRuntimeStrategy: "workerThreads",
    // Prefer disk-backed reloads over retaining every compiled module during a
    // long local session. Production behavior is unaffected.
    turbopackMemoryEviction: "full",
  },
};

if (process.env.NEXT_DIST_DIR) {
  nextConfig.distDir = process.env.NEXT_DIST_DIR;
}

export default withWorkflow(nextConfig);
