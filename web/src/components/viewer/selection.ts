/** One object in one loaded model. */
export type Selection = {
  /** Name of the model, e.g. "Architecture". */
  modelId: string;
  /** The object's ID inside that model. */
  localId: number;
};

/** The shape That Open Engine uses for "these objects in these models". */
export function toModelIdMap(
  selection: Selection,
): Record<string, Set<number>> {
  return { [selection.modelId]: new Set([selection.localId]) };
}

export function sameSelection(
  a: Selection | null,
  b: Selection | null,
): boolean {
  return a?.modelId === b?.modelId && a?.localId === b?.localId;
}

/** Pointer moves smaller than this, in pixels, still count as a click. */
const CLICK_TOLERANCE = 5;

/** True for a click, false when the user dragged to rotate or pan the camera. */
export function isClick(
  down: { x: number; y: number },
  up: { x: number; y: number },
): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) <= CLICK_TOLERANCE;
}
