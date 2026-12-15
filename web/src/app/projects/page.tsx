import type { Metadata } from "next";
import { ProjectList } from "@/components/projects/ProjectList";
import { listProjects } from "@/lib/projects";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">Projects</h1>
      <ProjectList projects={listProjects()} />
    </div>
  );
}
