import { defineConfig, devices } from "@playwright/test";

// README screenshots from a real playthrough. Requires the local Supabase stack and .env.local.
export default defineConfig({
  testDir: "tests/screenshots",
  timeout: 600_000,
  retries: 0,
  use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3000" },
  webServer: { command: "pnpm dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
