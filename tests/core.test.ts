import { beforeAll, describe, expect, it } from "vitest";
import {
  decryptApiKey,
  encryptApiKey,
  maskApiKey,
} from "@/lib/crypto/api-key";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";
import { calculateOverallBand } from "@/lib/scoring/band";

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
