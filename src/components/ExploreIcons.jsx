// Small line icons for the explore-mode map controls. They use currentColor, like the rest of the site's icons.
const Svg = ({ size = 18, children }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Plus = () => <Svg><path d="M10 4v12M4 10h12" /></Svg>;
export const Minus = () => <Svg><path d="M4 10h12" /></Svg>;
export const Close = ({ size = 16 }) => <Svg size={size}><path d="m5 5 10 10M15 5 5 15" /></Svg>;
export const Play = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4.2v11.6a.8.8 0 0 0 1.2.7l9.3-5.8a.8.8 0 0 0 0-1.4L7.2 3.5a.8.8 0 0 0-1.2.7Z" fill="currentColor" /></svg>
);
export const Camera = () => (
  <Svg><path d="M3 7.2c0-.9.7-1.6 1.6-1.6h1.9l1.3-2h4.4l1.3 2h1.9c.9 0 1.6.7 1.6 1.6v7.6c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6V7.2Z" /><circle cx="10" cy="10.8" r="3" /></Svg>
);
// A compass needle: the pink half points north. The city turns it to match the view.
export const Needle = () => (
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <path d="M11 2.5 14 11h-6l3-8.5Z" fill="#ff4f9a" />
    <path d="M11 19.5 8 11h6l-3 8.5Z" fill="currentColor" opacity="0.75" />
    <circle cx="11" cy="11" r="1.4" fill="#070818" />
  </svg>
);

// A 3x3 block of squares: pixel graphics.
export const Pixels = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" shapeRendering="crispEdges">
    <path fill="currentColor" d="M2 2h4v4H2zM7 2h4v4H7zM12 7h4v4h-4zM2 12h4v4H2zM7 7h4v4H7zM12 12h4v4h-4z" />
    <path fill="currentColor" opacity="0.45" d="M12 2h4v4h-4zM2 7h4v4H2zM7 12h4v4H7z" />
  </svg>
);

// Two beamed notes: music.
export const Music = () => (
  <Svg>
    <path d="M7.5 14.5V5l9-2v9.5" />
    <circle cx="5.5" cy="14.5" r="2" />
    <circle cx="14.5" cy="12.5" r="2" />
  </Svg>
);
