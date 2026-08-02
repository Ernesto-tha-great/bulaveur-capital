"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Tiny data-fetching hook: runs `fn`, tracks loading/error, exposes `reload`. */
export function useApi<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fn()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}

/**
 * Standardized mutation runner for the generative actions (deep research, PM
 * planning, deck design — all multi-minute). Tracks which action is pending, its
 * error, and a success message, so every page shares one pattern instead of
 * reinventing busy/msg/err state.
 */
export function useMutation() {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = useCallback(async <T>(key: string, fn: () => Promise<T>, onDone?: (r: T) => void | string) => {
    setPending(key);
    setError(null);
    setMessage(null);
    try {
      const r = await fn();
      const m = onDone?.(r);
      if (typeof m === "string") setMessage(m);
      return r;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setPending(null);
    }
  }, []);

  return { pending, error, message, run, clear: () => { setError(null); setMessage(null); } };
}

/** Seconds elapsed while `active` is true; resets to 0 on each new run. */
export function useElapsed(active: boolean): number {
  const [secs, setSecs] = useState(0);
  const start = useRef<number>(0);
  useEffect(() => {
    if (!active) return;
    start.current = Date.now();
    setSecs(0);
    const t = setInterval(() => setSecs(Math.floor((Date.now() - start.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [active]);
  return secs;
}
