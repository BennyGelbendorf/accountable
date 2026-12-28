import { spawn, type ChildProcess } from "node:child_process";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { test as base, expect } from "@playwright/test";
import { BACKEND_PORT, ORIGIN, PYTHON, SAMPLE_DB, WORK, root } from "./settings";

export { expect };

const API = `http://127.0.0.1:${BACKEND_PORT}/api`;

const answers = () =>
  fetch(`${API}/health`).then(
    (response) => response.ok,
    () => false,
  );

/** The backend for one test, with a database of its own. */
export class Backend {
  readonly database: string;
  private process?: ChildProcess;

  constructor(name: string) {
    this.database = join(WORK, `${name}.db`);
  }

  async start() {
    const child = spawn(
      PYTHON,
      [
        "-m",
        "uvicorn",
        "backend.main:app",
        "--host",
        "127.0.0.1",
        "--port",
        String(BACKEND_PORT),
        "--log-level",
        "warning",
      ],
      {
        cwd: root,
        env: { ...process.env, ACCOUNTABLE_DB: this.database },
        stdio: ["ignore", "inherit", "inherit"],
      },
    );
    this.process = child;
    for (let tries = 0; tries < 200; tries++) {
      if (child.exitCode !== null) throw new Error("The backend stopped while starting. Is its port in use?");
      if (await answers()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error("The backend didn't start");
  }

  async stop() {
    const child = this.process;
    if (!child || child.exitCode !== null) return;
    const gone = new Promise((resolve) => child.once("exit", resolve));
    child.kill();
    await gone;
    // On Windows the process above is only a launcher, and Python itself ends a moment later.
    while (await answers()) await new Promise((resolve) => setTimeout(resolve, 20));
  }

  async restart() {
    await this.stop();
    await this.start();
  }

  /** Talks to the backend directly, to set up a test or check what was saved. */
  async api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    return response.status === 204 ? (undefined as T) : response.json();
  }
}

type Fixtures = {
  backend: Backend;
  /** Set to a list of patterns when a test causes errors on purpose. */
  allowedErrors: RegExp[];
};

export const test = base.extend<Fixtures>({
  allowedErrors: [[], { option: true }],
  backend: [
    async ({ browserName }, use, testInfo) => {
      const backend = new Backend(`${browserName}-${testInfo.testId}`);
      copyFileSync(SAMPLE_DB, backend.database);
      await backend.start();
      await use(backend);
      await backend.stop();
    },
    { auto: true },
  ],
  // Every page a test opens fails the test on a console error or a request to the internet.
  context: async ({ context, allowedErrors }, use) => {
    const problems: string[] = [];
    context.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") problems.push(`Console: ${message.text()}`);
    });
    context.on("weberror", (error) => problems.push(`Page error: ${error.error()}`));
    context.on("request", (request) => {
      if (/^(https?|wss?):/.test(request.url()) && new URL(request.url()).host !== new URL(ORIGIN).host)
        problems.push(`Outside request: ${request.url()}`);
    });
    await use(context);
    expect(problems.filter((p) => !allowedErrors.some((allowed) => allowed.test(p)))).toEqual([]);
  },
});
