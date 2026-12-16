import Link from "next/link";

export default function ProjectNotFound() {
  return (
    <div className="flex flex-col items-start gap-3 p-6">
      <h1 className="text-2xl font-semibold">Project not found</h1>
      <p className="opacity-80">
        This project does not exist, or you do not have access to it.
      </p>
      <Link href="/projects" className="underline underline-offset-4">
        Back to all projects
      </Link>
    </div>
  );
}
