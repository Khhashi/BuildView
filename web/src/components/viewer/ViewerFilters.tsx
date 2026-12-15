import { useEffect, useId, useState } from "react";
import type { Viewer } from "./engine";

type Props = {
  viewer: Pick<
    Viewer,
    "listFloors" | "showFloor" | "listSystems" | "setSystemVisible"
  >;
};

const ALL = "";

/** Filters for what the 3D view shows: one floor, and which building systems. */
export function ViewerFilters({ viewer }: Props) {
  const floorId = useId();
  const [floors, setFloors] = useState<string[]>([]);
  const [floor, setFloor] = useState(ALL);
  const [systems] = useState(() => viewer.listSystems());
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  useEffect(() => {
    let current = true;
    viewer.listFloors().then((names) => current && setFloors(names));
    return () => {
      current = false;
    };
  }, [viewer]);

  const showSystems = systems.length > 1;
  if (floors.length === 0 && !showSystems) return null;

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
    <div className="absolute top-2 left-2 z-10 flex max-w-[calc(100%-1rem)] flex-col gap-2 rounded-md bg-white/95 px-2 py-1.5 text-sm shadow-sm max-sm:top-14 dark:bg-slate-900/95">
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
                onChange={(event) => toggleSystem(system, event.target.checked)}
                className="accent-brand-900"
              />
              {system}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
