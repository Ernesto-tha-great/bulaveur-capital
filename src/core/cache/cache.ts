import { prisma } from "../db";
import { logger } from "../logger";

/**
 * A small cache with a **Postgres** backend (the system of record we already run)
 * and a graceful in-memory fallback for tests / no-DB contexts. Used to memoize
 * expensive work — LLM generations (deck/application drafts), knowledgebase
 * context, external data — so the API stays fast and cheap. Redis is reserved for
 * BullMQ queues; caching does not add a Redis dependency.
 */
export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSec?: number): Promise<void>;
  del(key: string): Promise<void>;
}

export class MemoryCache implements Cache {
  private store = new Map<string, { v: unknown; exp: number }>();

  async get<T>(key: string): Promise<T | null> {
    const e = this.store.get(key);
    if (!e) return null;
    if (e.exp && e.exp < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return e.v as T;
  }

  async set<T>(key: string, value: T, ttlSec = 0): Promise<void> {
    this.store.set(key, { v: value, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

/** Postgres-backed cache via the `CacheEntry` table. */
export class PgCache implements Cache {
  async get<T>(key: string): Promise<T | null> {
    const row = await prisma.cacheEntry.findUnique({ where: { key } });
    if (!row) return null;
    if (row.expiresAt && row.expiresAt.getTime() < Date.now()) {
      await prisma.cacheEntry.delete({ where: { key } }).catch(() => {});
      return null;
    }
    return row.value as T;
  }

  async set<T>(key: string, value: T, ttlSec = 0): Promise<void> {
    const expiresAt = ttlSec ? new Date(Date.now() + ttlSec * 1000) : null;
    await prisma.cacheEntry.upsert({
      where: { key },
      create: { key, value: value as never, expiresAt },
      update: { value: value as never, expiresAt },
    });
  }

  async del(key: string): Promise<void> {
    await prisma.cacheEntry.delete({ where: { key } }).catch(() => {});
  }
}

let cache: Cache | undefined;

export function getCache(): Cache {
  if (cache) return cache;
  cache = process.env.CACHE_DRIVER === "memory" ? new MemoryCache() : new PgCache();
  return cache;
}

/** Memoize an async producer under `key` for `ttlSec` seconds. Never fails the caller. */
export async function cached<T>(key: string, ttlSec: number, fn: () => Promise<T>): Promise<T> {
  const c = getCache();
  try {
    const hit = await c.get<T>(key);
    if (hit !== null) return hit;
  } catch (err) {
    logger.warn({ key, err: String(err) }, "cache.get.failed — recomputing");
  }
  const value = await fn();
  try {
    await c.set(key, value, ttlSec);
  } catch (err) {
    logger.warn({ key, err: String(err) }, "cache.set.failed");
  }
  return value;
}
