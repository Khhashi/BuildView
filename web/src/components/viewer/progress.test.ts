import { describe, expect, it } from "vitest";
import {
  ModelLoadError,
  describeLoadError,
  describeProgress,
  overallPercent,
  type LoadProgress,
} from "./progress";

const base: LoadProgress = {
  model: "Architecture",
  index: 1,
  count: 1,
  stage: "downloading",
  fraction: 0,
};

describe("overallPercent", () => {
  it("counts the download as the first 30% of a file", () => {
    expect(overallPercent({ ...base, fraction: 1 })).toBe(30);
    expect(
      overallPercent({ ...base, stage: "converting", fraction: 0.5 }),
    ).toBe(65);
    expect(overallPercent({ ...base, stage: "converting", fraction: 1 })).toBe(
      100,
    );
  });

  it("splits the bar between several files", () => {
    const second = {
      ...base,
      index: 2,
      count: 4,
      stage: "converting" as const,
    };
    expect(overallPercent({ ...second, fraction: 1 })).toBe(50);
  });

  it("treats an unknown size as no progress yet", () => {
    expect(overallPercent({ ...base, fraction: null })).toBe(0);
  });

  it("never goes below 0 or above 100", () => {
    expect(overallPercent({ ...base, fraction: -1 })).toBe(0);
    expect(overallPercent({ ...base, stage: "converting", fraction: 2 })).toBe(
      100,
    );
  });
});

describe("describeProgress", () => {
  it("names the model and its position", () => {
    expect(
      describeProgress({ ...base, index: 2, count: 3, stage: "converting" }),
    ).toBe("Converting Architecture (2 of 3)");
  });

  it("leaves out the position for a single file", () => {
    expect(describeProgress(base)).toBe("Downloading Architecture");
  });
});

describe("describeLoadError", () => {
  it("keeps messages that are meant for users", () => {
    expect(describeLoadError(new ModelLoadError("Not found."))).toBe(
      "Not found.",
    );
  });

  it("explains when the renderer cannot create a WebGL context", () => {
    expect(
      describeLoadError(
        new Error("THREE.WebGLRenderer: Error creating WebGL context."),
      ),
    ).toMatch(/WebGL 2 enabled/);
  });

  it("explains network errors", () => {
    expect(describeLoadError(new TypeError("Failed to fetch"))).toMatch(
      /connection/,
    );
  });

  it("explains other errors without technical details", () => {
    expect(describeLoadError(new Error("wasm trap 0x12"))).toMatch(
      /valid IFC file/,
    );
  });
});
