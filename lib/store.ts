import { Redis } from "@upstash/redis";

// One shared hash: field = activity id, value = { text, description }.
const KEY = "activities";

export type Activity = { id: string; text: string; description: string };

type Stored = { text: string; description?: string };

// Real Redis when env vars exist (provisioned by Vercel/Upstash), otherwise an
// in-memory fallback so local dev works with zero setup.
const hasRedis =
  !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = hasRedis ? Redis.fromEnv() : null;

const memory = new Map<string, Stored>();

// Values may come back as an object (current format) or a bare string (legacy
// activities that predate descriptions) — normalize both.
function parseStored(raw: unknown): Stored {
  if (raw && typeof raw === "object") return raw as Stored;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed as Stored;
    } catch {
      /* not JSON — treat as legacy plain text */
    }
    return { text: raw };
  }
  return { text: String(raw) };
}

export async function listActivities(): Promise<Activity[]> {
  if (redis) {
    const all = await redis.hgetall<Record<string, unknown>>(KEY);
    if (!all) return [];
    return Object.entries(all).map(([id, raw]) => {
      const { text, description } = parseStored(raw);
      return { id, text: String(text), description: description ?? "" };
    });
  }
  return [...memory.entries()].map(([id, v]) => ({
    id,
    text: v.text,
    description: v.description ?? "",
  }));
}

export async function addActivity(
  text: string,
  description: string
): Promise<Activity> {
  const id = crypto.randomUUID();
  const value: Stored = { text, description };
  if (redis) {
    await redis.hset(KEY, { [id]: value });
  } else {
    memory.set(id, value);
  }
  return { id, text, description };
}

export async function removeActivity(id: string): Promise<void> {
  if (redis) {
    await redis.hdel(KEY, id);
  } else {
    memory.delete(id);
  }
}
