import { useSyncExternalStore } from "react";
import type { Entity, Repository } from "@/lib/storage/repository";
import { SettingsService, DEFAULT_SETTINGS } from "@/services";
import type { AdminSettings } from "@/types";

const EMPTY: never[] = [];

/** Subscribes a component to a repository; re-renders only when that collection changes. */
export function useCollection<T extends Entity>(repo: Pick<Repository<T>, "list" | "subscribe">): T[] {
  return useSyncExternalStore(repo.subscribe, repo.list, () => EMPTY as T[]);
}

export function useSettings(): AdminSettings {
  return useSyncExternalStore(SettingsService.subscribe, SettingsService.get, () => DEFAULT_SETTINGS);
}
