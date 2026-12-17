/** Fixed camera directions the user can jump to. */
export type ViewName = "3d" | "top" | "front" | "side";

export type Projection = "Perspective" | "Orthographic";

/** Camera angles in radians, as camera-controls uses them. */
export type ViewAngles = {
  /** Turn around the vertical axis. 0 looks from the front. */
  azimuth: number;
  /** Angle from straight up. 0 looks down from above, π/2 is level. */
  polar: number;
};

export const views: Record<ViewName, { label: string; angles: ViewAngles }> = {
  "3d": { label: "3D", angles: { azimuth: Math.PI / 4, polar: Math.PI / 3 } },
  top: { label: "Top", angles: { azimuth: 0, polar: 0 } },
  front: { label: "Front", angles: { azimuth: 0, polar: Math.PI / 2 } },
  side: { label: "Side", angles: { azimuth: Math.PI / 2, polar: Math.PI / 2 } },
};

export const viewNames = Object.keys(views) as ViewName[];
