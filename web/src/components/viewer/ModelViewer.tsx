"use client";

import dynamic from "next/dynamic";

/** Three.js needs the browser, so the viewer is never rendered on the server. */
const ModelViewer = dynamic(() => import("./IfcViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[24rem] flex-1 items-center justify-center rounded-lg border border-brand-100 text-sm dark:border-brand-900">
      Starting the 3D viewer…
    </div>
  ),
});

export default ModelViewer;
