// What the commands that start Accountable share: the settings from .env, which `node --env-file-if-exists` has read.
import { spawnSync } from "node:child_process";

export function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

export function needSettings(...names) {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length)
    fail(`Accountable needs ${missing.join(", ")}. Copy .env.example to .env, and fill it in as it explains.`);
}

export function needUv() {
  if (spawnSync("uv", ["--version"]).error)
    fail("Accountable needs uv, which isn't installed. See https://docs.astral.sh/uv/getting-started/installation/");
}
