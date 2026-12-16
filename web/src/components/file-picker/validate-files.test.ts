import { describe, expect, it } from "vitest";
import {
  MAX_FILE_BYTES,
  formatSize,
  modelName,
  validateFiles,
} from "./validate-files";

function fakeFile(name: string, size: number): File {
  const file = new File(["x"], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("validateFiles", () => {
  it("accepts IFC files, also with upper-case extensions", () => {
    const files = [fakeFile("a.ifc", 10), fakeFile("B.IFC", 10)];
    expect(validateFiles(files)).toEqual({ ok: true, files });
  });

  it("asks for a file when none is chosen", () => {
    expect(validateFiles([])).toMatchObject({ ok: false });
  });

  it("names files that are not IFC", () => {
    const result = validateFiles([
      fakeFile("a.ifc", 10),
      fakeFile("plan.dwg", 10),
    ]);
    expect(result).toEqual({
      ok: false,
      message: "Only .ifc files can be opened. Not supported: plan.dwg.",
    });
  });

  it("refuses files that are too big or empty", () => {
    expect(
      validateFiles([fakeFile("big.ifc", MAX_FILE_BYTES + 1)]),
    ).toMatchObject({
      ok: false,
      message: expect.stringContaining("Too big: big.ifc"),
    });
    expect(validateFiles([fakeFile("empty.ifc", 0)])).toMatchObject({
      ok: false,
      message: "This file is empty: empty.ifc.",
    });
  });
});

describe("formatSize", () => {
  it("uses MB from 1 MB and kB below", () => {
    expect(formatSize(200 * 1024 * 1024)).toBe("200 MB");
    expect(formatSize(1.5 * 1024 * 1024)).toBe("1.5 MB");
    expect(formatSize(142_325)).toBe("139 kB");
    expect(formatSize(10)).toBe("1 kB");
  });
});

describe("modelName", () => {
  it("removes the .ifc extension", () => {
    expect(modelName(fakeFile("Building-Hvac.IFC", 1))).toBe("Building-Hvac");
  });
});
