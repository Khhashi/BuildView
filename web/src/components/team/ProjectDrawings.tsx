"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  // Problems reading (the list or a file) and adding are kept apart, so one
  // clearing does not hide the other.
  const [readError, setReadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only the newest list request may set the list.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const list = await api.drawings(slug);
      if (request !== latest.current) return;
      setDrawings(list);
      setReadError(null);
    } catch (e) {
      if (request !== latest.current) return;
      setReadError(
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
      // The API takes names up to 200 characters; the file keeps its own name.
      await api.addDrawing(
        slug,
        (name.trim() || file.name).slice(0, 200),
        file,
      );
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
    // Open the tab during the click, before waiting for the link, or the
    // browser may block it as a pop-up.
    const tab = window.open("", "_blank");
    if (!tab) {
      setReadError(
        "Your browser blocked the new tab. Allow pop-ups and try again.",
      );
      return;
    }
    tab.opener = null;
    try {
      const { url } = await api.drawingLink(slug, drawing.id);
      tab.location.href = url;
      setReadError(null);
    } catch (e) {
      tab.close();
      setReadError(e instanceof ApiError ? e.message : "Could not open it.");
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
          aria-busy={busy}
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
            disabled={busy}
            className={`${field} min-w-0 flex-1`}
          />
          <input
            aria-label="Drawing file"
            type="file"
            accept={ACCEPT}
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            disabled={busy}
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
      {[readError, error].map(
        (message) =>
          message && (
            <p
              key={message}
              role="alert"
              className="mt-2 text-sm text-red-700 dark:text-red-300"
            >
              {message}
            </p>
          ),
      )}
    </section>
  );
}
