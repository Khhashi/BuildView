"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  formatSize,
  latestVersions,
  type FindingsApi,
  type ModelVersion,
} from "@/lib/findings-api";
import { useApi } from "@/lib/use-api";

const MAX_BYTES = 200 * 1024 * 1024;
const field =
  "rounded-md border border-brand-300 bg-transparent px-2 py-1.5 dark:border-brand-500/50";

/** Uploaded model versions by building system, with an upload form for editors. */
export function ModelVersions({
  slug,
  canUpload,
  api: given,
  onChange,
}: {
  slug: string;
  canUpload: boolean;
  api?: FindingsApi;
  /** Called with the list after each load, e.g. to show an "Open 3D model" link.
   * Pass a stable function (useCallback), or the list loads again on each render. */
  onChange?: (versions: ModelVersion[]) => void;
}) {
  const api = useApi(given);
  const [versions, setVersions] = useState<ModelVersion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await api.versions(slug);
      setVersions(list);
      onChange?.(list);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "Could not load the model versions.",
      );
    }
  }, [api, slug, onChange]);

  useEffect(() => {
    void (async () => load())();
  }, [load]);

  const systems = versions ? latestVersions(versions).map((v) => v.system) : [];

  return (
    <section
      aria-labelledby="section-versions"
      className="rounded-lg border border-brand-100 p-4 dark:border-brand-900"
    >
      <h2 id="section-versions" className="font-semibold">
        Model versions
      </h2>
      {versions === null && !error && (
        <p className="mt-2 text-sm opacity-70">Loading…</p>
      )}
      {versions?.length === 0 && (
        <p className="mt-2 text-sm opacity-70">
          No models yet.
          {canUpload && " Upload one IFC file for each building system."}
        </p>
      )}
      {versions && versions.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {versions.map((v) => (
            <li
              key={`${v.system}-${v.version}`}
              className="flex flex-wrap gap-x-2"
            >
              <span className="font-medium">
                {v.system} v{v.version}
              </span>
              <span className="opacity-80">{v.file_name}</span>
              <span className="opacity-60">
                {formatSize(v.size_bytes)} · {v.element_total} objects ·{" "}
                {v.uploaded_by} · {new Date(v.uploaded_at).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canUpload && versions !== null && (
        <UploadForm slug={slug} api={api} systems={systems} onUploaded={load} />
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}

/**
 * Starts the clash check and comparison for the new version in the background,
 * so the API has kept the results by the time someone opens the 3D model.
 * Failures do not matter here: the 3D view asks again.
 */
export function warmChecks(
  api: FindingsApi,
  slug: string,
  made: ModelVersion,
  systemsBefore: string[],
) {
  const systems = new Set([...systemsBefore, made.system]);
  if (systems.size >= 2) void api.clashes(slug).catch(() => undefined);
  if (made.version > 1)
    void api.changes(slug, made.system).catch(() => undefined);
}

function UploadForm({
  slug,
  api,
  systems,
  onUploaded,
}: {
  slug: string;
  api: FindingsApi;
  systems: string[];
  onUploaded: () => Promise<void>;
}) {
  const [system, setSystem] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [inputKey, setInputKey] = useState(0);

  async function submit() {
    if (!file || !system.trim()) return;
    if (!file.name.toLowerCase().endsWith(".ifc")) {
      setMessage({ ok: false, text: "Choose an .ifc file." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage({ ok: false, text: "Files must be 200 MB or smaller." });
      return;
    }
    setMessage(null);
    setProgress(0);
    try {
      const made = await api.upload(slug, system.trim(), file, setProgress);
      setMessage({
        ok: true,
        text: `Uploaded ${made.system} version ${made.version}.`,
      });
      setFile(null);
      setInputKey((n) => n + 1);
      warmChecks(api, slug, made, systems);
      await onUploaded();
    } catch (e) {
      setMessage({
        ok: false,
        text:
          e instanceof ApiError ? e.message : "The upload failed. Try again.",
      });
    } finally {
      setProgress(null);
    }
  }

  const busy = progress !== null;

  return (
    <form
      className="mt-4 flex flex-col gap-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Building system"
          placeholder="Building system, e.g. HVAC"
          list={`systems-${slug}`}
          required
          maxLength={100}
          value={system}
          onChange={(e) => setSystem(e.target.value)}
          className={`${field} min-w-0 flex-1`}
        />
        <datalist id={`systems-${slug}`}>
          {systems.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <input
          key={inputKey}
          aria-label="IFC file"
          type="file"
          accept=".ifc"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="min-w-0 flex-1 text-sm"
        />
        <button
          type="submit"
          disabled={busy || !file || !system.trim()}
          className="rounded-md bg-brand-900 px-3 py-1.5 font-medium text-white hover:bg-brand-900/90 disabled:opacity-50"
        >
          {busy ? "Uploading…" : "Upload"}
        </button>
      </div>
      {busy && (
        <div className="flex items-center gap-2">
          <progress
            aria-label="Upload progress"
            max={1}
            value={progress}
            className="h-2 flex-1"
          />
          <span className="tabular-nums">
            {progress >= 1
              ? "Checking the file…"
              : `${Math.round(progress * 100)} %`}
          </span>
        </div>
      )}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "" : "text-red-700 dark:text-red-400"}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
