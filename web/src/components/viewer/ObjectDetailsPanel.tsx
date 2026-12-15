import { useEffect, useState } from "react";
import type { Viewer } from "./engine";
import { describeItem, type ObjectDetails } from "./object-details";
import type { Selection } from "./selection";

type Props = {
  selection: Selection;
  viewer: Pick<Viewer, "getItemData">;
  onClose: () => void;
};

/**
 * Side panel with the attributes and properties of the selected object.
 * Give it a `key` per selection so it starts fresh for each object.
 */
export function ObjectDetailsPanel({ selection, viewer, onClose }: Props) {
  const [details, setDetails] = useState<ObjectDetails | "loading" | "error">(
    "loading",
  );

  useEffect(() => {
    let current = true;
    viewer
      .getItemData(selection)
      .then(
        (item) => current && setDetails(item ? describeItem(item) : "error"),
      )
      .catch(() => current && setDetails("error"));
    return () => {
      current = false;
    };
  }, [selection, viewer]);

  const title =
    typeof details === "object"
      ? (details.name ?? details.category)
      : "Selected object";

  return (
    <aside
      aria-label="Object details"
      className="absolute inset-x-2 bottom-2 z-10 flex max-h-[55%] flex-col overflow-hidden rounded-md bg-white/95 text-sm shadow-md sm:inset-x-auto sm:top-16 sm:right-2 sm:bottom-auto sm:max-h-[calc(100%-5rem)] sm:w-80 dark:bg-slate-900/95"
    >
      <div className="flex items-start gap-2 border-b border-brand-100 p-3 dark:border-brand-900">
        <span
          className="mt-1.5 size-2.5 shrink-0 rounded-full bg-fuchsia-600"
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold" title={title}>
            {title}
          </h2>
          <p className="text-xs opacity-70">
            {typeof details === "object" ? `${details.category} · ` : ""}
            {selection.modelId}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-1 font-medium hover:bg-brand-100 dark:hover:bg-brand-900/60"
        >
          Close
        </button>
      </div>

      <div className="overflow-y-auto p-3">
        {details === "loading" && (
          <p className="opacity-70">Loading details…</p>
        )}
        {details === "error" && (
          <p>The details for this object could not be read.</p>
        )}
        {typeof details === "object" && (
          <>
            <Rows rows={details.rows} />
            {details.groups.map((group) => (
              <details key={group.title} open className="mt-3">
                <summary className="cursor-pointer font-medium">
                  {group.title}
                </summary>
                <Rows rows={group.rows} />
              </details>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}

function Rows({ rows }: { rows: ObjectDetails["rows"] }) {
  return (
    <dl className="mt-1 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="truncate opacity-70" title={row.label}>
            {row.label}
          </dt>
          <dd className="break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
