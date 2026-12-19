import * as THREE from "three";

/** Which way to cut the model. "off" shows it whole. */
export type SectionAxis = "off" | "horizontal" | "front" | "side";

export const sectionLabels: Record<SectionAxis, string> = {
  off: "No section",
  horizontal: "Horizontal (plan)",
  front: "Front to back",
  side: "Side to side",
};

const AXES = {
  horizontal: "y",
  front: "z",
  side: "x",
} as const;

/**
 * The cutting plane for a section through the models' box. `fraction` 0 is the
 * bottom, front or left of the box and 1 the top, back or right. Everything
 * beyond the plane is cut away, so a horizontal section shows the model below
 * that height, like a floor plan.
 */
export function sectionPlane(
  axis: Exclude<SectionAxis, "off">,
  fraction: number,
  box: THREE.Box3,
): { normal: THREE.Vector3; point: THREE.Vector3 } {
  const key = AXES[axis];
  const t = Math.min(1, Math.max(0, fraction));
  const point = box.getCenter(new THREE.Vector3());
  point[key] = box.min[key] + (box.max[key] - box.min[key]) * t;
  // Three.js keeps what lies on the side the normal points to, so point it back.
  const normal = new THREE.Vector3();
  normal[key] = -1;
  return { normal, point };
}
