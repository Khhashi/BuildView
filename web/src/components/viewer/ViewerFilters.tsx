import { useEffect, useId, useRef, useState } from "react";
import { useKept } from "@/lib/kept";
import type { Viewer } from "./engine";
import { usePanelOpen } from "./panel-group";
import { sectionLabels, type SectionAxis } from "./section";

type Props = {
  viewer: Pick<
    Viewer,
    | "listFloors"
    | "showFloor"
    | "listSystems"
    | "setSystemVisible"
    | "setSection"
  >;
  /** Keeps the filters after a reload under this name, such as a project. */
  keepAs?: string;
};

const NONE: string[] = [];
const isText = (v: unknown): v is string => typeof v === "string";
const isList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(isText);
const isSection = (v: unknown): v is { axis: SectionAxis; position: number } =>
  typeof v === "object" &&
  v !== null &&
  Object.hasOwn(sectionLabels, (v as { axis?: string }).axis ?? "") &&
  Number.isFinite((v as { position?: unknown }).position) &&
  (v as { position: number }).position >= 0 &&
  (v as { position: number }).position <= 100;
const NO_SECTION = { axis: "off" as SectionAxis, position: 50 };

const ALL = "";

/** Filters for what the 3D view shows: one floor, which building systems, and a
 * section cut through the model. */
export function ViewerFilters({ viewer, keepAs }: Props) {
  const key = (name: string) => (keepAs ? `filters:${keepAs}:${name}` : null);
  const floorId = useId();
  const [floors, setFloors] = useState<string[]>([]);
  const [floor, setFloor] = useKept(key("floor"), ALL, isText);
  const [systems] = useState(() => viewer.listSystems());
  const [hiddenList, setHidden] = useKept(key("hidden"), NONE, isList);
  const hidden = new Set(hiddenList);
  const sectionId = useId();
  const [section, setSectionKept] = useKept(
    key("section"),
    NO_SECTION,
    isSection,
  );
  const { axis, position } = section;

  // Show the kept filters in the model once, when the view opens.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    for (const system of hiddenList)
      if (systems.includes(system)) void viewer.setSystemVisible(system, false);
    if (axis !== "off") viewer.setSection(axis, position / 100);
  }, [viewer, systems, hiddenList, axis, position]);
  useEffect(() => {
    if (floor !== ALL && floors.includes(floor)) void viewer.showFloor(floor);
    // Only when the floors arrive; changes go through changeFloor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, floors]);

  useEffect(() => {
    let current = true;
    viewer.listFloors().then((names) => current && setFloors(names));
    return () => {
      current = false;
    };
  }, [viewer]);

  const showSystems = systems.length > 1;
  // On phones the filters fold away behind a "Show" button, like the other
  // panels; on wider screens they are always visible.
  const [open, setOpen] = usePanelOpen("show");
  const contentId = useId();

  function changeSection(nextAxis: SectionAxis, nextPosition: number) {
    setSectionKept({ axis: nextAxis, position: nextPosition });
    viewer.setSection(nextAxis, nextPosition / 100);
  }

  function changeFloor(next: string) {
    setFloor(next);
    void viewer.showFloor(next === ALL ? null : next);
  }

  function toggleSystem(system: string, visible: boolean) {
    const next = new Set(hidden);
    if (visible) next.delete(system);
    else next.add(system);
    setHidden([...next]);
    void viewer.setSystemVisible(system, visible);
  }

  return (
    <div className="flex flex-col gap-2 rounded-md bg-white/95 px-2 py-1.5 text-sm shadow-sm dark:bg-slate-900/95">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between gap-2 py-0.5 font-medium sm:hidden"
      >
        Show
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      <div
        id={contentId}
        className={`flex-col gap-2 ${open ? "flex" : "hidden"} sm:flex`}
      >
        {floors.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor={floorId} className="font-medium">
              Floor
            </label>
            <select
              id={floorId}
              value={floors.includes(floor) ? floor : ALL}
              onChange={(event) => changeFloor(event.target.value)}
              className="max-w-48 rounded border border-brand-300 bg-transparent px-1.5 py-1 dark:border-brand-500"
            >
              <option value={ALL}>All floors</option>
              {floors.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        )}

        {showSystems && (
          <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <legend className="float-left mr-1 font-medium">Systems</legend>
            {systems.map((system) => (
              <label key={system} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={!hidden.has(system)}
                  onChange={(event) =>
                    toggleSystem(system, event.target.checked)
                  }
                  className="accent-brand-900"
                />
                {system}
              </label>
            ))}
          </fieldset>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={sectionId} className="font-medium">
            Section
          </label>
          <select
            id={sectionId}
            value={axis}
            onChange={(event) =>
              changeSection(event.target.value as SectionAxis, position)
            }
            className="rounded border border-brand-300 bg-transparent px-1.5 py-1 dark:border-brand-500"
          >
            {(Object.keys(sectionLabels) as SectionAxis[]).map((key) => (
              <option key={key} value={key}>
                {sectionLabels[key]}
              </option>
            ))}
          </select>
          {axis !== "off" && (
            <input
              type="range"
              min={0}
              max={100}
              value={position}
              aria-label="Section position"
              aria-valuetext={`${position} %`}
              onChange={(event) =>
                changeSection(axis, Number(event.target.value))
              }
              className="w-32 accent-brand-900"
            />
          )}
        </div>
      </div>
    </div>
  );
}
