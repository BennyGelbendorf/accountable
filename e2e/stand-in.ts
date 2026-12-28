// Stands in for Supabase's sign-in, for the tests and `npm run dev:test`: the same requests and answers, with
// made-up people and keys of its own. It is only ever for this computer. Run it with `node e2e/stand-in.ts <port>`.
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { json } from "node:stream/consumers";

export const JANE = "jane.smith@example.com";
export const OMAR = "omar.reyes@example.com";
export const PASSWORD = "made-up";
const LASTS_SECONDS = 3600;

type Reply = { status: number; body?: unknown };

function standIn(port: number) {
  const issuer = `http://127.0.0.1:${port}/auth/v1`;
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const kid = randomUUID();
  const users = [JANE, OMAR].map((email) => ({ id: randomUUID(), aud: "authenticated", role: "authenticated", email }));
  const renewals = new Map<string, (typeof users)[number]>(); // who each refresh token belongs to

  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

  function session(user: (typeof users)[number]) {
    const expires_at = Math.floor(Date.now() / 1000) + LASTS_SECONDS;
    const claims = {
      iss: issuer,
      sub: user.id,
      aud: user.aud,
      email: user.email,
      exp: expires_at,
      is_anonymous: false,
    };
    const unsigned = `${part({ alg: "ES256", typ: "JWT", kid })}.${part({ ...claims, session_id: randomUUID() })}`;
    const signature = sign("sha256", Buffer.from(unsigned), { key: privateKey, dsaEncoding: "ieee-p1363" });
    const refresh_token = randomUUID();
    renewals.set(refresh_token, user);
    return {
      access_token: `${unsigned}.${signature.toString("base64url")}`,
      token_type: "bearer",
      expires_in: LASTS_SECONDS,
      expires_at,
      refresh_token,
      user,
    };
  }

  const refuse = (error_code: string, msg: string): Reply => ({ status: 400, body: { code: 400, error_code, msg } });

  async function answer(request: IncomingMessage): Promise<Reply> {
    const { pathname, searchParams } = new URL(request.url!, issuer);
    switch (`${request.method} ${pathname.replace("/auth/v1", "")}`) {
      case "GET /.well-known/jwks.json":
        return { status: 200, body: { keys: [{ ...publicKey.export({ format: "jwk" }), kid, alg: "ES256" }] } };
      case "POST /token": {
        const sent = (await json(request)) as Record<string, string>;
        if (searchParams.get("grant_type") === "password") {
          const user = users.find(({ email }) => email === sent.email?.toLowerCase());
          return user && sent.password === PASSWORD
            ? { status: 200, body: session(user) }
            : refuse("invalid_credentials", "Invalid login credentials");
        }
        const user = renewals.get(sent.refresh_token!);
        return user
          ? { status: 200, body: session(user) }
          : refuse("refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      }
      case "POST /logout":
        return { status: 204 };
      default:
        return { status: 404, body: { msg: "The stand-in doesn't know this request" } };
    }
  }

  const server = createServer(async (request, response) => {
    // The browser asks from the app's own address, which has another port
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", request.headers["access-control-request-headers"] ?? "*");
    const { status, body } = request.method === "OPTIONS" ? { status: 204, body: undefined } : await answer(request);
    response.writeHead(status, { "Content-Type": "application/json" }).end(body && JSON.stringify(body));
  });
  server.listen(port, "127.0.0.1");
}

if (import.meta.main) standIn(Number(process.argv[2]));
