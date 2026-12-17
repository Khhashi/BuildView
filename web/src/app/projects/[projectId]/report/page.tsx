import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FindingsReport } from "@/components/team/FindingsReport";
import { signInProviders } from "@/lib/auth";

export const metadata: Metadata = { title: "Findings report" };

async function Report({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <FindingsReport slug={projectId} />;
}

export default function ReportPage(
  props: PageProps<"/projects/[projectId]/report">,
) {
  if (signInProviders().length === 0) notFound();
  // The project comes from the address, which is only known when someone opens it.
  return (
    <Suspense fallback={<p className="p-6 opacity-70">Loading…</p>}>
      <Report params={props.params} />
    </Suspense>
  );
}
