import { describe, expect, it } from "vitest";
import { imageFileName } from "./snapshot";

const day = new Date(2026, 11, 9);

describe("imageFileName", () => {
  it("names the file after the project and the day", () => {
    expect(imageFileName("Sample building", day)).toBe(
      "sample-building-2026-12-09.png",
    );
  });

  it("keeps only safe letters", () => {
    expect(imageFileName("  Blåbær & Co. / Tårn 2 ", day)).toBe(
      "blabaer-co-tarn-2-2026-12-09.png",
    );
  });

  it("falls back to buildview without a project", () => {
    expect(imageFileName(undefined, day)).toBe("buildview-2026-12-09.png");
    expect(imageFileName("!!!", day)).toBe("buildview-2026-12-09.png");
  });
});
