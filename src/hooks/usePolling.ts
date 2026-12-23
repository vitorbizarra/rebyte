import { useCallback, useEffect, useRef, useState } from "react";
import { toAppError } from "../lib/ipc";
import { isHidden, onVisibilityChange } from "../lib/visibility";
import type { AppError } from "../types/system";

export interface Resource<T> {
  /** Last good value. Kept when a later refresh fails. */
  data: T | null;
  error: AppError | null;
  refresh: () => void;
}

/**
 * Loads a value and optionally keeps it fresh. The next request is scheduled
 * only after the previous one settles, and nothing runs while the window is
 * hidden or minimised.
 *
 * @param load Must be a stable function.
 * @param nextDelay Milliseconds until the next load, or null to load once.
 */
export function usePolling<T>(
  load: () => Promise<T>,
  nextDelay: (data: T | null) => number | null,
): Resource<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [generation, setGeneration] = useState(0);
  const delayRef = useRef(nextDelay);

  useEffect(() => {
    delayRef.current = nextDelay;
  });

  useEffect(() => {
    let cancelled = false;
    let loading = false;
    let timer: number | undefined;

    const run = async () => {
      window.clearTimeout(timer);
      loading = true;
      let latest: T | null = null;
      try {
        latest = await load();
        if (cancelled) return;
        setData(latest);
        setError(null);
      } catch (e) {
        if (cancelled) return;
        setError(toAppError(e));
      } finally {
        loading = false;
      }
      const delay = delayRef.current(latest);
      if (delay !== null && !isHidden()) timer = window.setTimeout(run, delay);
    };

    const stopWatching = onVisibilityChange((hidden) => {
      if (hidden) window.clearTimeout(timer);
      else if (!loading && delayRef.current(null) !== null) void run();
    });

    void run();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stopWatching();
    };
  }, [load, generation]);

  const refresh = useCallback(() => setGeneration((n) => n + 1), []);
  return { data, error, refresh };
}
