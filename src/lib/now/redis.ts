/**
 * A small Upstash Redis client over its REST API, with plain fetch. Server only.
 *
 * Reads KV_REST_API_URL and KV_REST_API_TOKEN (the names Vercel's Upstash
 * integration sets), or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.
 * With neither pair set, redisConfigured() is false and callers skip storage.
 */

type RedisConfig = { url: string; token: string };
type RedisArg = string | number;

const TIMEOUT_MS = 4000;

export class RedisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RedisError";
  }
}

function redisConfig(): RedisConfig | null {
  const pairs = [
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
  ];
  for (const [url, token] of pairs) {
    const cleanUrl = url?.trim();
    const cleanToken = token?.trim();
    if (cleanUrl && cleanToken && /^https?:\/\//.test(cleanUrl)) {
      return { url: cleanUrl.replace(/\/+$/, ""), token: cleanToken };
    }
  }
  return null;
}

export function redisConfigured(): boolean {
  return redisConfig() !== null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function post(path: string, body: unknown): Promise<unknown> {
  const config = redisConfig();
  if (!config) throw new RedisError("Redis isn't configured");
  let response: Response;
  try {
    response = await fetch(`${config.url}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new RedisError(`Redis didn't answer (${error instanceof Error ? error.name : "network error"})`);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = isRecord(data) && typeof data.error === "string" ? `: ${data.error}` : "";
    throw new RedisError(`Redis answered ${response.status}${detail}`);
  }
  return data;
}

/** Runs one command, like redisCommand("SET", "key", "value", "EX", 60). */
export async function redisCommand<T = unknown>(...args: RedisArg[]): Promise<T> {
  const data = await post("", args.map(String));
  if (!isRecord(data) || "error" in data) {
    const detail = isRecord(data) && typeof data.error === "string" ? data.error : "no result";
    throw new RedisError(`${String(args[0])} failed: ${detail}`);
  }
  return data.result as T;
}

/** Runs several commands in one round trip. Throws if any of them failed. */
export async function redisPipeline(commands: RedisArg[][]): Promise<unknown[]> {
  if (commands.length === 0) return [];
  const data = await post("/pipeline", commands.map((command) => command.map(String)));
  if (!Array.isArray(data) || data.length !== commands.length) throw new RedisError("Pipeline answer didn't match");
  return data.map((item, index) => {
    if (!isRecord(item) || "error" in item) {
      const detail = isRecord(item) && typeof item.error === "string" ? item.error : "no result";
      throw new RedisError(`${String(commands[index][0])} failed: ${detail}`);
    }
    return item.result;
  });
}

/** Parses a stored JSON string, or returns null. */
export function parseStored<T>(raw: unknown, guard: (value: unknown) => value is T): T | null {
  if (typeof raw !== "string") return null;
  try {
    const value: unknown = JSON.parse(raw);
    return guard(value) ? value : null;
  } catch {
    return null;
  }
}
