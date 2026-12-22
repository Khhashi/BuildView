/** Zoom levels for drawings: 1 fits the page to the width of the view. */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 8;

export function clampZoom(zoom: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** One step in or out, by a factor of 1.25, kept to round-ish numbers. */
export function stepZoom(zoom: number, direction: 1 | -1) {
  const next = direction > 0 ? zoom * 1.25 : zoom / 1.25;
  return clampZoom(Math.round(next * 100) / 100);
}

/**
 * The scroll position that keeps the point under (x, y) in the view still
 * while the content grows or shrinks from `from` to `to`.
 */
export function anchoredScroll(
  scroll: { left: number; top: number },
  point: { x: number; y: number },
  from: number,
  to: number,
) {
  const ratio = to / from;
  return {
    left: (scroll.left + point.x) * ratio - point.x,
    top: (scroll.top + point.y) * ratio - point.y,
  };
}
