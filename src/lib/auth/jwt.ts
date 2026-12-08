export const SESSION_COOKIE_NAME = "ttie_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: "admin" | "member";
}

interface JwtBody extends SessionPayload {
  iat: number;
  exp: number;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

function getSecretBuffer(): ArrayBuffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be configured (at least 16 chars).");
  }
  return toArrayBuffer(new TextEncoder().encode(secret));
}

async function importHmacKey(usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    getSecretBuffer(),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage]
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") +
    "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  );
  const body: JwtBody = {
    ...payload,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const bodyB64 = toBase64Url(
    new TextEncoder().encode(JSON.stringify(body))
  );
  const signingInput = `${header}.${bodyB64}`;
  const key = await importHmacKey("sign");
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    toArrayBuffer(new TextEncoder().encode(signingInput))
  );
  return `${signingInput}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, bodyB64, sigB64] = parts;
    const key = await importHmacKey("verify");
    const sigBytes = fromBase64Url(sigB64);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      toArrayBuffer(sigBytes),
      toArrayBuffer(new TextEncoder().encode(`${headerB64}.${bodyB64}`))
    );
    if (!valid) return null;

    const parsed = JSON.parse(
      new TextDecoder().decode(fromBase64Url(bodyB64))
    ) as Partial<JwtBody>;

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.sub !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.name !== "string" ||
      (parsed.role !== "admin" && parsed.role !== "member") ||
      typeof parsed.exp !== "number" ||
      parsed.exp < now
    ) {
      return null;
    }

    return {
      sub: parsed.sub,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
    };
  } catch (err) {
    console.error("[jwt] verifySessionToken failed:", err);
    return null;
  }
}
