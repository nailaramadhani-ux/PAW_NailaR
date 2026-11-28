export function loadFromStorage<T>(
  key: string,
  fallback: T,
  storage: Storage = window.localStorage,
): T {
  try {
    const rawValue: string | null = storage.getItem(key);
    if (rawValue === null) {
      return fallback;
    }
    return JSON.parse(rawValue) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(
  key: string,
  value: T,
  storage: Storage = window.localStorage,
): boolean {
  try {
    const serialized: string = JSON.stringify(value);
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}
