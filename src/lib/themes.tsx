import type { ReactNode } from "react";

export interface CircleTheme {
  id: string;
  name: string;
  /** Number of distinct tiles before the theme pattern repeats along a chain. */
  cycleLength: number;
  renderTile: (step: number) => ReactNode;
}

const SUNSET_PALETTE = [
  "#ff2e63",
  "#ff5e5b",
  "#ff9a3c",
  "#ffd166",
  "#ff9a3c",
  "#f72585",
  "#b5179e",
  "#7209b7",
  "#480ca8",
  "#9d1785",
];

const AURORA_PALETTE = [
  "#0b1d51",
  "#133c7c",
  "#0d6e8a",
  "#0fa3b1",
  "#2ec4b6",
  "#72efdd",
  "#2ec4b6",
  "#3a86ff",
  "#4361ee",
  "#3a0ca3",
];

function renderPlayStationTile(step: number): ReactNode {
  const idx = step % 4;
  return (
    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#15151a] ring-1 ring-inset ring-white/15">
      <svg viewBox="0 0 100 100" className="h-[62%] w-[62%]" aria-hidden="true">
        {idx === 0 && (
          /* Equilateral triangle optically centered (~5 SVG units up from bbox center, splitting bbox & centroid) */
          <polygon
            points="50,17 82.33,73 17.67,73"
            fill="none"
            stroke="#40e2a0"
            strokeWidth="10"
            strokeLinejoin="round"
          />
        )}
        {idx === 1 && (
          <circle
            cx="50"
            cy="50"
            r="31"
            fill="none"
            stroke="#ff5a79"
            strokeWidth="10"
          />
        )}
        {idx === 2 && (
          <g stroke="#6e9eff" strokeWidth="10" strokeLinecap="round">
            <line x1="24" y1="24" x2="76" y2="76" />
            <line x1="76" y1="24" x2="24" y2="76" />
          </g>
        )}
        {idx === 3 && (
          <rect
            x="21"
            y="21"
            width="58"
            height="58"
            rx="4"
            fill="none"
            stroke="#e275d6"
            strokeWidth="10"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

function renderMoonPhaseTile(step: number): ReactNode {
  const phase = step % 8;
  return (
    <div className="h-full w-full overflow-hidden rounded-full bg-[#101014] ring-1 ring-inset ring-white/20">
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        {phase === 0 && (
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="#101014"
            stroke="#ffffff"
            strokeOpacity="0.35"
            strokeWidth="3"
          />
        )}
        {phase === 1 && (
          <path d="M50,2 A48,48 0 0,1 50,98 A24,48 0 0,0 50,2 Z" fill="#ffffff" />
        )}
        {phase === 2 && (
          <path d="M50,2 A48,48 0 0,1 50,98 Z" fill="#ffffff" />
        )}
        {phase === 3 && (
          <path d="M50,2 A48,48 0 0,1 50,98 A24,48 0 0,1 50,2 Z" fill="#ffffff" />
        )}
        {phase === 4 && <circle cx="50" cy="50" r="48" fill="#ffffff" />}
        {phase === 5 && (
          <path d="M50,2 A48,48 0 0,0 50,98 A24,48 0 0,0 50,2 Z" fill="#ffffff" />
        )}
        {phase === 6 && (
          <path d="M50,2 A48,48 0 0,0 50,98 Z" fill="#ffffff" />
        )}
        {phase === 7 && (
          <path d="M50,2 A48,48 0 0,0 50,98 A24,48 0 0,1 50,2 Z" fill="#ffffff" />
        )}
      </svg>
    </div>
  );
}

function renderBauhausTile(step: number): ReactNode {
  const idx = step % 6;
  return (
    <div className="h-full w-full">
      <svg viewBox="0 0 100 100" className="block h-full w-full" aria-hidden="true">
        {idx === 0 && (
          <>
            <path d="M50,0 A50,50 0 0,0 50,100 Z" fill="#f5f0e6" />
            <path d="M50,0 A50,50 0 0,1 50,100 Z" fill="#e63946" />
            <line x1="50" y1="1" x2="50" y2="99" stroke="#e63946" strokeWidth="1" />
            <circle cx="50" cy="50" r="18" fill="#2563eb" />
          </>
        )}
        {idx === 1 && (
          <>
            <path d="M0,50 A50,50 0 0,1 100,50 Z" fill="#f4b942" />
            <path d="M0,50 A50,50 0 0,0 100,50 Z" fill="#2563eb" />
            <line x1="1" y1="50" x2="99" y2="50" stroke="#2563eb" strokeWidth="1" />
            <circle cx="50" cy="50" r="14" fill="#f5f0e6" />
          </>
        )}
        {idx === 2 && (
          <>
            <path d="M50,50 L0,50 A50,50 0 0,1 50,0 Z" fill="#f5f0e6" />
            <path d="M50,50 L50,0 A50,50 0 0,1 100,50 Z" fill="#e63946" />
            <path d="M50,50 L0,50 A50,50 0 0,0 50,100 Z" fill="#2563eb" />
            <path d="M50,50 L100,50 A50,50 0 0,1 50,100 Z" fill="#f4b942" />
            <line x1="50" y1="1" x2="50" y2="50" stroke="#e63946" strokeWidth="1" />
            <line x1="50" y1="50" x2="50" y2="99" stroke="#f4b942" strokeWidth="1" />
            <line x1="1" y1="50" x2="50" y2="50" stroke="#2563eb" strokeWidth="1" />
            <line x1="50" y1="50" x2="99" y2="50" stroke="#f4b942" strokeWidth="1" />
          </>
        )}
        {idx === 3 && (
          <>
            <circle cx="50" cy="50" r="50" fill="#2563eb" />
            <circle cx="62" cy="38" r="26" fill="#f5f0e6" />
            <circle cx="34" cy="66" r="14" fill="#e63946" />
          </>
        )}
        {idx === 4 && (
          <>
            <path d="M14.64,85.36 A50,50 0 0,1 85.36,14.64 Z" fill="#f5f0e6" />
            <path d="M85.36,14.64 A50,50 0 0,1 14.64,85.36 Z" fill="#e63946" />
            <line
              x1="15.5"
              y1="84.5"
              x2="84.5"
              y2="15.5"
              stroke="#e63946"
              strokeWidth="1"
            />
            <circle cx="35" cy="35" r="15" fill="#18181b" />
          </>
        )}
        {idx === 5 && (
          <>
            <path d="M50,50 L50,100 A50,50 0 1,1 100,50 Z" fill="#f4b942" />
            <path d="M50,50 L100,50 A50,50 0 0,1 50,100 Z" fill="#18181b" />
            <line x1="50" y1="50" x2="99" y2="50" stroke="#18181b" strokeWidth="1" />
            <line x1="50" y1="50" x2="50" y2="99" stroke="#18181b" strokeWidth="1" />
            <circle cx="35" cy="35" r="16" fill="#f5f0e6" />
          </>
        )}
      </svg>
    </div>
  );
}

const DICE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [32, 32],
    [68, 68],
  ],
  3: [
    [30, 30],
    [50, 50],
    [70, 70],
  ],
  4: [
    [33, 33],
    [67, 33],
    [33, 67],
    [67, 67],
  ],
  5: [
    [31, 31],
    [69, 31],
    [50, 50],
    [31, 69],
    [69, 69],
  ],
  6: [
    [34, 27],
    [66, 27],
    [34, 50],
    [66, 50],
    [34, 73],
    [66, 73],
  ],
};

function renderDiceTile(step: number): ReactNode {
  const face = (step % 6) + 1;
  const pips = DICE_PIPS[face] ?? DICE_PIPS[1];
  return (
    <div className="h-full w-full rounded-full bg-[#f4f4f6]">
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="9" fill="#0b0b0e" />
        ))}
      </svg>
    </div>
  );
}

