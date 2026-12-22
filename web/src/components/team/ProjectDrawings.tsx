"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  formatSize,
  type Drawing,
  type FindingsApi,
} from "@/lib/findings-api";
import { useApi } from "@/lib/use-api";

const MAX_BYTES = 50 * 1024 * 1024;
const ACCEPT = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";
const field =
  "rounded-md border border-brand-300 bg-transparent px-2 py-1.5 dark:border-brand-500/50";

const KIND: Record<Drawing["content_type"], string> = {
  "application/pdf": "PDF",
  "image/png": "PNG",
  "image/jpeg": "JPEG",
};

/** The project's PDF and image drawings, with a form for editors to add one. */
export function ProjectDrawings({
  slug,
  canUpload,
  api: given,
}: {
  slug: string;
  canUpload: boolean;
  api?: FindingsApi;
}) {
  const api = useApi(given);
  const [drawings, setDrawings] = useState<Drawing[] | null>(null);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setDrawings(await api.drawings(slug));
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Could not load the drawings.",
      );
    }
  }, [api, slug]);

  useEffect(() => {
    void (async () => load())();
  }, [load]);

  async function add(form: HTMLFormElement) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError("Drawings must be 50 MB or smaller.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.addDrawing(slug, name.trim() || file.name, file);
      setName("");
      setFile(null);
      form.reset();
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Something went wrong. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function open(drawing: Drawing) {
    try {
      const { url } = await api.drawingLink(slug, drawing.id);
      window.open(url, "_blank", "noopener");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not open it.");
    }
  }

  return (
    <section
      aria-labelledby="section-drawings"
      className="rounded-lg border border-brand-100 p-4 dark:border-brand-900"
    >
      <h2 id="section-drawings" className="font-semibold">
        Drawings
      </h2>
      {drawings && drawings.length === 0 && (
        <p className="mt-2 text-sm opacity-75">
          No drawings yet.
          {canUpload && " Add a floor plan or section as PDF or image."}
        </p>
      )}
      {drawings && drawings.length > 0 && (
        <ul className="mt-2 divide-y divide-brand-100 text-sm dark:divide-brand-900">
          {drawings.map((drawing) => (
            <li
              key={drawing.id}
              className="flex items-baseline justify-between gap-3 py-1.5"
            >
              <button
                type="button"
                onClick={() => void open(drawing)}
                className="truncate text-left underline-offset-4 hover:underline"
              >
                {drawing.name}
              </button>
              <span className="shrink-0 opacity-75">
                {KIND[drawing.content_type]}, {formatSize(drawing.size_bytes)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <form
          className="mt-3 flex flex-wrap gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void add(e.currentTarget);
          }}
        >
          <input
            aria-label="Drawing name"
            placeholder="Name, e.g. Ground floor plan"
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${field} min-w-0 flex-1`}
          />
          <input
            aria-label="Drawing file"
            type="file"
            accept={ACCEPT}
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="min-w-0 flex-1 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !file}
            className="rounded-md bg-brand-900 px-3 py-1.5 font-medium text-white hover:bg-brand-900/90 disabled:opacity-60"
          >
            {busy ? "Adding…" : "Add drawing"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </section>
  );
}
