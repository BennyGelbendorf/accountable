import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(fileURLToPath(import.meta.url), "../..");

// The tests have ports of their own, so they run while the app is open.
// E2E_SLOT gives a second or third run at the same time its own ports and files.
const slot = Number(process.env.E2E_SLOT ?? 0);
export const BACKEND_PORT = 8100 + slot;
export const FRONTEND_PORT = 5200 + slot;
export const ORIGIN = `http://127.0.0.1:${FRONTEND_PORT}`;
export const WORK = join(root, "test-results", `slot-${slot}`);
export const SAMPLE_DB = join(WORK, "sample.db");
export const PYTHON = join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
