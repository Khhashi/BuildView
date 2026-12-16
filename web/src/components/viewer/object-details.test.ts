import type { ItemData } from "@thatopen/fragments";
import { describe, expect, it } from "vitest";
import { categoryLabel, describeItem } from "./object-details";

/** Shortened from the roof slab in the buildingSMART sample house. */
const roofSlab: ItemData = {
  _category: { value: "IFCSLAB" },
  _localId: { value: 261 },
  _guid: { value: "0ZTBBPo6f6bxqV2K7Oelrq" },
  Name: { value: "house - roof - slab left", type: "IFCLABEL" },
  Description: { value: "A roof slab", type: "IFCTEXT" },
  ObjectType: { value: "roof", type: "IFCLABEL" },
  IsDefinedBy: [
    {
      _category: { value: "IFCSLABTYPE" },
      Name: { value: "Roof slab type", type: "IFCLABEL" },
    },
    {
      _category: { value: "IFCELEMENTQUANTITY" },
      Name: { value: "Qto_SlabBaseQuantities", type: "IFCLABEL" },
      Quantities: [
        {
          _category: { value: "IFCQUANTITYVOLUME" },
          Name: { value: "NetVolume" },
          VolumeValue: { value: 6.7203428 },
        },
        {
          _category: { value: "IFCQUANTITYLENGTH" },
          Name: { value: "Depth" },
          LengthValue: { value: 300 },
        },
      ],
    },
    {
      _category: { value: "IFCPROPERTYSET" },
      Name: { value: "Pset_SlabCommon", type: "IFCLABEL" },
      HasProperties: [
        {
          Name: { value: "IsExternal" },
          NominalValue: { value: true, type: "IFCBOOLEAN" },
        },
        { Name: { value: "Empty" }, NominalValue: { value: "" } },
      ],
    },
  ],
};

describe("describeItem", () => {
  const details = describeItem(roofSlab);

  it("reads the name, category and main attributes", () => {
    expect(details.category).toBe("Slab");
    expect(details.name).toBe("house - roof - slab left");
    expect(details.rows).toEqual([
      { label: "IFC class", value: "IfcSlab" },
      { label: "Description", value: "A roof slab" },
      { label: "Object type", value: "roof" },
      { label: "GlobalId", value: "0ZTBBPo6f6bxqV2K7Oelrq" },
      { label: "Type", value: "Roof slab type" },
    ]);
  });

  it("lists quantity and property sets, and skips empty values", () => {
    expect(details.groups).toEqual([
      {
        title: "Qto_SlabBaseQuantities",
        rows: [
          { label: "NetVolume", value: "6.72" },
          { label: "Depth", value: "300" },
        ],
      },
      {
        title: "Pset_SlabCommon",
        rows: [{ label: "IsExternal", value: "Yes" }],
      },
    ]);
  });

  it("copes with an item that has no data", () => {
    expect(describeItem({})).toEqual({
      category: "Unknown",
      name: null,
      rows: [{ label: "IFC class", value: "Unknown" }],
      groups: [],
    });
  });
});

describe("categoryLabel", () => {
  it("makes IFC classes readable", () => {
    expect(categoryLabel("IFCDOOR")).toBe("Door");
    expect(categoryLabel("IFCWALLSTANDARDCASE")).toBe("Wall");
    expect(categoryLabel("IFCDUCTSEGMENT")).toBe("Duct");
  });
});
