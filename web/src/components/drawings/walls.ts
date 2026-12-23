/**
 * Walls traced on a floor plan. Points are in page units: x from 0 to 1
 * across the page, and y from 0 down in the same unit, so distances are true
 * to the drawing whatever its shape.
 */
export type Point = { x: number; y: number };
export type Wall = { a: Point; b: Point };

/** Metres for one page unit (the page's width), from a known length. */
export type Scale = { metresPerUnit: number };

/** A click's position as a fraction of the drawing (0–1 both ways) in page units. */
export function toPage(fx: number, fy: number, aspect: number): Point {
  // aspect = height / width of the page.
  return { x: fx, y: fy * aspect };
}

export function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * The scale from a line drawn over something whose real length is known, such
 * as a dimension line. Null if the line is too short, or the line or length
 * is not a finite, positive number.
 */
export function scaleFrom(a: Point, b: Point, metres: number): Scale | null {
  const units = distance(a, b);
  if (!Number.isFinite(metres) || metres <= 0) return null;
  if (!Number.isFinite(units) || !(units >= 0.002)) return null;
  return { metresPerUnit: metres / units };
}

export function lengthInMetres(wall: Wall, scale: Scale) {
  return distance(wall.a, wall.b) * scale.metresPerUnit;
}

/** "3.45 m", or "85 cm" below a metre. */
export function formatLength(metres: number) {
  return metres < 1
    ? `${Math.round(metres * 100)} cm`
    : `${metres.toFixed(2)} m`;
}

/**
 * Snaps a point to the end of an existing wall if it is within `reach` page
 * units, so walls meet at corners instead of almost meeting.
 */
export function snap(point: Point, walls: Wall[], reach = 0.01): Point {
  let best = point;
  let bestDistance = reach;
  for (const wall of walls) {
    for (const end of [wall.a, wall.b]) {
      const d = distance(point, end);
      if (d <= bestDistance) {
        best = end;
        bestDistance = d;
      }
    }
  }
  return best;
}

/**
 * Keeps a wall straight across or straight down when it is within a few
 * degrees of either, as most walls on a plan are.
 */
export function straighten(from: Point, to: Point, degrees = 4): Point {
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const off = (target: number) =>
    Math.abs(((angle - target + 540) % 360) - 180);
  if (off(0) <= degrees || off(180) <= degrees) return { x: to.x, y: from.y };
  if (off(90) <= degrees || off(-90) <= degrees) return { x: from.x, y: to.y };
  return to;
}

/** A wall as a box in metres: centre on the floor, length along its angle. */
export type WallBox = {
  x: number;
  z: number;
  length: number;
  /** Radians, turning from +x towards +z. */
  angle: number;
};

/**
 * The walls as boxes in metres, centred on the middle of the plan, with the
 * plan's "down" as +z, as the 3D view sees it from above.
 */
export function wallBoxes(walls: Wall[], scale: Scale): WallBox[] {
  if (walls.length === 0) return [];
  const xs = walls.flatMap((w) => [w.a.x, w.b.x]);
  const ys = walls.flatMap((w) => [w.a.y, w.b.y]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const m = scale.metresPerUnit;
  return walls.map(({ a, b }) => ({
    x: ((a.x + b.x) / 2 - cx) * m,
    z: ((a.y + b.y) / 2 - cy) * m,
    length: distance(a, b) * m,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  }));
}

/** The walls as lines in metres from the top-left of the page, for saving. */
export function wallsInMetres(walls: Wall[], scale: Scale) {
  const m = scale.metresPerUnit;
  return walls.map(({ a, b }) => ({
    ax: a.x * m,
    ay: a.y * m,
    bx: b.x * m,
    by: b.y * m,
  }));
}
