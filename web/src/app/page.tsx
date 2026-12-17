import Image from "next/image";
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
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-14 px-5 py-8 sm:px-8 sm:py-12 lg:py-16">
      <section className="grid items-center gap-8 overflow-hidden rounded-3xl border border-brand-300/60 bg-brand-50 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-10 dark:border-brand-500/30 dark:bg-brand-900/25">
        <div>
          <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl xl:text-6xl">
            Review building models in 3D
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-slate-600 sm:text-lg dark:text-slate-300">
            Open IFC files, inspect building elements and review how
            architecture, structure and services fit together.
          </p>
          <div className="mt-7 flex flex-col flex-wrap gap-3 sm:flex-row">
            <Link
              href="/viewer"
              className="rounded-lg bg-brand-900 px-5 py-3 text-center font-semibold text-white transition-colors hover:bg-[#1c3b59]"
            >
              Open IFC files
            </Link>
            <Link
              href="/projects"
              className="rounded-lg border border-brand-300 px-5 py-3 text-center font-semibold text-brand-900 transition-colors hover:bg-brand-100 dark:border-brand-500/70 dark:text-brand-100 dark:hover:bg-brand-900"
            >
              Browse projects
            </Link>
          </div>
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            You can open local files and samples without signing in.
          </p>
        </div>
        <Image
          src="/viewer-preview.webp"
          alt="A building model open in the BuildView viewer"
          width={1200}
          height={800}
          sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
          className="h-auto w-full rounded-xl border border-brand-300/60 shadow-lg dark:border-brand-500/40"
          preload
        />
      </section>

      <section aria-labelledby="examples-heading">
        <h2
          id="examples-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          Try a sample project
        </h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {examples.map(({ href, title, description }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex h-full items-start justify-between gap-4 rounded-xl border border-brand-300/70 p-5 transition-colors hover:bg-brand-50 dark:border-brand-500/40 dark:hover:bg-brand-900/25"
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
