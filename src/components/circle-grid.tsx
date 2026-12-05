"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BoardEngine,
  type ActiveCrawl,
  type CellState,
  type ThemeSpec,
} from "@/lib/board-engine";
import {
  computeCircleGrid,
  DEFAULT_CIRCLE_GRID_CONFIG,
  type CircleGridConfig,
} from "@/lib/circle-grid";
import { THEME_BY_ID, THEMES } from "@/lib/themes";

interface CircleGridProps {
  config?: Partial<CircleGridConfig>;
}

interface BoardSnapshot {
  key: string;
  cells: CellState[];
  crawls: ActiveCrawl[];
}

const THEME_SPECS: ThemeSpec[] = THEMES.map((t) => ({
  id: t.id,
  cycleLength: t.cycleLength,
}));

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function renderTile(themeId: string, step: number) {
  const theme = THEME_BY_ID[themeId];
  if (!theme) return <div className="h-full w-full rounded-full bg-white" />;
  return theme.renderTile(mod(step, theme.cycleLength));
}

export function CircleGrid({ config }: CircleGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const beadElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [board, setBoard] = useState<BoardSnapshot | null>(null);

  const mergedConfig = useMemo<CircleGridConfig>(
    () => ({
      ...DEFAULT_CIRCLE_GRID_CONFIG,
      ...config,
    }),
    [config],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = (width: number, height: number) => {
      setViewport((prev) =>
        prev && prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };

    const rect = el.getBoundingClientRect();
    update(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      update(entry.contentRect.width, entry.contentRect.height);
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => {
    if (!viewport) return null;
    return computeCircleGrid(viewport.width, viewport.height, mergedConfig);
  }, [viewport, mergedConfig]);

  const rows = layout?.rows ?? 0;
  const cols = layout?.cols ?? 0;
  const diameter = layout?.diameter ?? 0;
  const pitch = layout?.pitch ?? 0;
  const gridKey = rows > 0 && cols > 0 ? `${rows}x${cols}` : "";

  const pitchRef = useRef(pitch);
  const diameterRef = useRef(diameter);

  useEffect(() => {
    pitchRef.current = pitch;
    diameterRef.current = diameter;
  }, [pitch, diameter]);

  // Drives the shared headless BoardEngine via rAF (tab-sleep safe, zero React churn during crawls).
  useEffect(() => {
    if (!gridKey || rows <= 0 || cols <= 0) return;

    const engine = new BoardEngine(rows, cols, THEME_SPECS, {
      minTickMs: mergedConfig.minTickMs,
      maxTickMs: mergedConfig.maxTickMs,
      chainStepMs: mergedConfig.chainStepMs,
    });

    let rafId = 0;
    let initialized = false;
    // Wait for the short initial fade-in before launching the first animation tick.
    let nextTickAt = performance.now() + 420 + engine.nextTickDelayMs();

    const frame = (now: number) => {
      let dirty = false;

      if (!initialized) {
        initialized = true;
        dirty = true;
      }

      if (engine.advanceTo(now)) {
        dirty = true;
      }

      if (now >= nextTickAt) {
        const action = engine.triggerTick(now);
        if (action !== "noop") dirty = true;
        // Re-anchor cleanly if tab was backgrounded so ticks don't burst on return.
        nextTickAt = now + engine.nextTickDelayMs();
      }

      if (dirty) {
        setBoard({
          key: gridKey,
          cells: engine.cells.slice(),
          crawls: engine.activeCrawls,
        });
      }

      // Direct DOM transforms for currently gliding edge-to-edge crawl beads.
      const crawls = engine.activeCrawls;
      if (crawls.length > 0) {
        const currPitch = pitchRef.current;
        const currDiameter = diameterRef.current;
        const glideScale =
          currDiameter > 0 ? Math.min(1, (0.695 * currPitch) / currDiameter) : 1;

        for (const crawl of crawls) {
          const rawT = Math.min(
            1,
            Math.max(0, (now - crawl.startTime) / crawl.duration),
          );
          const u = easeInOutCubic(rawT) * crawl.steps;
          const whole = Math.floor(u);
          const frac = u - whole;
          const envelope = smoothstep(
            Math.min(u * 2.4, (crawl.steps - u) * 2.4),
          );
          const scale = 1 - (1 - glideScale) * envelope;
          const maxCoordIdx = crawl.gridCoords.length - 1;

          for (const bead of crawl.beads) {
            const el = beadElsRef.current.get(bead.beadKey);
            if (!el) continue;

            const idxA = Math.max(
              0,
              Math.min(
                maxCoordIdx,
                crawl.steps + bead.startPos + crawl.dir * whole,
              ),
            );
            const idxB = Math.max(0, Math.min(maxCoordIdx, idxA + crawl.dir));
            const [ac, ar] = crawl.gridCoords[idxA];
            const [bc, br] = crawl.gridCoords[idxB];
            const x = (ac + (bc - ac) * frac) * currPitch;
            const y = (ar + (br - ar) * frac) * currPitch;

            el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [gridKey, rows, cols, mergedConfig]);

  const activeBoard = board && board.key === gridKey ? board : null;

  const hiddenByCrawl = useMemo(() => {
    const set = new Set<number>();
    if (!activeBoard) return set;
    for (const crawl of activeBoard.crawls) {
      for (const id of crawl.cellIds) set.add(id);
    }
    return set;
  }, [activeBoard]);

  const stageW = layout && cols > 0 ? cols * layout.pitch - layout.gap : 0;
  const stageH = layout && rows > 0 ? rows * layout.pitch - layout.gap : 0;

  return (
    <div
      ref={containerRef}
      className="relative h-dvh w-dvw overflow-hidden bg-black select-none"
    >
      {layout && layout.diameter > 0 && activeBoard && (
        <div
          key={activeBoard.key}
          className="board-fade-in absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: `${stageW}px`, height: `${stageH}px` }}
        >
          {activeBoard.cells.map((cell, cellId) => {
            const r = Math.floor(cellId / cols);
            const c = cellId % cols;
            const hidden = hiddenByCrawl.has(cellId);

            return (
              <div
                key={cellId}
                className="absolute top-0 left-0"
                style={{
                  width: `${layout.diameter}px`,
                  height: `${layout.diameter}px`,
                  transform: `translate3d(${c * layout.pitch}px, ${r * layout.pitch}px, 0)`,
                  opacity: hidden ? 0 : 1,
                }}
              >
                <div
                  key={cell.generation}
                  className={`h-full w-full ${cell.generation > 0 ? "circle-pop" : ""}`}
                >
                  {renderTile(cell.themeId, cell.step)}
                </div>
              </div>
            );
          })}

          {activeBoard.crawls.map((crawl) =>
            crawl.beads.map((bead) => (
              <div
                key={bead.beadKey}
                ref={(el) => {
                  if (el) beadElsRef.current.set(bead.beadKey, el);
                  else beadElsRef.current.delete(bead.beadKey);
                }}
                className="absolute top-0 left-0 will-change-transform"
                style={{
                  width: `${layout.diameter}px`,
                  height: `${layout.diameter}px`,
                  transform: `translate3d(${bead.initCol * layout.pitch}px, ${bead.initRow * layout.pitch}px, 0)`,
                }}
              >
                {renderTile(bead.themeId, bead.step)}
              </div>
            )),
          )}
        </div>
      )}
    </div>
  );
}
