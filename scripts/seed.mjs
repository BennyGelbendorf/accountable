// Puts the sample data back, in the database that DATABASE_URL names. It asks before erasing anything people added.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { needSettings, needUv } from "./settings.mjs";

needSettings("DATABASE_URL");
needUv();
const root = fileURLToPath(new URL("..", import.meta.url));
const { status } = spawnSync("uv", ["run", "python", "-m", "backend.seed"], { cwd: root, stdio: "inherit" });
process.exitCode = status ?? 1;
