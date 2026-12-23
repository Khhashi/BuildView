"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { WallBox } from "./walls";

type Scene = Awaited<ReturnType<typeof load>>;
const load = async (container: HTMLElement, boxes: WallBox[]) =>
  (await import("./wall-scene")).drawWalls(container, boxes);

const field =
  "w-20 rounded-md border border-brand-500 bg-transparent px-2 py-1 tabular-nums";

/** True when `text` is a number from `min` to `max`. */
function valid(text: string, min: number, max: number) {
  const value = Number(text);
  return text.trim() !== "" && value >= min && value <= max;
}

/** The traced walls standing in 3D, with their height and thickness. */
export function WallPreview({
  boxes,
  onClose,
  onSave,
}: {
  boxes: WallBox[];
  onClose: () => void;
  /** Saves the walls as a model with these sizes in metres; editors only. */
  onSave?: (
    height: number,
    thickness: number,
  ) => Promise<{ href: string; label: string }>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  // What is typed, kept apart from the sizes in use, so a field can be empty
  // while a new number is typed.
  const [heightText, setHeightText] = useState("2.5");
  const [thicknessText, setThicknessText] = useState("20");
  const scene = useRef<Scene | null>(null);
  const [height, setHeight] = useState(2.5);
  const [thickness, setThickness] = useState(20);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  // The saved model, with the sizes it was saved at: it only counts while the
  // preview still shows those sizes.
  const [saved, setSaved] = useState<{
    href: string;
    label: string;
    height: number;
    thickness: number;
  } | null>(null);
  const savedHere =
    saved && saved.height === height && saved.thickness === thickness
      ? saved
      : null;
  const [saveError, setSaveError] = useState<string | null>(null);

  async function save() {
    if (!onSave) return;
    setSaving(true);
    setSaveError(null);
    try {
      const made = await onSave(height, thickness / 100);
      setSaved({ ...made, height, thickness });
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "Could not save the model.",
      );
    } finally {
      setSaving(false);
    }
  }
  // The sizes in metres, for the scene to use once it has loaded.
  const sizes = useRef({ height: 2.5, thickness: 0.2 });

  // Focus moves into the dialog, and back to where it was when it closes.
  useEffect(() => {
    const before = document.activeElement;
    dialog.current?.querySelector<HTMLElement>("input")?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  useEffect(() => {
    sizes.current = { height, thickness: thickness / 100 };
    scene.current?.build(height, thickness / 100);
  }, [height, thickness]);

  useEffect(() => {
    let current = true;
    if (!container.current) return;
    load(container.current, boxes)
      .then((made) => {
        if (!current) return made.dispose();
        scene.current = made;
        made.build(sizes.current.height, sizes.current.thickness);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [boxes]);

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Walls in 3D"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
        if (event.key !== "Tab") return;
        // Keep Tab inside the dialog.
        const items = [
          ...event.currentTarget.querySelectorAll<HTMLElement>("input, button"),
        ];
        const first = items[0];
        const last = items.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      className="fixed inset-4 z-40 flex flex-col overflow-hidden rounded-lg bg-white shadow-2xl sm:inset-10 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-4 border-b border-brand-100 px-4 py-2 text-sm dark:border-blueprint-line">
        <h2 className="font-semibold">Walls in 3D</h2>
        <label className="flex items-center gap-2">
          Height
          <input
            type="number"
            min={1}
            max={10}
            step={0.1}
            value={heightText}
            aria-invalid={!valid(heightText, 1, 10)}
            onChange={(e) => {
              setHeightText(e.target.value);
              setSaveError(null);
              if (valid(e.target.value, 1, 10))
                setHeight(Number(e.target.value));
            }}
            className={field}
          />
          m
        </label>
        <label className="flex items-center gap-2">
          Thickness
          <input
            type="number"
            min={5}
            max={100}
            step={1}
            value={thicknessText}
            aria-invalid={!valid(thicknessText, 5, 100)}
            onChange={(e) => {
              setThicknessText(e.target.value);
              setSaveError(null);
              if (valid(e.target.value, 5, 100))
                setThickness(Number(e.target.value));
            }}
            className={field}
          />
          cm
        </label>
        <div className="ml-auto flex items-center gap-3">
          {savedHere && (
            <Link
              href={savedHere.href}
              className="underline underline-offset-4"
            >
              Saved as {savedHere.label}. Open the 3D model
            </Link>
          )}
          {saveError && (
            <span role="alert" className="text-red-700 dark:text-red-300">
              {saveError}
            </span>
          )}
          {onSave && !savedHere && (
            <button
              type="button"
              disabled={
                saving ||
                !valid(heightText, 1, 10) ||
                !valid(thicknessText, 5, 100)
              }
              onClick={() => void save()}
              className="rounded-md bg-brand-900 px-2.5 py-1 font-medium text-white disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save as model"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-brand-300 px-2.5 py-1"
          >
            Close
          </button>
        </div>
      </div>
      {(!valid(heightText, 1, 10) || !valid(thicknessText, 5, 100)) && (
        <p role="alert" className="px-4 pt-2 text-sm">
          Use a height from 1 to 10 m and a thickness from 5 to 100 cm.
        </p>
      )}
      {failed && (
        <p role="alert" className="p-4">
          This browser cannot show 3D.
        </p>
      )}
      <div ref={container} className="min-h-0 flex-1" />
    </div>
  );
}
