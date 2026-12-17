/** Largest file we try to open in the browser. Bigger models need the server (#56). */
export const MAX_FILE_BYTES = 200 * 1024 * 1024;

export type FileCheck =
  { ok: true; files: File[] } | { ok: false; message: string };

/** Checks the files a user picked before we try to load them. */
export function validateFiles(files: File[]): FileCheck {
  if (files.length === 0) {
    return { ok: false, message: "Choose at least one IFC file." };
  }

  const wrongType = files.filter(
    (file) => !file.name.toLowerCase().endsWith(".ifc"),
  );
  if (wrongType.length > 0) {
    const names = wrongType.map((file) => file.name).join(", ");
    return {
      ok: false,
      message: `Only .ifc files can be opened. Not supported: ${names}.`,
    };
  }

  const tooBig = files.filter((file) => file.size > MAX_FILE_BYTES);
  if (tooBig.length > 0) {
    const names = tooBig.map((file) => file.name).join(", ");
    return {
      ok: false,
      message: `Files must be ${formatSize(MAX_FILE_BYTES)} or smaller. Too big: ${names}.`,
    };
  }

  const empty = files.filter((file) => file.size === 0);
  if (empty.length > 0) {
    return { ok: false, message: `This file is empty: ${empty[0]!.name}.` };
  }

  return { ok: true, files };
}

/** "200 MB", "1.5 MB", "340 kB". */
export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

/** Model name shown in the viewer: the file name without ".ifc". */
export function modelName(file: File): string {
  return file.name.replace(/\.ifc$/i, "");
}
