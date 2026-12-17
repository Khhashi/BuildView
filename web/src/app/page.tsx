import Link from "next/link";

const examples = [
  {
    href: "/projects/sample-building",
    title: "Review model clashes",
    description: "Explore architecture, structure and HVAC in one model view.",
  },
  {
    href: "/projects/sample-building-v2",
    title: "Compare model versions",
    description: "See which elements were added, removed or changed.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-12 px-5 py-10 sm:px-8 sm:py-16 lg:py-20">
      <section className="rounded-3xl bg-brand-50 px-6 py-10 sm:px-12 sm:py-16 dark:bg-brand-900/25">
        <p className="mb-4 text-sm font-semibold text-brand-900 dark:text-brand-100">
          BuildView
        </p>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Review building models in 3D
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg dark:text-slate-300">
          Open your IFC files, inspect building elements and review how
          architecture, structure and services fit together.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/viewer"
            className="rounded-lg bg-brand-900 px-5 py-3 text-center font-semibold text-white hover:bg-[#1c3b59]"
          >
            Open IFC files
          </Link>
          <Link
            href="/projects"
            className="rounded-lg border border-brand-300 px-5 py-3 text-center font-semibold text-brand-900 hover:bg-brand-100 dark:border-brand-500/70 dark:text-brand-100 dark:hover:bg-brand-900"
          >
            Browse projects
          </Link>
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          Open local files or try a sample project without signing in.
        </p>
      </section>

      <section aria-labelledby="examples-heading">
        <h2 id="examples-heading" className="text-xl font-semibold">
          Try a sample project
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {examples.map(({ href, title, description }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex h-full items-start justify-between gap-4 rounded-xl border border-brand-300/70 p-5 hover:bg-brand-50 dark:border-brand-500/40 dark:hover:bg-brand-900/25"
              >
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {description}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="text-brand-900 dark:text-brand-100"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        BuildView is in early development. Review any findings before using them
        in a project.
      </p>
    </div>
  );
}
