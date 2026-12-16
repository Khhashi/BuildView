"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, type FindingsApi } from "@/lib/findings-api";

/** Owners delete a project after typing its web address, so a slip cannot do it. */
export function DeleteProject({
  slug,
  api,
}: {
  slug: string;
  api: FindingsApi;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.deleteProject(slug);
      router.push("/projects");
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "Could not delete the project. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="section-delete"
      className="rounded-lg border border-red-200 p-4 dark:border-red-900"
    >
      <h2 id="section-delete" className="font-semibold">
        Delete project
      </h2>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
        >
          Delete this project…
        </button>
      ) : (
        <form
          className="mt-2 flex flex-col gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed === slug) void remove();
          }}
        >
          <p>
            This removes the team, every finding and comment, and all uploaded
            models. It cannot be undone. Type <strong>{slug}</strong> to
            confirm.
          </p>
          <input
            aria-label="Project address to confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="rounded-md border border-brand-300 bg-transparent px-2 py-1.5 dark:border-brand-500/50"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={typed !== slug || busy}
              className="rounded-md bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800 disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Delete for good"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setTyped("");
              }}
              className="rounded-md border border-brand-300 px-3 py-1.5 dark:border-brand-500/50"
            >
              Cancel
            </button>
          </div>
          {error && (
            <p role="alert" className="text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
