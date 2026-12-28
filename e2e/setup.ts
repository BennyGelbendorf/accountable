import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { PYTHON, SAMPLE_DB, WORK, root } from "./settings";

// Fills one database with the sample data. Every test starts from a copy of it.
export default function setup() {
  mkdirSync(WORK, { recursive: true });
  for (const file of readdirSync(WORK)) if (file.endsWith(".db")) rmSync(join(WORK, file)); // from the last run
  execFileSync("uv", ["sync", "--quiet"], { cwd: root, stdio: "inherit" });
  execFileSync(PYTHON, ["-m", "backend.seed"], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB: SAMPLE_DB },
    stdio: ["ignore", "ignore", "inherit"],
  });
}
