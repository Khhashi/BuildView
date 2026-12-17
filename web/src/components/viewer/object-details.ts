import type { ItemAttribute, ItemData } from "@thatopen/fragments";

export type DetailRow = { label: string; value: string };

export type DetailGroup = { title: string; rows: DetailRow[] };

export type ObjectDetails = {
  /** Readable type, e.g. "Slab". */
  category: string;
  name: string | null;
  /** Main attributes such as the IFC class and GlobalId. */
  rows: DetailRow[];
  /** Property sets and quantity sets, in the order the file lists them. */
  groups: DetailGroup[];
};

/** IFC classes whose plain name would read badly, e.g. "Wallstandardcase". */
const categoryNames: Record<string, string> = {
  IFCWALLSTANDARDCASE: "Wall",
  IFCBUILDINGELEMENTPROXY: "Building element",
  IFCCURTAINWALL: "Curtain wall",
  IFCSTAIRFLIGHT: "Stair flight",
  IFCDUCTSEGMENT: "Duct",
  IFCDUCTFITTING: "Duct fitting",
  IFCPIPESEGMENT: "Pipe",
  IFCPIPEFITTING: "Pipe fitting",
  IFCAIRTERMINAL: "Air terminal",
  IFCFLOWSEGMENT: "Flow segment",
  IFCFLOWTERMINAL: "Flow terminal",
  IFCFLOWFITTING: "Flow fitting",
  IFCFURNISHINGELEMENT: "Furniture",
  IFCOPENINGELEMENT: "Opening",
};

/** "IFCSLAB" → "Slab". */
export function categoryLabel(ifcClass: string): string {
  const upper = ifcClass.toUpperCase();
  if (categoryNames[upper]) return categoryNames[upper];
  const name = upper.replace(/^IFC/, "").toLowerCase();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Turns the raw data from That Open Engine into rows for the details panel. */
export function describeItem(item: ItemData): ObjectDetails {
  const ifcClass = text(item._category) ?? "Unknown";
  const rows: DetailRow[] = [
    { label: "IFC class", value: ifcClassName(ifcClass) },
  ];
  for (const [label, key] of [
    ["Description", "Description"],
    ["Object type", "ObjectType"],
    ["Tag", "Tag"],
    ["GlobalId", "_guid"],
  ] as const) {
    const value = text(item[key]);
    if (value) rows.push({ label, value });
  }

  const groups: DetailGroup[] = [];
  for (const related of list(item.IsDefinedBy)) {
    const relatedClass = text(related._category) ?? "";
    if (relatedClass.endsWith("TYPE")) {
      const typeName = text(related.Name);
      if (typeName) rows.push({ label: "Type", value: typeName });
      continue;
    }
    const entries = [
      ...list(related.HasProperties),
      ...list(related.Quantities),
    ];
    const groupRows = entries.flatMap((entry) => {
      const label = text(entry.Name);
      const value = propertyValue(entry);
      return label && value !== null ? [{ label, value }] : [];
    });
    if (groupRows.length > 0) {
      groups.push({
        title: text(related.Name) ?? "Properties",
        rows: groupRows,
      });
    }
  }

  return {
    category: categoryLabel(ifcClass),
    name: text(item.Name),
    rows,
    groups,
  };
}

/** "IFCSLAB" → "IfcSlab", the spelling used in IFC documentation. */
function ifcClassName(ifcClass: string): string {
  return ifcClass.replace(/^IFC(.)(.*)$/i, (_, first: string, rest: string) => {
    return `Ifc${first.toUpperCase()}${rest.toLowerCase()}`;
  });
}

/** Single values sit under NominalValue (properties) or e.g. AreaValue (quantities). */
function propertyValue(entry: ItemData): string | null {
  const key = Object.keys(entry).find(
    (name) => name === "NominalValue" || /^[A-Z]\w*Value$/.test(name),
  );
  return key ? text(entry[key]) : null;
}

function text(field: ItemData[string] | undefined): string | null {
  if (!field || Array.isArray(field)) return null;
  const { value } = field as ItemAttribute;
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return formatNumber(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function formatNumber(value: number): string {
  return Number.isInteger(value)
    ? String(value)
    : String(Number(value.toFixed(3)));
}

function list(field: ItemData[string] | undefined): ItemData[] {
  return Array.isArray(field) ? field : [];
}
