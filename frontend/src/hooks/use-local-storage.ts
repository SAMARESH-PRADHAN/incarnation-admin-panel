import { useCallback, useEffect, useState } from "react";

/** Persists a UI preference in window.localStorage. */
export function useLocalStorage<T>(key: string, fallback: T) {
  const read = (): T => {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  };

  const [value, setValue] = useState<T>(read);

  useEffect(() => {
    setValue(read());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          // ignore storage errors
        }
        return resolved;
      });
    },
    [key],
  );

  return [value, set] as const;
}
