import { useCallback, useSyncExternalStore } from "react";
import { storageService } from "@/lib/storage/storage-service";

/** Generic key/value hook for small UI preferences, backed by storageService. */
export function useLocalStorage<T>(key: string, initial: T): [T, (value: T) => void] {
  const value = useSyncExternalStore(
    (l) => storageService.subscribe(key, l),
    () => storageService.read<T>(key, initial),
    () => initial,
  );
  const set = useCallback((v: T) => storageService.write(key, v), [key]);
  return [value, set];
}
