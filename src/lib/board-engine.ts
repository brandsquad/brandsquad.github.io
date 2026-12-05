/**
 * Headless "stroke painting" engine for the themed circle grid.
 *
 * Why strokes instead of a fixed partition: a permanent partition into chunks
 * shows its own skeleton (same-theme blobs, the same stream layout every load).
 * Here the board has no structure at all. Every animation paints a fresh random
 * stroke (a 1-wide meandering path) with one theme, rippling cell by cell along
 * the path. Strokes overlap and cut each other, so what you see is a mosaic of
 * short fragments of older strokes: random-looking, with no layout to read.
 *
 * Crawls need a long chain that spans the screen, so a few strokes are "streams":
 * edge-to-edge paths with random entry/exit and a random meander. A stream is
 * protected for a few crawls, then becomes ordinary paint that later strokes cut
 * up, and a new stream is drawn somewhere else.
 */

export interface ThemeSpec {
  id: string;
  cycleLength: number;
}

export interface CellState {
  themeId: string;
  step: number;
  generation: number;
}

export interface CrawlBeadSpec {
  beadKey: string;
  startPos: number;
  themeId: string;
  step: number;
  initCol: number;
  initRow: number;
}

export interface ActiveCrawl {
  crawlId: number;
  cellIds: number[];
  gridCoords: Array<[number, number]>;
  dir: 1 | -1;
  steps: number;
  themeId: string;
  nextPhase: number;
  startTime: number;
  duration: number;
  endTime: number;
  beads: CrawlBeadSpec[];
}

export interface BoardEngineConfig {
  minTickMs: number;
  maxTickMs: number;
  chainStepMs: number;
  maxConcurrentCrawls: number;
  /** Share of ticks that crawl a stream, when one is idle. */
  crawlRatio: number;
  /** Streams kept on the board (edge-to-edge strokes that can crawl). */
  targetStreams: number;
  /** Crawls a new stream is protected for before other strokes may cut it: [min, max]. */
  streamLifeCrawls: [number, number];
  /** Relative weights of stroke lengths, starting at length `strokeMinLength`. */
  strokeLengthWeights: number[];
  strokeMinLength: number;
  /** Shortest acceptable stroke (when a walk gets boxed in). */
  strokeFloor: number;
  /** Average number of paint layers laid down at start (more = finer mosaic). */
  initialCoverage: number;
}

export const DEFAULT_ENGINE_CONFIG: BoardEngineConfig = {
  minTickMs: 420,
  maxTickMs: 920,
  chainStepMs: 80,
  maxConcurrentCrawls: 2,
  crawlRatio: 0.3,
  targetStreams: 2,
  streamLifeCrawls: [2, 4],
  // lengths 3..9, mode at 4–5
  strokeLengthWeights: [1, 3, 3, 2, 1.4, 0.9, 0.5],
  strokeMinLength: 3,
  strokeFloor: 3,
  initialCoverage: 2.2,
};

export type TickActionKind = "stroke" | "stream" | "crawl" | "noop";

export interface BoardStats {
  totalCells: number;
  streams: number;
  /** Share of orthogonal neighbor pairs showing the same theme (lower = less blobby). */
  sameThemePairShare: number;
  /** Mean size of same-theme connected regions. */
  avgRegionSize: number;
  maxRegionSize: number;
  dominantThemeShare: number;
}

interface PendingCellUpdate {
  atMs: number;
  cellId: number;
  themeId: string;
  step: number;
}

interface LockWindow {
  cellIds: number[];
  endMs: number;
}

