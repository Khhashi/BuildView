import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DrawingView } from "@/components/drawings/DrawingView";
import { signInProviders } from "@/lib/auth";

export const metadata: Metadata = { title: "Drawing" };

async function Drawing({
  params,
}: {
  params: Promise<{ projectId: string; drawingId: string }>;
}) {
  const { projectId, drawingId } = await params;
  return <DrawingView slug={projectId} id={drawingId} />;
}

export default function DrawingPage(
  props: PageProps<"/projects/[projectId]/drawings/[drawingId]">,
) {
  if (signInProviders().length === 0) notFound();
  // Full height below the top bar, like the 3D view.
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-[26rem] flex-col">
      <Suspense fallback={<p className="p-6 opacity-70">Loading…</p>}>
        <Drawing params={props.params} />
      </Suspense>
    </div>
  );
}
