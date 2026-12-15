import type { Metadata } from "next";
import { LocalFileViewer } from "@/components/file-picker/LocalFileViewer";

export const metadata: Metadata = { title: "Open IFC files" };

export default function ViewerPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
      <div>
        <h1 className="text-xl font-semibold">Open IFC files</h1>
        <p className="text-sm opacity-80">
          View IFC models from your computer. Choose several files to see them
          together, for example architecture and HVAC.
        </p>
      </div>
      <LocalFileViewer />
    </div>
  );
}