interface Stream {
  strokeId: number;
  cells: number[];
  themeId: string;
  phase: number;
  /** Crawls left before the stream stops being protected. */
  protectedCrawls: number;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function randInt(lo: number, hi: number): number {
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function pickWeighted<T>(items: T[], weights: number[]): T | undefined {
  let total = 0;
  for (const w of weights) total += w;
  if (items.length === 0 || total <= 0) return undefined;
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function buildExtendedGridCoords(
  cells: number[],
  steps: number,
  cols: number,
): Array<[number, number]> {
  const L = cells.length;
  const pt = (cellId: number): [number, number] => [
    cellId % cols,
    Math.floor(cellId / cols),
  ];

  const p0 = pt(cells[0]);
  const p1 = pt(cells[1]);
  const pLast = pt(cells[L - 1]);
  const pPrev = pt(cells[L - 2]);

  const coords: Array<[number, number]> = [];
  for (let k = steps; k >= 1; k--) {
    coords.push([p0[0] + k * (p0[0] - p1[0]), p0[1] + k * (p0[1] - p1[1])]);
  }
  for (let i = 0; i < L; i++) coords.push(pt(cells[i]));
  for (let k = 1; k <= steps; k++) {
    coords.push([
      pLast[0] + k * (pLast[0] - pPrev[0]),
      pLast[1] + k * (pLast[1] - pPrev[1]),
    ]);
  }
  return coords;
}

export class BoardEngine {
  readonly rows: number;
  readonly cols: number;
  readonly config: BoardEngineConfig;
  private readonly themeIds: string[];
  private readonly cycleByTheme: Map<string, number>;

  /** What is on screen (lags the logical state during ripples). */
  cells: CellState[];
  activeCrawls: ActiveCrawl[] = [];

  /** Logical state: the theme each cell will show once pending ripples land. */
  private logicTheme: string[];
  /** Which stroke last painted each cell. */
  private owner: Int32Array;
  private themeCellCount = new Map<string, number>();
  private streams: Stream[] = [];

  private pendingUpdates: PendingCellUpdate[] = [];
  private lockWindows: LockWindow[] = [];
  private lockCount: Uint16Array;
  private nextStrokeId = 1;
  private nextCrawlId = 1;

  constructor(
    rows: number,
    cols: number,
    themes: ThemeSpec[],
    config: Partial<BoardEngineConfig> = {},
  ) {
    this.rows = rows;
    this.cols = cols;
    this.config = { ...DEFAULT_ENGINE_CONFIG, ...config };
    this.themeIds = themes.map((t) => t.id);
    this.cycleByTheme = new Map(themes.map((t) => [t.id, t.cycleLength]));

    const total = rows * cols;
    this.logicTheme = new Array(total).fill("");
    this.owner = new Int32Array(total).fill(0);
    this.lockCount = new Uint16Array(total);
    this.cells = new Array(total);
    for (let i = 0; i < total; i++) {
      this.cells[i] = { themeId: "", step: 0, generation: 0 };
    }

    this.seedBoard();
  }

  // ---------------------------------------------------------------- geometry

  private neighbors(id: number): number[] {
    const r = Math.floor(id / this.cols);
    const c = id % this.cols;
    const out: number[] = [];
    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols) {
        out.push(nr * this.cols + nc);
      }
    }
    return out;
  }

  private isRing(id: number): boolean {
    const r = Math.floor(id / this.cols);
    const c = id % this.cols;
    return r === 0 || c === 0 || r === this.rows - 1 || c === this.cols - 1;
  }

  /** Keeps paths 1 cell wide: `cand` may touch the path only at `head`. */
  private ribbonOk(cand: number, head: number, inPath: Set<number>): boolean {
    for (const n of this.neighbors(cand)) {
      if (n !== head && inPath.has(n)) return false;
    }
    return true;
  }

  private dirOf(a: number, b: number): number {
    const d = b - a;
    if (d === -this.cols) return 0;
    if (d === 1) return 1;
    if (d === this.cols) return 2;
    return 3;
  }

  // ---------------------------------------------------------------- state

  private normStep(themeId: string, step: number): number {
    return mod(step, this.cycleByTheme.get(themeId) ?? 1);
  }

  private isLocked(id: number): boolean {
    return this.lockCount[id] > 0;
  }

  private protectedOwners(): Set<number> {
    const set = new Set<number>();
    for (const s of this.streams) {
      if (s.protectedCrawls > 0) set.add(s.strokeId);
    }
    return set;
  }

  /** Writes a stroke into the logical state; breaks any stream it cuts. */
  private paintLogical(path: number[], themeId: string): number {
    const strokeId = this.nextStrokeId++;
    const cut = new Set<number>();
    for (const id of path) {
      const prev = this.logicTheme[id];
      if (prev) this.themeCellCount.set(prev, (this.themeCellCount.get(prev) ?? 1) - 1);
      this.themeCellCount.set(themeId, (this.themeCellCount.get(themeId) ?? 0) + 1);
      if (this.owner[id]) cut.add(this.owner[id]);
      this.logicTheme[id] = themeId;
      this.owner[id] = strokeId;
    }
    if (cut.size > 0) {
      this.streams = this.streams.filter((s) => !cut.has(s.strokeId));
    }
    return strokeId;
  }

  /**
   * Picks the theme that stands out most against the cells around the path,
   * nudged toward themes that are under-represented on the board.
   */
  private pickTheme(path: number[]): string {
    const inPath = new Set(path);
    const around = new Map<string, number>();
    const under = new Map<string, number>();
    for (const id of path) {
      const t = this.logicTheme[id];
      if (t) under.set(t, (under.get(t) ?? 0) + 1);
      for (const n of this.neighbors(id)) {
        if (inPath.has(n)) continue;
        const nt = this.logicTheme[n];
        if (nt) around.set(nt, (around.get(nt) ?? 0) + 1);
      }
    }

    const fairShare = (this.rows * this.cols) / Math.max(1, this.themeIds.length);
    let best = this.themeIds[0];
    let bestScore = Infinity;
    for (const t of this.themeIds) {
      const score =
        (around.get(t) ?? 0) * 3 +
        ((under.get(t) ?? 0) / path.length) * 4 +
        ((this.themeCellCount.get(t) ?? 0) / fairShare - 1) * 2 +
        Math.random() * 1.5;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }
    return best;
  }

  private sampleStrokeLength(): number {
    const { strokeLengthWeights, strokeMinLength } = this.config;
    const lengths = strokeLengthWeights.map((_, i) => strokeMinLength + i);
    return pickWeighted(lengths, strokeLengthWeights) ?? strokeMinLength;
  }

  // ---------------------------------------------------------------- paths

  /**
   * Self-avoiding 1-wide random walk from `start` with a per-stroke curviness,
   * growing from either end when one end gets boxed in.
   */
  private randomWalk(
    start: number,
    targetLen: number,
    blocked: (id: number) => boolean,
  ): number[] {
    const path = [start];
    const inPath = new Set(path);
    // Per-stroke character: some strokes run straight, some coil.
    const turnWeight = 0.25 + Math.random() * 1.1;
    let headDir = -1;
    let tailDir = -1;
    let headStuck = false;
    let tailStuck = false;

    while (path.length < targetLen && !(headStuck && tailStuck)) {
      const growHead = tailStuck || (!headStuck && Math.random() < 0.75);
      const end = growHead ? path[path.length - 1] : path[0];
      const lastDir = growHead ? headDir : tailDir;

      const cands: number[] = [];
      const weights: number[] = [];
      for (const n of this.neighbors(end)) {
        if (inPath.has(n) || blocked(n) || !this.ribbonOk(n, end, inPath)) continue;
        cands.push(n);
        weights.push(lastDir < 0 || this.dirOf(end, n) === lastDir ? 1 : turnWeight);
      }

      const next = pickWeighted(cands, weights);
      if (next === undefined) {
        if (growHead) headStuck = true;
        else tailStuck = true;
        continue;
      }
      inPath.add(next);
      if (growHead) {
        path.push(next);
        headDir = this.dirOf(end, next);
      } else {
        path.unshift(next);
        tailDir = this.dirOf(end, next);
      }
    }
    return path;
  }

  /** A ring cell on `side` (0 top, 1 right, 2 bottom, 3 left) and its inward neighbor. */
  private sideCell(side: number, pos: number): [number, number] {
    const { rows, cols } = this;
    if (side === 0) return [pos, cols + pos];
    if (side === 2) return [(rows - 1) * cols + pos, (rows - 2) * cols + pos];
    if (side === 3) return [pos * cols, pos * cols + 1];
    return [pos * cols + cols - 1, pos * cols + cols - 2];
  }

  private sideSpan(side: number): number {
    return side === 0 || side === 2 ? this.cols : this.rows;
  }

  /**
   * Edge-to-edge path: enters straight in from a random point on one side, meanders
   * through the interior (optionally via a random waypoint), exits straight out on
   * another side. Both ends sit on the off-screen ring, so crawls slide in and out
   * of view.
   */
  private tryStreamPath(blocked: (id: number) => boolean): number[] | null {
    const { rows, cols } = this;
    if (rows < 5 || cols < 5) return null;

    const sStart = randInt(0, 3);
    const opposite = (sStart + 2) % 4;
    const sEnd = pickWeighted(
      [opposite, (sStart + 1) % 4, (sStart + 3) % 4],
      [1.2, 1, 1],
    )!;
    const margin = 2;
    const posStart = randInt(margin, this.sideSpan(sStart) - 1 - margin);
    const posEnd = randInt(margin, this.sideSpan(sEnd) - 1 - margin);
    const [ringA, inA] = this.sideCell(sStart, posStart);
    const [ringB, inB] = this.sideCell(sEnd, posEnd);
    if (inA === inB || blocked(ringA) || blocked(inA) || blocked(ringB) || blocked(inB)) {
      return null;
    }

    const rc = (id: number) => [Math.floor(id / cols), id % cols];
    const dist = (a: number, b: number) => {
      const [r1, c1] = rc(a);
      const [r2, c2] = rc(b);
      return Math.abs(r1 - r2) + Math.abs(c1 - c2);
    };

    // Optional interior waypoint makes each stream bend differently.
    let waypoint = -1;
    if (Math.random() < 0.65) {
      waypoint = randInt(2, rows - 3) * cols + randInt(2, cols - 3);
    }

    const maxLen = Math.round((rows + cols) * 1.25);
    const path = [ringA, inA];
    const inPath = new Set(path);
    let dir = this.dirOf(ringA, inA);

    while (path.length < maxLen) {
      const head = path[path.length - 1];
      if (head === inB) {
        path.push(ringB);
        return path;
      }
      if (waypoint >= 0 && dist(head, waypoint) <= 1) waypoint = -1;
      const goal = waypoint >= 0 ? waypoint : inB;
      const dNow = dist(head, goal);

      const cands: number[] = [];
      const weights: number[] = [];
      for (const n of this.neighbors(head)) {
        if (inPath.has(n) || blocked(n) || this.isRing(n)) continue;
        if (!this.ribbonOk(n, head, inPath)) continue;
        // inB may touch ringB; any other cell must not touch the exit ring cell early.
        if (n !== inB && this.neighbors(n).includes(ringB)) continue;
        const closer = dist(n, goal) < dNow;
        const straight = this.dirOf(head, n) === dir;
        cands.push(n);
        weights.push((closer ? 2.6 : 0.45) * (straight ? 1.35 : 1));
      }
      const next = pickWeighted(cands, weights);
      if (next === undefined) return null;
      dir = this.dirOf(head, next);
      path.push(next);
      inPath.add(next);
    }
    return null;
  }

  private findStreamPath(blocked: (id: number) => boolean): number[] | null {
    for (let attempt = 0; attempt < 40; attempt++) {
      const path = this.tryStreamPath(blocked);
      if (path && path.length >= 10) return path;
    }
    return null;
  }

  private newStream(path: number[], themeId: string, strokeId: number, phase: number) {
    const [lo, hi] = this.config.streamLifeCrawls;
    this.streams.push({
      strokeId,
      cells: path,
      themeId,
      phase,
      protectedCrawls: randInt(lo, hi),
    });
  }

  // ---------------------------------------------------------------- seeding

  private paintInstant(path: number[], themeId: string, phase: number): number {
    const strokeId = this.paintLogical(path, themeId);
    path.forEach((id, i) => {
      this.cells[id] = { themeId, step: this.normStep(themeId, i + phase), generation: 0 };
    });
    return strokeId;
  }

  private seedBoard() {
    const total = this.rows * this.cols;
    if (total === 0 || this.themeIds.length === 0) return;

    // 1. Cover every cell, starting each stroke on an unpainted cell.
    const unpainted = (id: number) => this.logicTheme[id] === "";
    for (let guard = 0; guard < total * 4; guard++) {
      const empties: number[] = [];
      for (let id = 0; id < total; id++) if (unpainted(id)) empties.push(id);
      if (empties.length === 0) break;
      const start = empties[Math.floor(Math.random() * empties.length)];
      // Prefer extending into unpainted cells, but allow overpainting to escape.
      const path = this.randomWalk(start, this.sampleStrokeLength(), (id) =>
        !unpainted(id) && Math.random() < 0.7,
      );
      const theme = this.pickTheme(path);
      this.paintInstant(path, theme, randInt(0, 11));
    }

    // 2. Extra overlapping layers, so the visible pieces are fragments, not whole strokes.
    const avgLen = 5;
    const extra = Math.round((total * Math.max(0, this.config.initialCoverage - 1)) / avgLen);
    for (let i = 0; i < extra; i++) {
      const start = Math.floor(Math.random() * total);
      const path = this.randomWalk(start, this.sampleStrokeLength(), () => false);
      this.paintInstant(path, this.pickTheme(path), randInt(0, 11));
    }

    // 3. Streams last, so they start intact.
    for (let i = 0; i < this.config.targetStreams; i++) {
      const prot = this.protectedOwners();
      const path = this.findStreamPath((id) => prot.has(this.owner[id]));
      if (!path) break;
      const theme = this.pickTheme(path);
      const phase = randInt(0, 11);
      const strokeId = this.paintInstant(path, theme, phase);
      this.newStream(path, theme, strokeId, phase);
    }
  }

  // ---------------------------------------------------------------- timing

  private lock(cellIds: number[], endMs: number) {
    for (const id of cellIds) this.lockCount[id]++;
    this.lockWindows.push({ cellIds, endMs });
  }

  /**
   * Applies due ripple updates, finishes crawls and releases locks up to `nowMs`.
   * Returns true if anything visible changed.
   */
  advanceTo(nowMs: number): boolean {
    let changed = false;

    if (this.pendingUpdates.length > 0) {
      const remaining: PendingCellUpdate[] = [];
      for (const upd of this.pendingUpdates) {
        if (upd.atMs <= nowMs) {
          const prev = this.cells[upd.cellId];
          this.cells[upd.cellId] = {
            themeId: upd.themeId,
            step: this.normStep(upd.themeId, upd.step),
            generation: (prev?.generation ?? 0) + 1,
          };
          changed = true;
        } else {
          remaining.push(upd);
        }
      }
      this.pendingUpdates = remaining;
    }

    if (this.activeCrawls.length > 0) {
      const still: ActiveCrawl[] = [];
      for (const crawl of this.activeCrawls) {
        if (crawl.endTime <= nowMs) {
          crawl.cellIds.forEach((cellId, i) => {
            this.cells[cellId] = {
              themeId: crawl.themeId,
              step: this.normStep(crawl.themeId, i + crawl.nextPhase),
              generation: this.cells[cellId]?.generation ?? 0,
            };
          });
          changed = true;
        } else {
          still.push(crawl);
        }
      }
      this.activeCrawls = still;
    }

    if (this.lockWindows.length > 0) {
      const still: LockWindow[] = [];
      for (const win of this.lockWindows) {
        if (win.endMs <= nowMs) {
          for (const id of win.cellIds) this.lockCount[id]--;
        } else {
          still.push(win);
        }
      }
      this.lockWindows = still;
    }

    return changed;
  }

  nextEventTime(): number | null {
    let min = Infinity;
    for (const u of this.pendingUpdates) min = Math.min(min, u.atMs);
    for (const c of this.activeCrawls) min = Math.min(min, c.endTime);
    for (const w of this.lockWindows) min = Math.min(min, w.endMs);
    return min === Infinity ? null : min;
  }

  getActiveAnimationCount(): number {
    return this.lockWindows.length;
  }

  nextTickDelayMs(): number {
    const { minTickMs, maxTickMs } = this.config;
    return minTickMs + Math.random() * Math.max(0, maxTickMs - minTickMs);
  }

  private scheduleRipple(path: number[], themeId: string, phase: number, nowMs: number) {
    const { chainStepMs } = this.config;
    this.lock(path, nowMs + path.length * chainStepMs + 280);
    path.forEach((cellId, i) => {
      this.pendingUpdates.push({
        atMs: nowMs + i * chainStepMs,
        cellId,
        themeId,
        step: i + phase,
      });
    });
  }

  // ---------------------------------------------------------------- actions

  private tryStroke(nowMs: number): boolean {
    const total = this.rows * this.cols;
    const prot = this.protectedOwners();
    const blocked = (id: number) => this.isLocked(id) || prot.has(this.owner[id]);

    for (let attempt = 0; attempt < 8; attempt++) {
      const start = Math.floor(Math.random() * total);
      if (blocked(start)) continue;
      const path = this.randomWalk(start, this.sampleStrokeLength(), blocked);
      if (path.length < this.config.strokeFloor) continue;
      if (Math.random() < 0.5) path.reverse();

      const theme = this.pickTheme(path);
      this.paintLogical(path, theme);
      this.scheduleRipple(path, theme, randInt(0, 11), nowMs);
      return true;
    }
    return false;
  }

  private tryStream(nowMs: number): boolean {
    const prot = this.protectedOwners();
    const path = this.findStreamPath(
      (id) => this.isLocked(id) || prot.has(this.owner[id]),
    );
    if (!path) return false;
    const theme = this.pickTheme(path);
    const phase = randInt(0, 11);
    const strokeId = this.paintLogical(path, theme);
    this.newStream(path, theme, strokeId, phase);
    this.scheduleRipple(path, theme, phase, nowMs);
    return true;
  }

  private tryCrawl(stream: Stream, nowMs: number): boolean {
    if (this.activeCrawls.length >= this.config.maxConcurrentCrawls) return false;

    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const roll = Math.random();
    const steps = roll < 0.45 ? 1 : roll < 0.8 ? 2 : 3;
    const duration = steps === 1 ? 460 : steps === 2 ? 820 : 1140;

    const L = stream.cells.length;
    const { themeId, phase } = stream;
    const gridCoords = buildExtendedGridCoords(stream.cells, steps, this.cols);
    const crawlId = this.nextCrawlId++;

    const beads: CrawlBeadSpec[] = [];
    const posMin = dir === 1 ? -steps : 0;
    const posMax = dir === 1 ? L - 1 : L - 1 + steps;
    for (let p = posMin; p <= posMax; p++) {
      const [initCol, initRow] = gridCoords[steps + p];
      beads.push({
        beadKey: `${crawlId}:${p}`,
        startPos: p,
        themeId,
        step: this.normStep(themeId, p + phase),
        initCol,
        initRow,
      });
    }

    const nextPhase = phase - dir * steps;
    stream.phase = nextPhase;
    stream.protectedCrawls = Math.max(0, stream.protectedCrawls - 1);

    const cellIds = stream.cells.slice();
    const endTime = nowMs + duration;
    this.lock(cellIds, endTime + 16);
    this.activeCrawls = [
      ...this.activeCrawls,
      {
        crawlId,
        cellIds,
        gridCoords,
        dir,
        steps,
        themeId,
        nextPhase,
        startTime: nowMs,
        duration,
        endTime,
        beads,
      },
    ];
    return true;
  }

  /** Runs one random tick at `nowMs` and returns what it did. */
  triggerTick(nowMs: number): TickActionKind {
    this.advanceTo(nowMs);
    const { crawlRatio, targetStreams, maxConcurrentCrawls } = this.config;

    if (this.streams.length < targetStreams && Math.random() < 0.5) {
      if (this.tryStream(nowMs)) return "stream";
    }

    const idleStreams = this.streams.filter((s) => !s.cells.some((id) => this.isLocked(id)));
    if (
      idleStreams.length > 0 &&
      this.activeCrawls.length < maxConcurrentCrawls &&
      Math.random() < crawlRatio
    ) {
      const s = idleStreams[Math.floor(Math.random() * idleStreams.length)];
      if (this.tryCrawl(s, nowMs)) return "crawl";
    }

    return this.tryStroke(nowMs) ? "stroke" : "noop";
  }

  // ---------------------------------------------------------------- stats

  getStats(): BoardStats {
    const total = this.rows * this.cols;
    let pairs = 0;
    let same = 0;
    for (let id = 0; id < total; id++) {
      for (const n of this.neighbors(id)) {
        if (n < id) continue;
        pairs++;
        if (this.logicTheme[n] === this.logicTheme[id]) same++;
      }
    }

    const seen = new Uint8Array(total);
    const sizes: number[] = [];
    for (let id = 0; id < total; id++) {
      if (seen[id]) continue;
      const t = this.logicTheme[id];
      let size = 0;
      const stack = [id];
      seen[id] = 1;
      while (stack.length) {
        const cur = stack.pop()!;
        size++;
        for (const n of this.neighbors(cur)) {
          if (!seen[n] && this.logicTheme[n] === t) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
      sizes.push(size);
    }

    let maxTheme = 0;
    for (const c of this.themeCellCount.values()) maxTheme = Math.max(maxTheme, c);

    return {
      totalCells: total,
      streams: this.streams.length,
      sameThemePairShare: pairs ? same / pairs : 0,
      avgRegionSize: sizes.length ? total / sizes.length : 0,
      maxRegionSize: sizes.length ? Math.max(...sizes) : 0,
      dominantThemeShare: total ? maxTheme / total : 0,
    };
  }
}
