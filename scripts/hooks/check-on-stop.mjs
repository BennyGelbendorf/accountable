// Claude Code runs this when it finishes a turn (see .claude/settings.json).
// If the quick checks fail, Claude gets the output and carries on, to fix it.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { json } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

const root = fileURLToPath(new URL("../..", import.meta.url));
const LOG = ".cache/check-on-stop.log";
// Its own coverage files, so that it can run beside an `npm run check` that is still going in the background.
const OWN_COVERAGE = {
  ACCOUNTABLE_COVERAGE: join(root, ".cache/check-on-stop-coverage"), // for Vitest, in frontend/vite.config.ts
  COVERAGE_FILE: join(root, ".cache/check-on-stop.coverage"), // for pytest
};
const LONGEST_REPORT = 8000; // characters. Claude Code shortens hook output that is much longer
const BLOCK = 2; // the exit code that sends stderr to Claude instead of stopping

const { stop_hook_active: alreadyBlocked } = await json(process.stdin);
// Block only once each turn, so that a failure Claude can't fix doesn't loop forever.
if (alreadyBlocked) process.exit(0);

const { status, stdout, stderr, error } = spawnSync("npm run check:quick", {
  cwd: root,
  shell: true,
  encoding: "utf8",
  maxBuffer: Infinity,
  env: { ...process.env, ...OWN_COVERAGE },
});
if (status !== 0) {
  const output = stripVTControlCharacters(`${stdout ?? ""}${stderr ?? ""}${error ?? ""}`);
  mkdirSync(join(root, ".cache"), { recursive: true });
  writeFileSync(join(root, LOG), output);
  // One check can fail long before the last one ends, so name them all and point to the full output.
  const failed = output.split("\n").filter((line) => /exited with code [^0]/.test(line));
  console.error(
    [
      "npm run check:quick failed. Fix what it found. This hook won't block again this turn, so rerun the check yourself.",
      ...failed,
      `The full output is in ${LOG}. It ends with:`,
      output.slice(-LONGEST_REPORT),
    ].join("\n"),
  );
  process.exitCode = BLOCK;
}
