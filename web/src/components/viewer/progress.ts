/** What the viewer is doing with one file. */
export type LoadStage = "downloading" | "converting";

export type LoadProgress = {
  /** Name of the model being loaded, e.g. "Architecture". */
  model: string;
  /** Position of this model, from 1. */
  index: number;
  count: number;
  stage: LoadStage;
  /** 0 to 1 for the current stage. `null` if the size is unknown. */
  fraction: number | null;
};

/** What the viewer shows on top of the model. */
export type Status =
  | { state: "loading"; progress: LoadProgress | null }
  | { state: "ready" }
  | { state: "error"; message: string };

/** Share of the work for one file that is the download. The rest is converting. */
const DOWNLOAD_SHARE = 0.3;

/** Total progress for all files, from 0 to 100. */
export function overallPercent(progress: LoadProgress): number {
  const stageFraction = clamp(progress.fraction ?? 0);
  const fileFraction =
    progress.stage === "downloading"
      ? stageFraction * DOWNLOAD_SHARE
      : DOWNLOAD_SHARE + stageFraction * (1 - DOWNLOAD_SHARE);
  const done = (progress.index - 1 + fileFraction) / progress.count;
  return Math.round(clamp(done) * 100);
}

/** Short text for the status line, e.g. "Converting Structure (2 of 3)". */
export function describeProgress(progress: LoadProgress): string {
  const verb = progress.stage === "downloading" ? "Downloading" : "Converting";
  const position =
    progress.count > 1 ? ` (${progress.index} of ${progress.count})` : "";
  return `${verb} ${progress.model}${position}`;
}

/** An error that already has a message we can show to the user. */
export class ModelLoadError extends Error {}

/** Turns any thrown value into a message a user can act on. */
export function describeLoadError(error: unknown): string {
  if (error instanceof ModelLoadError) {
    return error.message;
  }
  if (error instanceof Error && /WebGL context/i.test(error.message)) {
    return "The 3D viewer could not start WebGL. Try a browser or device with WebGL 2 enabled.";
  }
  if (error instanceof TypeError) {
    return "The model could not be downloaded. Check your connection and try again.";
  }
  return "The model could not be shown. The file may be damaged or not a valid IFC file.";
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
