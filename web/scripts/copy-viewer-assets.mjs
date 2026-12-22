// Copies the files the 3D viewer and the PDF drawing viewer load at runtime
// into public/vendor/, so they come from our own server instead of a CDN.
// Runs before `npm run dev` and `npm run build`.
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const files = [
  [
    "node_modules/@thatopen/fragments/dist/Worker/worker.mjs",
    "public/vendor/thatopen/worker.mjs",
  ],
  ["node_modules/web-ifc/web-ifc.wasm", "public/vendor/web-ifc/web-ifc.wasm"],
  [
    "node_modules/web-ifc/web-ifc-mt.wasm",
    "public/vendor/web-ifc/web-ifc-mt.wasm",
  ],
];

for (const [from, to] of files) {
  mkdirSync(dirname(join(root, to)), { recursive: true });
  copyFileSync(join(root, from), join(root, to));
}

// pdf.js needs these for some PDFs: image decoders (JPEG 2000, JBIG2) as
// WebAssembly with JavaScript fallbacks, colour profiles, character maps for
// Asian text, and the standard fonts a PDF may leave out.
const folders = ["wasm", "iccs", "cmaps", "standard_fonts"];
for (const folder of folders) {
  cpSync(
    join(root, "node_modules/pdfjs-dist", folder),
    join(root, "public/vendor/pdfjs", folder),
    { recursive: true },
  );
}

console.log(
  `Copied ${files.length} viewer files and ${folders.length} pdf.js folders to public/vendor/`,
);
