// Runs the built app: one server for the screens and the API. On this computer only this computer can reach it.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fail, needSettings, needUv } from "./settings.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const isOnRender = !!process.env.RENDER;
const host = isOnRender ? "0.0.0.0" : "127.0.0.1";
const port = isOnRender ? process.env.PORT : "8009"; // the same address as npm run dev

needSettings("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY");
needUv();
if (!existsSync(`${root}/frontend/dist/index.html`)) fail("Build Accountable first, with: npm run build");

const server = ["-m", "uvicorn", "backend.main:app", "--host", host, "--port", port, "--log-level", "warning"];
const child = spawn("uv", ["run", "python", ...server], { cwd: root, stdio: "inherit" });
child.once("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    // On Windows, uv would otherwise leave Python running
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
    else child.kill(signal);
  });
if (!isOnRender) console.log(`\nAccountable will be at http://${host}:${port}\nPress Ctrl+C here to stop it.\n`);