function renderPieClockTile(step: number): ReactNode {
  const slice = (step % 8) + 1;
  if (slice === 8) {
    return <div className="h-full w-full rounded-full bg-white" />;
  }
  const angle = (slice / 8) * Math.PI * 2 - Math.PI / 2;
  const x = 50 + 50 * Math.cos(angle);
  const y = 50 + 50 * Math.sin(angle);
  const largeArc = slice > 4 ? 1 : 0;
  const d = `M 50 50 L 50 0 A 50 50 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;

  return (
    <div className="h-full w-full overflow-hidden rounded-full bg-[#1a1a20] ring-1 ring-inset ring-white/15">
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <path d={d} fill="#ffffff" />
      </svg>
    </div>
  );
}

function renderCardSuitTile(step: number): ReactNode {
  const idx = step % 4;
  return (
    <div className="flex h-full w-full items-center justify-center rounded-full bg-[#f5f5f7]">
      <svg viewBox="0 0 100 100" className="h-[64%] w-[64%]" aria-hidden="true">
        {idx === 0 && (
          <path
            d="M50 11 C32 33 14 45 14 60 C14 72 24 79 34 79 C41 79 45 75 47 71 C46 79 42 85 35 89 L65 89 C58 85 54 79 53 71 C55 75 59 79 66 79 C76 79 86 72 86 60 C86 45 68 33 50 11 Z"
            fill="#111116"
          />
        )}
        {idx === 1 && (
          <path
            d="M50 88 C24 68 12 52 12 37 C12 23 23 14 35 14 C43 14 48 19 50 24 C52 19 57 14 65 14 C77 14 88 23 88 37 C88 52 76 68 50 88 Z"
            fill="#e11d48"
          />
        )}
        {idx === 2 && (
          <g fill="#111116">
            <circle cx="50" cy="30" r="18" />
            <circle cx="30" cy="54" r="18" />
            <circle cx="70" cy="54" r="18" />
            <circle cx="50" cy="49" r="16" />
            <path d="M46 58 C46 74 42 83 34 88 L66 88 C58 83 54 74 54 58 Z" />
          </g>
        )}
        {idx === 3 && (
          <polygon points="50,10 82,50 50,90 18,50" fill="#e11d48" />
        )}
      </svg>
    </div>
  );
}

function renderEyeTile(step: number): ReactNode {
  const angle = ((step % 8) / 8) * Math.PI * 2;
  const px = 50 + Math.cos(angle) * 18;
  const py = 50 + Math.sin(angle) * 18;
  return (
    <div className="h-full w-full rounded-full bg-white">
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <circle cx={px} cy={py} r="22" fill="#0b0b0e" />
        <circle cx={px - 7} cy={py - 7} r="6" fill="#ffffff" />
      </svg>
    </div>
  );
}

export const THEMES: CircleTheme[] = [
  {
    id: "rainbow",
    name: "Rainbow",
    cycleLength: 12,
    renderTile: (step) => (
      <div
        className="h-full w-full rounded-full"
        style={{ backgroundColor: `hsl(${(step % 12) * 30} 92% 60%)` }}
      />
    ),
  },
  {
    id: "playstation",
    name: "PlayStation",
    cycleLength: 4,
    renderTile: renderPlayStationTile,
  },
  {
    id: "sunset",
    name: "Sunset",
    cycleLength: SUNSET_PALETTE.length,
    renderTile: (step) => (
      <div
        className="h-full w-full rounded-full"
        style={{
          backgroundColor: SUNSET_PALETTE[step % SUNSET_PALETTE.length],
        }}
      />
    ),
  },
  {
    id: "moon-phases",
    name: "Moon Phases",
    cycleLength: 8,
    renderTile: renderMoonPhaseTile,
  },
  {
    id: "bauhaus",
    name: "Bauhaus",
    cycleLength: 6,
    renderTile: renderBauhausTile,
  },
  {
    id: "dice",
    name: "Dice",
    cycleLength: 6,
    renderTile: renderDiceTile,
  },
  {
    id: "aurora",
    name: "Aurora",
    cycleLength: AURORA_PALETTE.length,
    renderTile: (step) => (
      <div
        className="h-full w-full rounded-full"
        style={{
          backgroundColor: AURORA_PALETTE[step % AURORA_PALETTE.length],
        }}
      />
    ),
  },
  {
    id: "pie-clock",
    name: "Pie Clock",
    cycleLength: 8,
    renderTile: renderPieClockTile,
  },
  {
    id: "card-suits",
    name: "Card Suits",
    cycleLength: 4,
    renderTile: renderCardSuitTile,
  },
  {
    id: "eyes",
    name: "Eyes",
    cycleLength: 8,
    renderTile: renderEyeTile,
  },
];

export const THEME_BY_ID: Record<string, CircleTheme> = Object.fromEntries(
  THEMES.map((theme) => [theme.id, theme]),
);
