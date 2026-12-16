import type { Selection } from "./selection";

/** Says which object is selected and lets the user clear it. */
export function SelectionBadge({
  selection,
  onClear,
}: {
  selection: Selection;
  onClear: () => void;
}) {
  return (
    <div
      role="status"
      aria-label="Selected object"
      className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-md bg-white/95 py-1 pr-1 pl-3 text-sm shadow-sm dark:bg-slate-900/95"
    >
      <span className="size-2.5 rounded-full bg-fuchsia-600" aria-hidden />
      <span>
        Object {selection.localId} in {selection.modelId}
      </span>
      <button
        type="button"
        onClick={onClear}
        className="rounded px-2 py-1 font-medium hover:bg-brand-100 dark:hover:bg-brand-900/60"
      >
        Clear
      </button>
    </div>
  );
}
