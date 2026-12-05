import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About | brandsquad",
  description: "Static route check for brandsquad.github.io",
};

export default function AboutPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-zinc-50 px-6 py-16 font-sans dark:bg-zinc-950">
      <main className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Multi-route static export works
        </h1>
        <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
          This route was pre-rendered at build time into{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-sm dark:bg-zinc-800">
            out/about/index.html
          </code>{" "}
          and works both via Next.js client navigation and direct URL loads.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="text-sm font-medium text-zinc-950 underline underline-offset-4 hover:text-zinc-600 dark:text-zinc-50 dark:hover:text-zinc-300"
          >
            &larr; Back home
          </Link>
        </div>
      </main>
    </div>
  );
}
