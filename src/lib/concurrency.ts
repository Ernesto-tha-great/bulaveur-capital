/** Run async fns with bounded concurrency, preserving input order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i] as T, i);
    }
  });
  await Promise.all(workers);
  return out;
}

/** Like mapLimit but never rejects: failures become `null`, successes pass through. */
export async function mapLimitSettled<T, R>(
  items: T[],
  limit: number,
  fn: (t: T, i: number) => Promise<R>,
): Promise<(R | null)[]> {
  return mapLimit(items, limit, async (t, i) => {
    try {
      return await fn(t, i);
    } catch {
      return null;
    }
  });
}
