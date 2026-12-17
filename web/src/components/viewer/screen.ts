/** True on screens at least 640 px wide (Tailwind's `sm`). Lists that would
 * cover the model on phones start folded when this is false. */
export function isWide(): boolean {
  return (
    typeof window.matchMedia !== "function" ||
    window.matchMedia("(min-width: 640px)").matches
  );
}
