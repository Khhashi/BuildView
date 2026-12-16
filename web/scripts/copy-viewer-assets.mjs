// Copies the files the 3D viewer loads at runtime into public/vendor/,
// so they come from our own server instead of a CDN.
// Runs before `npm run dev` and `npm run build`.
import { copyFileSync, mkdirSync } from "node:fs";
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

console.log(`Copied ${files.length} viewer files to public/vendor/`);
