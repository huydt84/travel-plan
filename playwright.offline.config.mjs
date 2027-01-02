import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3120";

// Development pages cannot start offline: they wait for the hot-reload connection.
// So this runs against a production build, signed out and with no reachable database.
export default defineConfig({
  testDir: "./tests/offline-e2e",
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    name: "next-production",
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3120",
    url: `${baseURL}/offline`,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    timeout: 60_000,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      AGENTIC_V1_ENABLED: "false",
      APP_URL: baseURL,
      AUTH_GOOGLE_ID: "offline-test",
      AUTH_GOOGLE_SECRET: "offline-test",
      AUTH_OWNER_EMAIL: "owner@example.com",
      AUTH_SECRET: "offline-test-secret",
      AUTH_URL: baseURL,
      LOCAL_ADMIN_BYPASS: "false",
      NEXT_TELEMETRY_DISABLED: "1",
      POSTGRES_URI: "postgresql://offline:offline@127.0.0.1:1/offline",
    },
  },
});
