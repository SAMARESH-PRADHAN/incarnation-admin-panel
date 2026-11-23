/**
 * The only module that touches window.localStorage.
 * Keeps a parsed in-memory cache so reads are cheap and snapshot references stay stable
 * for useSyncExternalStore. Swap this module for an API client to move to a backend.
 */
type Listener = () => void;

const cache = new Map<string, unknown>();
const listeners = new Map<string, Set<Listener>>();

export class StorageQuotaError extends Error {
  constructor() {
    super("Browser storage is full. Remove some images or data and try again.");
    this.name = "StorageQuotaError";
  }
}

function hasStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

function notify(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

let crossTabBound = false;
function bindCrossTab() {
  if (crossTabBound || typeof window === "undefined") return;
  crossTabBound = true;
  window.addEventListener("storage", (e) => {
    if (!e.key) return;
    cache.delete(e.key);
    notify(e.key);
  });
}

export const storageService = {
  has(key: string): boolean {
    if (!hasStorage()) return false;
    return window.localStorage.getItem(key) !== null;
  },

  read<T>(key: string, fallback: T): T {
    if (cache.has(key)) return cache.get(key) as T;
    if (!hasStorage()) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    try {
      const parsed = JSON.parse(raw) as T;
      cache.set(key, parsed);
      return parsed;
    } catch {
      return fallback;
    }
  },

  write<T>(key: string, value: T): void {
    if (hasStorage()) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        if (err instanceof DOMException && (err.name === "QuotaExceededError" || err.code === 22)) {
          throw new StorageQuotaError();
        }
        throw err;
      }
    }
    cache.set(key, value);
    notify(key);
  },

  remove(key: string): void {
    if (hasStorage()) window.localStorage.removeItem(key);
    cache.delete(key);
    notify(key);
  },

  subscribe(key: string, listener: Listener): () => void {
    bindCrossTab();
    let set = listeners.get(key);
    if (!set) {
      set = new Set();
      listeners.set(key, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  },
};
