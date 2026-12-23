"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

/**
 * Choices kept in this browser tab (sessionStorage), so they survive a reload
 * but not a new tab. Values are stored as JSON under "buildview:<key>".
 */
const PREFIX = "buildview:";
const listeners = new Set<() => void>();
// The last parsed value for each key, so a snapshot stays the same object
// while its stored text does not change.
const parsed = new Map<string, { raw: string; value: unknown }>();
// Values that could not be stored (storage blocked or full): the choice then
// lasts until the page is left, and wins over what storage still holds.
const memory = new Map<string, string | null>();

function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.sessionStorage.getItem(PREFIX + key);
  } catch {
    return null;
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
  const last = parsed.get(key);
  if (last?.raw === raw) return last.value as T;
  try {
    const value: unknown = JSON.parse(raw);
    parsed.set(key, { raw, value });
    return value as T;
  } catch {
    return fallback;
  }
}

/** Stores a value, or forgets it when it is `undefined`. */
export function writeKept(key: string, value: unknown) {
  const raw = value === undefined ? null : JSON.stringify(value);
  try {
    if (raw === null) window.sessionStorage.removeItem(PREFIX + key);
    else window.sessionStorage.setItem(PREFIX + key, raw);
    memory.delete(key);
  } catch {
    memory.set(key, raw);
  }
  listeners.forEach((listener) => listener());
}

/** Forgets every kept choice in this tab. */
export function forgetAllKept() {
  try {
    for (const key of Object.keys(window.sessionStorage))
      if (key.startsWith(PREFIX)) window.sessionStorage.removeItem(key);
  } catch {
    // Nothing kept in storage.
  }
  memory.clear();
  parsed.clear();
  listeners.forEach((listener) => listener());
}

/**
 * Kept choices, such as unsent comments, belong to the person signed in.
 * When someone else (or no one) is signed in in this tab, they are forgotten.
 */
export function keepFor(person: string | null) {
  const owner = readKept<string | null>("owner", null);
  if (owner === person) return;
  forgetAllKept();
  if (person !== null) writeKept("owner", person);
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
