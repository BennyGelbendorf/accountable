// Builds the frontend into frontend/dist, for `npm start` and Render. Anything after the command goes to Vite.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { needSettings } from "./settings.mjs";

needSettings("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY");
const root = fileURLToPath(new URL("..", import.meta.url));
const { status } = spawnSync(
  process.execPath,
  [`${root}/node_modules/vite/bin/vite.js`, "build", "--logLevel", "warn", ...process.argv.slice(2)],
  {
    cwd: `${root}/frontend`,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: undefined }, // nothing about the database goes near the browser
  },
);
process.exitCode = status ?? 1;
