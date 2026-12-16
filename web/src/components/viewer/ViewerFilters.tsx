import { useEffect, useId, useState } from "react";
import type { Viewer } from "./engine";

type Props = { viewer: Pick<Viewer, "listFloors" | "showFloor"> };

const ALL = "";

/** Filters for what the 3D view shows. Starts with a floor filter. */
export function ViewerFilters({ viewer }: Props) {
  const floorId = useId();
  const [floors, setFloors] = useState<string[]>([]);
  const [floor, setFloor] = useState(ALL);

  useEffect(() => {
    let current = true;
    viewer.listFloors().then((names) => current && setFloors(names));
    return () => {
      current = false;
    };
  }, [viewer]);

  if (floors.length === 0) return null;

  function changeFloor(next: string) {
    setFloor(next);
    void viewer.showFloor(next === ALL ? null : next);
  }

  return (
    <div className="absolute top-2 left-2 z-10 flex items-center gap-2 rounded-md bg-white/95 px-2 py-1 text-sm shadow-sm max-sm:top-14 dark:bg-slate-900/95">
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
  );
}
