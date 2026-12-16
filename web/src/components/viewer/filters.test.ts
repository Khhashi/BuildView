import { describe, expect, it } from "vitest";
import { sortFloorNames } from "./filters";

describe("sortFloorNames", () => {
  it("puts basements first and sorts numbers as numbers", () => {
    expect(
      sortFloorNames([
        "10 Roof",
        "01 First",
        "-1 Basement",
        "02 Second",
        "00 Ground",
      ]),
    ).toEqual(["-1 Basement", "00 Ground", "01 First", "02 Second", "10 Roof"]);
  });

  it("sorts names without a leading number by the numbers in them", () => {
    expect(sortFloorNames(["Level 2", "Level 10", "Level 1"])).toEqual([
      "Level 1",
      "Level 2",
      "Level 10",
    ]);
  });

  it("does not change the list it is given", () => {
    const names = ["B", "A"];
    sortFloorNames(names);
    expect(names).toEqual(["B", "A"]);
  });
});
