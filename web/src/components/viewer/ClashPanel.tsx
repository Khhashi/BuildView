import { useState } from "react";
import {
  clashSystems,
  clashTitle,
  formatOverlap,
  type Clash,
  type ClashReport,
} from "./clash-report";
import { MakeFindingButton } from "./MakeFindingButton";
import { usePanelOpen } from "./panel-group";
import { isWide } from "./screen";

type Props = {
  report: ClashReport;
  /** Shows a clash in 3D. Resolves to false if its objects are not in the models. */
  onShow: (clash: Clash) => Promise<boolean>;
  /** Saves a clash as a finding and resolves to its number. Left out when the person may not. */
  onMakeFinding?: (clash: Clash) => Promise<number>;
  /** The finding already made for a clash, if any. */
  findingFor?: (clash: Clash) => number | undefined;
  /** Shows a "check real shapes" switch when given. */
  exact?: { on: boolean; checking: boolean };
  onExactChange?: (on: boolean) => void;
};

/** List of clashes. Choosing one highlights its two objects and zooms to them. */
export function ClashPanel({
  report,
  onShow,
  onMakeFinding,
  findingFor,
  exact,
  onExactChange,
}: Props) {
  // Folded on phones at first, and again after choosing, so the model stays visible.
  const [open, setOpen] = usePanelOpen("clashes");
  const [active, setActive] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);

  async function show(index: number) {
    setActive(index);
    if (!isWide()) setOpen(false);
    setMissing(!(await onShow(report.clashes[index]!)));
  }

  return (
    <section
      aria-label="Clashes"
      className="flex max-h-72 flex-col overflow-hidden rounded-md bg-white/95 text-sm shadow-sm sm:max-h-96 dark:bg-slate-900/95"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between gap-2 px-3 py-2 font-medium"
      >
        Clashes ({report.clashes.length})
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <>
          {exact && (
            <label className="flex items-center gap-2 border-t border-brand-100 px-3 py-1.5 text-xs dark:border-brand-900">
              <input
                type="checkbox"
                checked={exact.on}
                disabled={exact.checking}
                onChange={(e) => onExactChange?.(e.target.checked)}
              />
              {exact.checking ? "Checking…" : "Check the real shapes (slower)"}
            </label>
          )}
          {report.warnings?.map((warning) => (
            <p
              key={warning}
              role="alert"
              className="border-t border-amber-300 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
            >
              {warning}
            </p>
          ))}
          <ol className="overflow-y-auto border-t border-brand-100 dark:border-brand-900">
            {report.clashes.map((clash, index) => (
              <li key={`${clash.a.guid}-${clash.b.guid}`}>
                <button
                  type="button"
                  aria-current={active === index ? "true" : undefined}
                  onClick={() => void show(index)}
                  className="flex w-full items-baseline justify-between gap-2 px-3 py-1.5 text-left hover:bg-brand-50 aria-[current]:bg-brand-100 dark:hover:bg-brand-900/40 dark:aria-[current]:bg-brand-900/70"
                >
                  <span className="min-w-0">
                    <span className="block truncate">{clashTitle(clash)}</span>
                    <span className="block truncate text-xs opacity-70">
                      {clashSystems(clash)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatOverlap(clash.overlap_mm)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {onMakeFinding && active !== null && (
            <MakeFindingButton
              key={active}
              onMake={() => onMakeFinding(report.clashes[active]!)}
              existing={findingFor?.(report.clashes[active]!)}
            />
          )}
          {missing && (
            <p
              role="alert"
              className="border-t border-brand-100 px-3 py-2 dark:border-brand-900"
            >
              These objects were not found in the loaded models.
            </p>
          )}
          <p className="border-t border-brand-100 px-3 py-1.5 text-xs opacity-70 dark:border-brand-900">
            {report.method === "exact"
              ? "Real shapes cross or lie inside each other."
              : `Overlapping bounding boxes, more than ${report.tolerance_mm} mm.`}{" "}
            <span className="text-fuchsia-700 dark:text-fuchsia-400">■</span>{" "}
            first object,{" "}
            <span className="text-blue-600 dark:text-blue-400">■</span> second.
          </p>
        </>
      )}
    </section>
  );
}
