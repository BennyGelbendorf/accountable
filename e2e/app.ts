import { spawn, type ChildProcess } from "node:child_process";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { test as base, expect } from "@playwright/test";
import { BACKEND_PORT, ORIGIN, PYTHON, SAMPLE_DB, SUPABASE, WORK, root, settingsFor } from "./settings";
import { JANE, PASSWORD } from "./stand-in";

export { expect };

export const API = `http://127.0.0.1:${BACKEND_PORT}/api`;

const answers = () =>
  fetch(`${API}/health`).then(
    (response) => response.ok,
    () => false,
  );

type Session = { access_token: string };
const sessions = new Map<string, Promise<Session>>();

/** Signs in with the stand-in, once for each person. */
export function sessionOf(email: string) {
  const signIn = async () => {
    const answer = await fetch(`${SUPABASE}/auth/v1/token?grant_type=password`, {
      method: "POST",
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    return (await answer.json()) as Session;
  };
  if (!sessions.has(email)) sessions.set(email, signIn());
  return sessions.get(email)!;
}

/** What the browser keeps for someone who has signed in, so that a test can start there. */
export const signedIn = async (email: string) => ({
  cookies: [],
  origins: [
    {
      origin: ORIGIN,
      localStorage: [{ name: "accountable-session", value: JSON.stringify(await sessionOf(email)) }],
    },
  ],
});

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
        env: settingsFor(this.database),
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

  /** Talks to the backend directly, as Jane, to set up a test or check what was saved. */
  async api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(API + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${(await sessionOf(JANE)).access_token}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    return response.status === 204 ? (undefined as T) : response.json();
  }
}

type Fixtures = {
  backend: Backend;
  /** Who is signed in when a test starts, or null for nobody. */
  person: string | null;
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
  person: [JANE, { option: true }],
  storageState: async ({ person }, use) => use(person ? await signedIn(person) : { cookies: [], origins: [] }),
  // Every page a test opens fails the test on a console error or a request to the internet.
  context: async ({ context, allowedErrors }, use) => {
    const problems: string[] = [];
    context.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") problems.push(`Console: ${message.text()}`);
    });
    context.on("weberror", (error) => problems.push(`Page error: ${error.error()}`));
    context.on("request", (request) => {
      if (/^(https?|wss?):/.test(request.url()) && ![ORIGIN, SUPABASE].includes(new URL(request.url()).origin))
        problems.push(`Outside request: ${request.url()}`);
    });
    await use(context);
    expect(problems.filter((p) => !allowedErrors.some((allowed) => allowed.test(p)))).toEqual([]);
  },
});
