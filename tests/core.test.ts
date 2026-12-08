import { beforeAll, describe, expect, it } from "vitest";
import {
  decryptApiKey,
  encryptApiKey,
  maskApiKey,
} from "@/lib/crypto/api-key";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";
import { calculateOverallBand } from "@/lib/scoring/band";
import { parseApiKeyPool } from "@/lib/client/api-key-pool";
import { parseBackupApiKeysHeader } from "@/lib/ai/gemini-client";

beforeAll(() => {
  process.env.ENCRYPTION_MASTER_KEY =
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  process.env.AUTH_SECRET = "test-secret-at-least-32-chars-long";
});

describe("API key encryption (AES-256-GCM)", () => {
  it("encrypts and decrypts AQ. and AIza keys cleanly", () => {
    const keys = [
      "AQ.Ab8RNsomethingSecretKey123456789",
      "AIzaSyDemoSecretKeyForTesting9876",
    ];
    for (const plain of keys) {
      const secret = encryptApiKey(plain);
      expect(secret.encryptedKey).not.toContain(plain);
      expect(decryptApiKey(secret)).toBe(plain);
    }
  });

  it("rejects tampered ciphertext or authTag", () => {
    const secret = encryptApiKey("AQ.Ab8RNTestKey1234567890");
    const tampered = {
      ...secret,
      encryptedKey: Buffer.from("tampered").toString("base64"),
    };
    expect(() => decryptApiKey(tampered)).toThrow();
  });

  it("masks API keys safely without exposing full secret", () => {
    expect(maskApiKey("AQ.Ab8RN1234567890wxyz")).toBe("AQ.Ab8...wxyz");
    expect(maskApiKey("AIzaSy1234567890abcd")).toBe("AIzaSy...abcd");
    expect(maskApiKey("short")).toBe("****");
  });
});

describe("Session JWT (Web Crypto HS256)", () => {
  it("signs, verifies, and rejects tampered tokens", async () => {
    const token = await signSessionToken({
      sub: "user-123",
      email: "tuan@example.com",
      name: "Tuan",
      role: "admin",
    });
    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      sub: "user-123",
      email: "tuan@example.com",
      name: "Tuan",
      role: "admin",
    });

    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.invalidSig123`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });
});

describe("IELTS Band calculation", () => {
  it("rounds to nearest 0.5 following IELTS rules", () => {
    expect(calculateOverallBand(6, 6, 6, 6)).toBe(6.0);
    expect(calculateOverallBand(7, 6, 6, 6)).toBe(6.5); // 6.25 -> 6.5
    expect(calculateOverallBand(7, 7, 6, 6)).toBe(6.5); // 6.5 -> 6.5
    expect(calculateOverallBand(7, 7, 7, 6)).toBe(7.0); // 6.75 -> 7.0
    expect(calculateOverallBand(8, 8, 7, 7)).toBe(7.5);
  });
});

describe("Multi-API-Key pool parsing", () => {
  it("parses multi-line pool, skips comments/blanks/short keys, deduplicates, and caps at 10", () => {
    const lines = [
      "# backup keys",
      "",
      "AQ.Ab8RNTestKeyNumber01",
      "short",
      "AIzaSyTestKeyNumber02",
      "AQ.Ab8RNTestKeyNumber01",
      "AIzaSyTestKeyNumber03",
      "AIzaSyTestKeyNumber04",
      "AIzaSyTestKeyNumber05",
      "AIzaSyTestKeyNumber06",
      "AIzaSyTestKeyNumber07",
      "AIzaSyTestKeyNumber08",
      "AIzaSyTestKeyNumber09",
      "AIzaSyTestKeyNumber10",
      "AIzaSyTestKeyNumber11",
    ].join("\r\n");

    const parsed = parseApiKeyPool(lines);
    expect(parsed).toHaveLength(10);
    expect(parsed[0]).toBe("AQ.Ab8RNTestKeyNumber01");
    expect(parsed[1]).toBe("AIzaSyTestKeyNumber02");
    expect(parsed[9]).toBe("AIzaSyTestKeyNumber10");
  });

  it("parses comma-separated x-gemini-api-keys header cleanly", () => {
    expect(parseBackupApiKeysHeader(null)).toEqual([]);
    const parsed = parseBackupApiKeysHeader(
      " AQ.KeyOne1234567890 , too_short , AIzaSyKeyTwo123456789 , AQ.KeyOne1234567890 "
    );
    expect(parsed).toEqual([
      "AQ.KeyOne1234567890",
      "AIzaSyKeyTwo123456789",
    ]);
  });
});
