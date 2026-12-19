import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TeamModelViewer } from "@/components/team/TeamModelViewer";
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
    <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
      <div>
        <Link
          href={`/projects/${project.id}`}
          className="text-sm underline-offset-4 hover:underline"
        >
          ← {project.name}
        </Link>
        <h1 className="mt-1 text-xl font-semibold">3D model</h1>
        <p className="text-sm opacity-80">
          {project.models
            .filter((model) => !model.previousOf)
            .map((model) => model.name)
            .join(", ")}
        </p>
      </div>
      <ModelViewer
        models={project.models}
        clashesUrl={project.clashesUrl}
        changesUrl={project.changesUrl}
        name={project.name}
        project={
          signInProviders().length > 0
            ? { slug: project.id, name: project.name }
            : undefined
        }
      />
    </div>
  );
}
