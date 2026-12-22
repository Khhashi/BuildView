"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

/**
 * Choices kept in this browser tab (sessionStorage), so they survive a reload
 * but not a new tab. Values are stored as JSON under "buildview:<key>".
 */
const PREFIX = "buildview:";
const listeners = new Set<() => void>();
// Parsed values by their stored text, so a snapshot stays the same object.
const parsed = new Map<string, unknown>();
// Used when storage is blocked (private modes, strict settings): the choice
// then lasts until the page is left.
const memory = new Map<string, string | null>();

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(PREFIX + key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Reads a kept value, or `fallback` when there is none or it is unreadable. */
export function readKept<T>(key: string, fallback: T): T {
  const raw = typeof window === "undefined" ? null : read(key);
  if (raw === null) return fallback;
  if (!parsed.has(raw)) {
    try {
      parsed.set(raw, JSON.parse(raw));
    } catch {
      return fallback;
    }
  }
  return parsed.get(raw) as T;
}

/** Stores a value, or forgets it when it is `undefined`. */
export function writeKept(key: string, value: unknown) {
  memory.set(key, value === undefined ? null : JSON.stringify(value));
  try {
    if (value === undefined) window.sessionStorage.removeItem(PREFIX + key);
    else window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Kept in memory only.
  }
  listeners.forEach((listener) => listener());
}

/**
 * Like useState, but the value is kept in the tab under `key`. The server and
 * the first render use `initial`, so hydration matches; the kept value follows.
 * `accept` can reject a kept value that is no longer valid. Pass an `initial`
 * that keeps its identity between renders (a constant or a memoised value).
 * With a `null` key nothing is kept: it is plain state.
 */
export function useKept<T>(
  key: string | null,
  initial: T,
  accept: (value: unknown) => value is T = (v: unknown): v is T =>
    v !== undefined,
): [T, (next: T) => void] {
  const [own, setOwn] = useState(initial);
  const value = useSyncExternalStore(
    subscribe,
    () => {
      if (key === null) return own;
      const kept = readKept<unknown>(key, initial);
      return accept(kept) ? kept : initial;
    },
    () => (key === null ? own : initial),
  );
  const set = useCallback(
    (next: T) => (key === null ? setOwn(next) : writeKept(key, next)),
    [key],
  );
  return [value, set];
}
