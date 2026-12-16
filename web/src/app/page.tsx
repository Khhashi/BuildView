import Image from "next/image";

const plannedFeatures = [
  "View and inspect IFC building models in 3D",
  "Find possible clashes between building systems",
  "Compare model versions and track issues",
  "Use AI to explain findings and draft reports",
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex items-center gap-4">
        <Image
          src="/buildview-logo.svg"
          alt=""
          width={56}
          height={56}
          priority
        />
        <h1 className="text-4xl font-semibold tracking-tight text-brand-900 dark:text-brand-100">
          BuildView
        </h1>
      </div>

      <p className="text-lg leading-8">
        A tool for construction teams to view 3D building models, find design
        clashes and review changes before construction.
      </p>

      <p
        role="status"
        className="rounded-lg border border-brand-300 bg-brand-50 px-4 py-3 text-sm text-brand-900 dark:border-brand-500 dark:bg-brand-900/30 dark:text-brand-100"
      >
        BuildView is in early development. The features below are planned.
      </p>

      <ul className="list-disc space-y-2 pl-5">
        {plannedFeatures.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
    </main>
  );
}
