import { describe, it, expect } from "vitest";
import { MemoryCache } from "../../src/core/cache/cache";

describe("MemoryCache", () => {
  it("stores and returns values", async () => {
    const c = new MemoryCache();
    await c.set("k", { a: 1 });
    expect(await c.get("k")).toEqual({ a: 1 });
  });

  it("misses on unknown key", async () => {
    expect(await new MemoryCache().get("nope")).toBeNull();
  });

  it("honors ttl expiry", async () => {
    const c = new MemoryCache();
    await c.set("k", 1, -1); // already expired
    expect(await c.get("k")).toBeNull();
  });

  it("deletes keys", async () => {
    const c = new MemoryCache();
    await c.set("k", 1);
    await c.del("k");
    expect(await c.get("k")).toBeNull();
  });
});
