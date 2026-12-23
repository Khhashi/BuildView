import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeamModelViewer } from "@/components/team/TeamModelViewer";
import { ModelFrame } from "@/components/viewer/ModelFrame";
import ModelViewer from "@/components/viewer/ModelViewer";
import { signInProviders } from "@/lib/auth";
import { getProject, listProjects } from "@/lib/projects";

export function generateStaticParams() {
  return listProjects()
    .filter((project) => project.models.length > 0)
    .map((project) => ({ projectId: project.id }));
}

export async function generateMetadata(
  props: PageProps<"/projects/[projectId]/model">,
): Promise<Metadata> {
  const { projectId } = await props.params;
  const project = getProject(projectId);
  return {
    title: project ? `3D model – ${project.name}` : "3D model",
  };
}

export default async function ModelPage(
  props: PageProps<"/projects/[projectId]/model">,
) {
  const { projectId } = await props.params;
  const project = getProject(projectId);

  if (!project && signInProviders().length > 0) {
    return <TeamModelViewer slug={projectId} />;
  }
  if (!project || project.models.length === 0) {
    notFound();
  }

  return (
    <ModelFrame
      backHref={`/projects/${project.id}`}
      backLabel={project.name}
      models={project.models
        .filter((model) => !model.previousOf)
        .map((model) => model.name)}
    >
      <ModelViewer
        models={project.models}
        clashesUrl={project.clashesUrl}
        changesUrl={project.changesUrl}
        name={project.name}
        keepAs={project.id}
        project={
          signInProviders().length > 0
            ? { slug: project.id, name: project.name }
            : undefined
        }
      />
    </ModelFrame>
  );
}
