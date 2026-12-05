import Link from "next/link";
import { InteractiveCheck } from "@/components/interactive-check";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-zinc-50 px-6 py-16 font-sans dark:bg-zinc-950">
      <main className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Static export live on GitHub Pages
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          brandsquad.github.io
        </h1>

        <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
          Proof-of-concept Next.js App Router site built into static HTML, CSS,
          and JavaScript by GitHub Actions and published directly to GitHub
          Pages.
        </p>

        <div className="mt-6 space-y-3">
          <InteractiveCheck />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 text-sm dark:border-zinc-800">
          <Link
            href="/about"
            className="font-medium text-zinc-950 underline underline-offset-4 hover:text-zinc-600 dark:text-zinc-50 dark:hover:text-zinc-300"
          >
            Test client routing (/about) &rarr;
          </Link>
          <a
            href="https://github.com/brandsquad/brandsquad.github.io"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            brandsquad/brandsquad.github.io
          </a>
        </div>
      </main>
    </div>
  );
}
