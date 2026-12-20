import { useState } from "react";
import type { Viewer } from "./engine";
import { download, imageFileName } from "./snapshot";
import { ToolbarIcon } from "./ToolbarIcon";
import { viewNames, views, type Projection } from "./views";

const buttonClass =
  "group relative grid h-9 w-9 place-items-center rounded text-brand-900 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-900 dark:focus-visible:outline-signal disabled:opacity-50 aria-pressed:bg-brand-900 aria-pressed:text-white dark:text-brand-100 dark:hover:bg-brand-900/60";

type Controls = Pick<
  Viewer,
  "fitAll" | "setView" | "setProjection" | "snapshot"
>;

/** Buttons to fit the model, jump to a fixed view, change the projection and
 * save the view as an image. */
export function ViewerToolbar({
  viewer,
  projectName,
}: {
  viewer: Controls;
  projectName?: string;
}) {
  const [projection, setProjection] = useState<Projection>("Perspective");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Escape hides the tips until focus or the pointer moves on (WCAG 1.4.13).
  const [tipsHidden, setTipsHidden] = useState(false);

  async function saveImage() {
    setSaving(true);
    setSaveFailed(false);
    try {
      const image = await viewer.snapshot();
      if (image) download(image, imageFileName(projectName, new Date()));
      else setSaveFailed(true);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  function changeProjection(next: Projection) {
    setProjection(next);
    void viewer.setProjection(next);
  }

  return (
    <>
      <div
        role="toolbar"
        aria-label="Camera"
        data-tips={tipsHidden ? "off" : "on"}
        onKeyDown={(event) => {
          if (event.key === "Escape") setTipsHidden(true);
        }}
        onFocus={() => setTipsHidden(false)}
        onPointerLeave={() => setTipsHidden(false)}
        className="group/toolbar absolute top-2 right-2 z-20 flex items-center gap-0.5 rounded-md bg-white/95 p-1 shadow-sm dark:bg-slate-900/95"
      >
        <button
          type="button"
          className={buttonClass}
          aria-label="Fit model"
          onClick={() => void viewer.fitAll(true)}
        >
          <ToolbarIcon name="fit" tip="Fit model" />
        </button>
        <span
          aria-hidden
          className="mx-1 h-6 w-px bg-brand-100 dark:bg-brand-900"
        />
        {viewNames.map((name) => (
          <button
            key={name}
            type="button"
            className={buttonClass}
            aria-label={`${views[name].label} view`}
            onClick={() => void viewer.setView(name)}
          >
            <ToolbarIcon name={name} tip={`${views[name].label} view`} />
          </button>
        ))}
        <span
          aria-hidden
          className="mx-1 h-6 w-px bg-brand-100 dark:bg-brand-900"
        />
        <button
          type="button"
          className={buttonClass}
          aria-label="Orthographic"
          aria-pressed={projection === "Orthographic"}
          onClick={() =>
            changeProjection(
              projection === "Perspective" ? "Orthographic" : "Perspective",
            )
          }
        >
          <ToolbarIcon
            name="orthographic"
            tip={
              projection === "Orthographic"
                ? "Orthographic (on)"
                : "Orthographic (off)"
            }
          />
        </button>
        <span
          aria-hidden
          className="mx-1 h-6 w-px bg-brand-100 dark:bg-brand-900"
        />
        <button
          type="button"
          className={buttonClass}
          aria-label="Save image"
          disabled={saving}
          onClick={() => void saveImage()}
        >
          <ToolbarIcon name="save" tip="Save image" />
        </button>
      </div>
      {saveFailed && (
        <p
          role="alert"
          className="absolute top-14 right-2 z-10 rounded-md bg-white/95 px-2 py-1 text-xs shadow-sm dark:bg-slate-900/95"
        >
          The image could not be saved. Try again.
        </p>
      )}
      <p className="absolute right-2 bottom-2 hidden rounded-md bg-white/90 px-2 py-1 text-xs opacity-80 lg:block dark:bg-slate-900/90">
        Drag to rotate · Right-drag to pan · Scroll to zoom
      </p>
    </>
  );
}
