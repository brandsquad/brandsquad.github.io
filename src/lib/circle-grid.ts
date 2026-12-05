export interface CircleGridConfig {
  /** Target number of circles visible in the viewport area (area / pitch²). */
  targetCount: number;
  /** Uniform spacing between adjacent circles as a fraction of circle diameter. */
  gapRatio: number;
  /** Minimum delay (ms) between random canvas ticks. */
  minTickMs: number;
  /** Maximum delay (ms) between random canvas ticks. */
  maxTickMs: number;
  /** Delay (ms) between consecutive circles in a chunk during chain-order re-theming. */
  chainStepMs: number;
}

export interface CircleGridLayout {
  cols: number;
  rows: number;
  diameter: number;
  gap: number;
  pitch: number;
}

export const DEFAULT_CIRCLE_GRID_CONFIG: CircleGridConfig = {
  targetCount: 120,
  gapRatio: 0.2,
  minTickMs: 420,
  maxTickMs: 920,
  chainStepMs: 80,
};

/**
 * Models an infinite uniform grid of circles viewed through a centered viewport:
 * - Uniform pitch (diameter + gap) in both X and Y so padding is identical everywhere
 *   and every circle stays perfectly round.
 * - Pitch scales with sqrt(viewportArea / targetCount), keeping visible circle count
 *   constant regardless of viewport size or aspect ratio.
 * - Adds 1 full guaranteed off-screen perimeter ring on all 4 sides so chunks starting
 *   and ending on the outer ring are completely beyond the screen boundaries.
 */
export function computeCircleGrid(
  width: number,
  height: number,
  config: CircleGridConfig = DEFAULT_CIRCLE_GRID_CONFIG,
): CircleGridLayout {
  if (width <= 0 || height <= 0) {
    return { cols: 0, rows: 0, diameter: 0, gap: 0, pitch: 0 };
  }

  const { targetCount, gapRatio } = config;
  const pitch = Math.sqrt((width * height) / Math.max(1, targetCount));
  const diameter = pitch / (1 + gapRatio);
  const gap = pitch - diameter;

  // +1 guarantees the outermost ring (r=0, r=rows-1, c=0, c=cols-1) lies completely
  // outside [0, width] x [0, height] so edge-to-edge chains enter/exit cleanly off-screen.
  const halfCols = Math.ceil((width + diameter) / (2 * pitch)) + 1;
  const halfRows = Math.ceil((height + diameter) / (2 * pitch)) + 1;

  return {
    cols: halfCols * 2 + 1,
    rows: halfRows * 2 + 1,
    diameter,
    gap,
    pitch,
  };
}
