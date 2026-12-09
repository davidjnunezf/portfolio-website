// Small hand-drawn SVG marks. Everything uses currentColor so it follows the text colour.

export const Mark = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 1.5 22.5 12 12 22.5 1.5 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M6.2 14.8 9.6 10.6l2 2.2 2.6-3.6 3.6 5.6" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);

export const Arrow = ({ size = 14, dir = "up-right" }) => {
  const d = {
    "up-right": "M5 15 15 5M7 5h8v8",
    left: "M15 10H5m4-4-4 4 4 4",
    right: "M5 10h10m-4-4 4 4-4 4",
  }[dir];
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const glyphs = {
  web: <><rect x="25" y="28" width="26" height="20" rx="2" /><path d="M25 33h26M29 30.5h.01M32 30.5h.01" /></>,
  mobile: <><rect x="31" y="24" width="14" height="28" rx="3" /><path d="M36 48h4" /></>,
  backend: <><ellipse cx="38" cy="28" rx="10" ry="3.5" /><path d="M28 28v16c0 2 4.5 3.5 10 3.5s10-1.5 10-3.5V28M28 36c0 2 4.5 3.5 10 3.5s10-1.5 10-3.5" /></>,
  founder: <><path d="M30 50V26M30 27h16l-4 5 4 5H30" /></>,
};

// A thin diamond with a glyph inside, in the spirit of a trail marker.
export const DiamondIcon = ({ glyph }) => (
  <svg width="76" height="76" viewBox="0 0 76 76" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={`dg-${glyph}`} x1="0" y1="0" x2="76" y2="76" gradientUnits="userSpaceOnUse">
        <stop stopColor="currentColor" stopOpacity="0.95" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0.15" />
      </linearGradient>
    </defs>
    <path d="M38 2 74 38 38 74 2 38Z" stroke={`url(#dg-${glyph})`} />
    <path d="M38 10 66 38 38 66 10 38Z" stroke="currentColor" strokeOpacity="0.25" />
    <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{glyphs[glyph]}</g>
  </svg>
);
