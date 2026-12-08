export const API_KEY_POOL_STORAGE_KEY = "ttie_gemini_api_key_pool";

export function parseApiKeyPool(raw: string): string[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 15 && !line.startsWith("#"));

  return Array.from(new Set(lines)).slice(0, 10);
}

export function getStoredApiKeyPool(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(API_KEY_POOL_STORAGE_KEY);
    if (!raw) return [];
    return parseApiKeyPool(raw);
  } catch {
    return [];
  }
}

export function saveStoredApiKeyPool(raw: string): string[] {
  const keys = parseApiKeyPool(raw);
  if (typeof window !== "undefined") {
    try {
      if (keys.length === 0) {
        window.localStorage.removeItem(API_KEY_POOL_STORAGE_KEY);
      } else {
        window.localStorage.setItem(API_KEY_POOL_STORAGE_KEY, keys.join("\n"));
      }
    } catch {
      // Ignore storage quota/security errors
    }
  }
  return keys;
}

export function getGeminiPoolHeaders(): Record<string, string> {
  const pool = getStoredApiKeyPool();
  if (pool.length === 0) return {};
  return { "x-gemini-api-keys": pool.join(",") };
}
