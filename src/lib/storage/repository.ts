import { storageService } from "./storage-service";

export interface Entity {
  id: string;
}

export interface Repository<T extends Entity> {
  readonly key: string;
  list(): T[];
  get(id: string): T | undefined;
  create(item: T): T;
  update(id: string, patch: Partial<T>): T;
  remove(id: string): void;
  replaceAll(items: T[]): void;
  subscribe(listener: () => void): () => void;
}

const EMPTY: never[] = [];

/** Generic CRUD collection backed by storageService. */
export function createRepository<T extends Entity>(key: string): Repository<T> {
  const list = () => storageService.read<T[]>(key, EMPTY as T[]);
  return {
    key,
    list,
    get: (id) => list().find((i) => i.id === id),
    create(item) {
      storageService.write(key, [item, ...list()]);
      return item;
    },
    update(id, patch) {
      let updated: T | undefined;
      const next = list().map((i) => {
        if (i.id !== id) return i;
        updated = { ...i, ...patch };
        return updated;
      });
      if (!updated) throw new Error(`Record ${id} not found`);
      storageService.write(key, next);
      return updated;
    },
    remove(id) {
      storageService.write(
        key,
        list().filter((i) => i.id !== id),
      );
    },
    replaceAll(items) {
      storageService.write(key, items);
    },
    subscribe: (listener) => storageService.subscribe(key, listener),
  };
}

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${rand}`;
}
