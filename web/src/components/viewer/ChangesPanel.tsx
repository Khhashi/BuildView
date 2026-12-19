import { useRef, useState } from "react";
import {
  changeSummary,
  objectLabel,
  type ChangedObject,
  type ChangeReport,
  type ComparedObject,
} from "./change-report";
import { MakeFindingButton } from "./MakeFindingButton";
import { usePanelOpen } from "./panel-group";
import { isWide } from "./screen";

type Props = {
  report: ChangeReport;
  /** Shows an object in 3D. Resolves to false if it is not in the loaded models. */
  onShow: (guid: string, kind: "added" | "changed") => Promise<boolean>;
  /** Saves a change as a finding and resolves to its number. Left out when the person may not. */
  onMakeFinding?: (
    kind: "added" | "changed",
    item: ComparedObject | ChangedObject,
  ) => Promise<number>;
  /** The finding already made for an object (by GlobalId), if any. */
  findingFor?: (guid: string) => number | undefined;
  /** Shows a removed object from the previous version. Left out when that
   * version is not loaded; removed objects are then only listed. */
  onShowRemoved?: (guid: string) => Promise<boolean>;
};

const rowClass =
  "flex w-full flex-col px-3 py-1.5 text-left hover:bg-brand-50 aria-[current]:bg-brand-100 dark:hover:bg-brand-900/40 dark:aria-[current]:bg-brand-900/70";

/** What changed since the previous version: added, changed and removed objects. */
export function ChangesPanel({
  report,
  onShow,
  onMakeFinding,
  findingFor,
  onShowRemoved,
}: Props) {
  // Folded on phones at first, and again after choosing, so the model stays visible.
  const [open, setOpen] = usePanelOpen("changes");
  const [active, setActive] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  // Only the newest choice may report that its object is missing.
  const latest = useRef(0);

  async function show(guid: string, kind: "added" | "changed" | "removed") {
    const request = ++latest.current;
    setActive(guid);
    if (!isWide()) setOpen(false);
    const shown =
      kind === "removed"
        ? await onShowRemoved!(guid)
        : await onShow(guid, kind);
    if (request === latest.current) setMissing(!shown);
  }

  const added = report.added.find((item) => item.guid === active);
  const changed = report.changed.find((item) => item.new_guid === active);
  const activeItem = added
    ? { kind: "added" as const, item: added }
    : changed
      ? { kind: "changed" as const, item: changed }
      : null;

  return (
    <section
      aria-label="Changes"
      className="flex max-h-72 flex-col overflow-hidden rounded-md bg-white/95 text-sm shadow-sm sm:max-h-96 dark:bg-slate-900/95"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between gap-2 px-3 py-2 text-left font-medium"
      >
        <span>
          Changes in {report.system}
          <span className="block text-xs font-normal opacity-70">
            {changeSummary(report)}
          </span>
        </span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>

      {open && (
        <div className="overflow-y-auto border-t border-brand-100 dark:border-brand-900">
          <Group title="Added" dot="bg-green-600" count={report.added.length}>
            {report.added.map((item) => (
              <li key={item.guid}>
                <button
                  type="button"
                  aria-current={active === item.guid ? "true" : undefined}
                  onClick={() => void show(item.guid, "added")}
                  className={rowClass}
                >
                  {objectLabel(item)}
                </button>
              </li>
            ))}
          </Group>
          <Group
            title="Changed"
            dot="bg-amber-600"
            count={report.changed.length}
          >
            {report.changed.map((item) => (
              <li key={item.new_guid}>
                <button
                  type="button"
                  aria-current={active === item.new_guid ? "true" : undefined}
                  onClick={() => void show(item.new_guid, "changed")}
                  className={rowClass}
                >
                  {objectLabel(item)}
                  <span className="text-xs opacity-70">
                    {item.changes.join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </Group>
          <Group title="Removed" dot="bg-red-600" count={report.removed.length}>
            {report.removed.map((item) =>
              onShowRemoved ? (
                <li key={item.guid}>
                  <button
                    type="button"
                    aria-current={active === item.guid ? "true" : undefined}
                    onClick={() => void show(item.guid, "removed")}
                    className={rowClass}
                  >
                    {objectLabel(item)}
                    <span className="text-xs opacity-70">
                      Not in this version · shown from the previous one
                    </span>
                  </button>
                </li>
              ) : (
                <li key={item.guid} className="px-3 py-1.5">
                  {objectLabel(item)}
                  <span className="block text-xs opacity-70">
                    Not in this version
                  </span>
                </li>
              ),
            )}
          </Group>
          {onMakeFinding && activeItem && (
            <MakeFindingButton
              key={active}
              onMake={() => onMakeFinding(activeItem.kind, activeItem.item)}
              existing={active ? findingFor?.(active) : undefined}
            />
          )}
          {missing && (
            <p
              role="alert"
              className="border-t border-brand-100 px-3 py-2 dark:border-brand-900"
            >
              This object was not found in the loaded models.
            </p>
          )}
          <p className="border-t border-brand-100 px-3 py-1.5 text-xs opacity-70 dark:border-brand-900">
            {report.unchanged} objects unchanged.
          </p>
        </div>
      )}
    </section>
  );
}

function Group({
  title,
  dot,
  count,
  children,
}: {
  title: string;
  dot: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <div>
      <h3 className="flex items-center gap-2 px-3 pt-2 text-xs font-semibold uppercase opacity-80">
        <span className={`size-2 rounded-full ${dot}`} aria-hidden />
        {title} ({count})
      </h3>
      <ul>{children}</ul>
    </div>
  );
}
