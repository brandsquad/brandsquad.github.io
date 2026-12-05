"use client";

import { useState } from "react";

export function InteractiveCheck() {
  const [clicks, setClicks] = useState(0);

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">
        Client hydration check:{" "}
        <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-50">
          {clicks} {clicks === 1 ? "click" : "clicks"}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setClicks((c) => c + 1)}
        className="cursor-pointer rounded-lg bg-zinc-950 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
      >
        Increment
      </button>
    </div>
  );
}
