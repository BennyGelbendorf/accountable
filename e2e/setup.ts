import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { PYTHON, SAMPLE_DB, WORK, root, settingsFor } from "./settings";

// Fills one database with the sample data. Every test starts from a copy of it.
export default function setup() {
  mkdirSync(WORK, { recursive: true });
  // From the last run. A journal is left when a backend is stopped while saving, and SQLite would put its old rows in the new copy.
  for (const file of readdirSync(WORK)) if (/\.db(-journal)?$/.test(file)) rmSync(join(WORK, file));
  execFileSync("uv", ["sync", "--quiet"], { cwd: root, stdio: "inherit" });
  execFileSync(PYTHON, ["-m", "backend.seed"], {
    cwd: root,
    env: settingsFor(SAMPLE_DB),
    stdio: ["ignore", "ignore", "inherit"],
  });
}
