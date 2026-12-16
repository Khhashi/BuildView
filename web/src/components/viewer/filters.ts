/** Sorts floor names the way people number them: "-1", "00", "01", "02", "10". */
export function sortFloorNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const levelA = leadingNumber(a);
    const levelB = leadingNumber(b);
    if (levelA !== null && levelB !== null && levelA !== levelB)
      return levelA - levelB;
    return a.localeCompare(b, undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });
}

function leadingNumber(name: string): number | null {
  const match = /^\s*(-?\d+)/.exec(name);
  return match ? Number(match[1]) : null;
}
