import { useEffect, useId, useState } from "react";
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
};

const ALL = "";

/** Filters for what the 3D view shows: one floor, which building systems, and a
 * section cut through the model. */
export function ViewerFilters({ viewer }: Props) {
  const floorId = useId();
  const [floors, setFloors] = useState<string[]>([]);
  const [floor, setFloor] = useState(ALL);
  const [systems] = useState(() => viewer.listSystems());
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const sectionId = useId();
  const [axis, setAxis] = useState<SectionAxis>("off");
  const [position, setPosition] = useState(50);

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
    setAxis(nextAxis);
    setPosition(nextPosition);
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
    setHidden(next);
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
              value={floor}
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
