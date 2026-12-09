// Small hand-drawn SVG marks. Everything uses currentColor so it follows the text colour.

// A small skyline with the tower, inside a rounded tile.
export const Mark = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <rect x="1" y="1" width="26" height="26" rx="7" stroke="currentColor" strokeWidth="1.5" />
    <path d="M9 22V5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <ellipse cx="9" cy="11" rx="2.6" ry="1.3" fill="currentColor" />
    <path d="M13.5 22v-7h3.5v7M18.5 22v-10h3.5v10" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M5.5 22h17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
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

// A folded paper map.
export const MapIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M2.5 5.2 7.2 3l5.6 2.2L17.5 3v11.8l-4.7 2.2-5.6-2.2-4.7 2.2V5.2ZM7.2 3v11.8M12.8 5.2V17" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);

const glyphs = {
  web: <><rect x="14" y="17" width="28" height="22" rx="2.5" /><path d="M14 23h28M18.5 20h.01M22 20h.01" /></>,
  mobile: <><rect x="21" y="13" width="14" height="30" rx="3" /><path d="M26 39h4" /></>,
  backend: <><ellipse cx="28" cy="17" rx="11" ry="4" /><path d="M17 17v20c0 2.2 4.9 4 11 4s11-1.8 11-4V17M17 27c0 2.2 4.9 4 11 4s11-1.8 11-4" /></>,
  founder: <><path d="M20 42V14M20 15h17l-4 5.5 4 5.5H20" /></>,
};

// A glyph drawn like a neon tube inside a rounded sign.
export const NeonIcon = ({ glyph }) => (
  <svg className="neon-icon" width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
    <rect x="1.5" y="1.5" width="53" height="53" rx="14" stroke="currentColor" strokeOpacity="0.35" />
    <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{glyphs[glyph]}</g>
  </svg>
);
