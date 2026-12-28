import { defineConfig } from "@playwright/test";
import { BACKEND_PORT, FRONTEND_PORT, ORIGIN, STAND_IN_PORT, SUPABASE, WORK, root } from "./settings";

export default defineConfig({
  testDir: ".",
  outputDir: `${WORK}/results`,
  globalSetup: "./setup.ts",
  // One test at a time: each has its own backend and database, on the same ports.
  workers: 1,
  fullyParallel: false,
  forbidOnly: true, // a leftover test.only would skip the rest without failing
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: "list",
  use: {
    baseURL: ORIGIN,
    channel: "chrome",
    viewport: { width: 1280, height: 720 },
    trace: process.env.E2E_TRACE ? "retain-on-failure" : "off", // recording makes every test slower
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: `"${process.execPath}" "${root}/e2e/stand-in.ts" ${STAND_IN_PORT}`,
      url: `${SUPABASE}/auth/v1/.well-known/jwks.json`,
      reuseExistingServer: false,
    },
    {
      command: `"${process.execPath}" "${root}/node_modules/vite/bin/vite.js" --logLevel error`,
      cwd: `${root}/frontend`,
      url: ORIGIN,
      reuseExistingServer: false,
      env: {
        SUPABASE_URL: SUPABASE,
        SUPABASE_PUBLISHABLE_KEY: "made-up",
        ACCOUNTABLE_BACKEND_PORT: String(BACKEND_PORT),
        ACCOUNTABLE_FRONTEND_PORT: String(FRONTEND_PORT),
        ACCOUNTABLE_VITE_CACHE: `${WORK}/vite`,
      },
    },
  ],
});
