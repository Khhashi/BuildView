"use client";

import { useId, useState, type DragEvent } from "react";
import type { ModelSource } from "@/components/viewer/engine";
import ModelViewer from "@/components/viewer/ModelViewer";
import {
  MAX_FILE_BYTES,
  formatSize,
  modelName,
  validateFiles,
} from "./validate-files";

type Opened = { models: ModelSource[]; summary: string };

/** Lets a user open IFC files from their own computer. Nothing is uploaded. */
export function LocalFileViewer() {
  const inputId = useId();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function open(fileList: FileList | null) {
    const check = validateFiles(Array.from(fileList ?? []));
    if (!check.ok) {
      setError(check.message);
      return;
    }
    setError(null);
    // Free the memory behind the links to the files that were open before.
    // (Not done in an effect cleanup: React runs those twice in development.)
    opened?.models.forEach((model) => URL.revokeObjectURL(model.url));
    setOpened({
      models: check.files.map((file) => ({
        name: modelName(file),
        url: URL.createObjectURL(file),
      })),
      summary: check.files
        .map((file) => `${file.name} (${formatSize(file.size)})`)
        .join(", "),
    });
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    open(event.dataTransfer.files);
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col gap-2 rounded-lg border-2 border-dashed p-4 sm:flex-row sm:items-center ${
          dragging
            ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30"
            : "border-brand-300"
        }`}
      >
        <label
          htmlFor={inputId}
          className="inline-block cursor-pointer rounded-md bg-brand-900 px-3 py-2 text-sm font-medium text-white hover:bg-brand-900/90 has-[:focus-visible]:outline-2"
        >
          {opened ? "Open other files" : "Choose IFC files"}
          <input
            id={inputId}
            type="file"
            accept=".ifc"
            multiple
            className="sr-only"
            onChange={(event) => {
              open(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <p className="text-sm opacity-80">
          {opened
            ? opened.summary
            : `or drop them here. Up to ${formatSize(MAX_FILE_BYTES)} each. Files stay on your computer.`}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      {opened && <ModelViewer models={opened.models} />}
    </div>
  );
}
