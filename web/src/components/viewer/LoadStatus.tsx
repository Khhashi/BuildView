import { describeProgress, overallPercent, type Status } from "./progress";

const boxClass =
  "absolute inset-x-4 top-4 z-10 rounded-md bg-white/95 px-3 py-2 text-sm shadow-sm sm:right-auto sm:w-80 dark:bg-slate-900/95";

/** Progress bar while models load, or an error with a way to try again. */
export function LoadStatus({
  status,
  onRetry,
}: {
  status: Status;
  onRetry: () => void;
}) {
  if (status.state === "ready") {
    return null;
  }

  if (status.state === "error") {
    return (
      <div
        role="alert"
        className={`${boxClass} border border-red-300 dark:border-red-800`}
      >
        <p className="font-medium">The model could not be loaded</p>
        <p className="mt-1 opacity-80">{status.message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-md bg-brand-900 px-3 py-1.5 font-medium text-white hover:bg-brand-900/90"
        >
          Try again
        </button>
      </div>
    );
  }

  const { progress } = status;
  const percent = progress ? overallPercent(progress) : 0;
  const label = progress ? describeProgress(progress) : "Starting the viewer";

  return (
    <div role="status" className={boxClass}>
      <p>
        {label}… <span className="tabular-nums opacity-70">{percent}%</span>
      </p>
      <div
        role="progressbar"
        aria-label="Loading model"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100 dark:bg-slate-700"
      >
        <div
          className="h-full rounded-full bg-brand-500 transition-[width] dark:bg-brand-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
