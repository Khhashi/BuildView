import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectOverview } from "@/components/projects/ProjectOverview";
import { TeamProjectPage } from "@/components/team/TeamProjectPage";
import { signInProviders } from "@/lib/auth";
import { getProject, listProjects } from "@/lib/projects";

export function generateStaticParams() {
  return listProjects().map((project) => ({ projectId: project.id }));
}

export async function generateMetadata(
  props: PageProps<"/projects/[projectId]">,
): Promise<Metadata> {
  const { projectId } = await props.params;
  return { title: getProject(projectId)?.name ?? "Project" };
}

export default async function ProjectPage(
  props: PageProps<"/projects/[projectId]">,
) {
  const { projectId } = await props.params;
  const project = getProject(projectId);

  if (!project) {
    // Projects made in BuildView live in the API and are loaded in the browser.
    if (signInProviders().length > 0)
      return <TeamProjectPage slug={projectId} />;
    notFound();
  }

  return (
    <ProjectOverview
      project={project}
      showTeam={signInProviders().length > 0}
    />
  );
}
