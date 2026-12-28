// Starts Accountable: checks what's needed, then runs the backend and the frontend together.
// With --test it uses made-up people and a new database on this computer, and nothing of the team's.
// Uses only what comes with Node, because the npm packages may not be installed yet.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fail, needSettings, needUv } from "./settings.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const windows = process.platform === "win32";
const BACKEND = 8000;
const FRONTEND = 8009;
const STAND_IN = 8020;
const isTest = process.argv.includes("--test");
const ADDRESS = `http://127.0.0.1:${FRONTEND}`;
const START_LIMIT_MS = 180_000; // the first start may download Python and its packages

function checkTools() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 24 || (major === 24 && minor < 15)) {
    fail(`Accountable needs Node.js 24.15 or later. This is ${process.versions.node}. Get it from https://nodejs.org`);
  }
  needUv();
}

function useTestSettings() {
  const file = join(root, ".cache", "dev-test.db");
  mkdirSync(dirname(file), { recursive: true });
  for (const end of ["", "-wal", "-shm"]) rmSync(file + end, { force: true }); // each start is a new one
  process.env.DATABASE_URL = `sqlite:///${file}`;
  process.env.SUPABASE_URL = `http://127.0.0.1:${STAND_IN}`;
  process.env.SUPABASE_PUBLISHABLE_KEY = "made-up";
}

// Installs when the packages are missing or the lock file has changed since the last install.
function installPackages() {
  const stamp = join(root, "node_modules", ".accountable-lock");
  const wanted = createHash("sha256")
    .update(readFileSync(join(root, "package-lock.json")))
    .digest("hex");
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === wanted) return;
  console.log("Installing packages. This needs the internet and takes a minute the first time.");
  const result = spawnSync("npm ci", { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) fail("The packages couldn't be installed. Check your internet connection and try again.");
  writeFileSync(stamp, wanted);
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

const running = [];
let stopping = false;

function start(name, command, args, cwd, env = process.env) {
  const child = spawn(command, args, { cwd, env, stdio: ["ignore", "inherit", "inherit"], detached: !windows });
  running.push(child);
  child.once("error", (error) => stop(1, `The ${name} couldn't start: ${error.message}`));
  child.once("exit", () => stop(1, `The ${name} stopped, so Accountable is closing.`));
}

// Stops each process and everything it started. On Windows, uv would otherwise leave Python running.
function stop(code, message) {
  if (stopping) return;
  stopping = true;
  if (message) console.error(`\n${message}`);
  for (const { pid } of running) {
    if (!pid) continue;
    if (windows) spawnSync("taskkill", ["/pid", String(pid), "/t", "/f"], { stdio: "ignore" });
    else
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        /* already gone */
      }
  }
  process.exit(code);
}

async function answers(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

checkTools();
if (!isTest) needSettings("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY");
for (const port of [BACKEND, FRONTEND, ...(isTest ? [STAND_IN] : [])]) {
  if (await portInUse(port)) {
    fail(`Port ${port} is already in use. Accountable may be open in another window: close it, then try again.`);
  }
}
installPackages();
if (isTest) useTestSettings();

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", ...(windows ? ["SIGBREAK"] : [])])
  process.on(signal, () => stop(0));
if (isTest)
  start("stand-in for Supabase", process.execPath, [join(root, "e2e", "stand-in.ts"), String(STAND_IN)], root);
start(
  "backend",
  "uv",
  [
    "run",
    "python",
    "-m",
    "uvicorn",
    "backend.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    String(BACKEND),
    "--log-level",
    "warning",
  ],
  root,
);
start(
  "frontend",
  process.execPath,
  [join(root, "node_modules", "vite", "bin", "vite.js"), "--logLevel", "warn"],
  join(root, "frontend"),
  { ...process.env, DATABASE_URL: undefined }, // nothing about the database goes near the browser
);

const deadline = Date.now() + START_LIMIT_MS;
while (!((await answers(`http://127.0.0.1:${BACKEND}/api/health`)) && (await answers(ADDRESS)))) {
  if (Date.now() > deadline) stop(1, "Accountable didn't start in time.");
  await new Promise((resolve) => setTimeout(resolve, 200));
}
if (isTest) console.log("\nThis is a test copy. Sign in as jane.smith@example.com or omar.reyes@example.com: made-up");
console.log(`\nAccountable is ready. Open ${ADDRESS}\nPress Ctrl+C here to stop it.\n`);
