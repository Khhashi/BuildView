import type { Metadata } from "next";
import { LocalFileViewer } from "@/components/file-picker/LocalFileViewer";

export const metadata: Metadata = { title: "Open your IFC files" };

export default function ViewerPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
      <div>
        <h1 className="text-xl font-semibold">Open your own building model</h1>
        <p className="max-w-2xl text-sm leading-6 opacity-80">
          Choose one or more IFC files from your computer to view your building
          in 3D. You can open architecture, structure and HVAC together. Your
          files stay on your computer.
        </p>
        <p className="mt-2 max-w-2xl text-sm leading-6 opacity-70">
          Have a PDF or image of a floor plan? Add it to a team project and
          trace its walls to get a simple 3D model. Automatic conversion is not
          available yet.
        </p>
      </div>
      <LocalFileViewer />
    </div>
  );
}
