// Colours, spacing, corners and type matching the website (Tailwind 4, see
// src/app/globals.css, which sets the same hex values). The ratios are
// WCAG contrast against the surface each colour sits on.

export const colors = {
  white: "#ffffff",
  black: "#000000",
  transparent: "transparent",

  // Brand (--color-brand-*)
  brand50: "#fff1e6", // peach-soft: pressed wash, the Customer choice row
  brand100: "#fde8d7", // peach: icon discs, the selected chip, the active tab pill
  brand200: "#ffc9a8", // a peach edge, for brand badges and tinted boxes
  brand500: "#f26b1d", // spark: the logo and decorative icons only, never text
  brand600: "#b43c0b", // ember: primary buttons (white on it 5.85:1)
  brand700: "#923110", // ember-deep: orange text and links (7.32:1 on canvas), pressed
  brand800: "#7a2a0e", // ember-press: primary pressed (white on it 9.70:1)
  peach: "#fde8d7", // the same as brand100
  sand: "#f4f2ef", // soft grey bands, chips and notes (inkSoft on it 8.6:1)
  stone: "#efe7dd", // the Cancelled badge (inkSoft on it 7.33:1)
  cocoa: "#2b1d14", // dark panels and the Business disc
  apricot: "#ffb48a", // icons on cocoa (9.43:1)

  // Text, lines and backgrounds
  ink: "#2b2019", // body text and headings: 13:1 or more on every light surface
  inkSoft: "#574639", // secondary text and hints: 7.5:1 or more
  line: "#e7e2dc", // hairlines: card edges and dividers (decoration only)
  lineStrong: "#8c7b6e", // edges of things you tap: inputs, chips, secondary buttons (3.78:1 on canvas)
  canvas: "#ffffff", // white: every screen's background, like Fresha
  placeholder: "#6f5f53", // 6.11:1 on the white inputs; always "For example: ..."
  focusRing: "#2b2019", // 3dp ring around whatever has keyboard focus
  pressed: "rgba(43, 32, 25, 0.06)", // a light ink tint for pressed rows
  backdrop: "rgba(43, 32, 25, 0.4)",

  // Text on dark surfaces (cocoa, brand700)
  onDark: "#fff7ee",
  onDarkSoft: "#e0cdb8",

  // Status. Never shown by colour alone: always with an icon and words.
  success: "#166534", // leaf: white on it 7.13:1, icons on successTint 6.32:1
  successTint: "#e9f4ec",
  successInk: "#14532d", // text on successTint 8.08:1
  danger: "#b91c1c", // alarm: emergency and errors, white on it 6.47:1
  dangerTint: "#fdecea",
  dangerInk: "#7f1d1d", // text on dangerTint 8.76:1

  // Tailwind's palette, as used on the website before the redesign. New
  // code uses the tokens above.
  red50: "#fef2f2",
  red100: "#ffe2e2",
  red200: "#ffc9c9",
  red600: "#e7000b",
  red700: "#c10007",
  red800: "#9f0712",
  red900: "#82181a",
  emerald50: "#ecfdf5",
  emerald100: "#d0fae5",
  emerald200: "#a4f4cf",
  emerald600: "#009966",
  emerald700: "#007a55",
  emerald800: "#006045",
  emerald900: "#004f3b",
  amber50: "#fffbeb",
  amber100: "#fef3c6",
  amber200: "#fee685",
  amber700: "#bb4d00",
  amber800: "#973c00",
  amber900: "#7b3306",
  sky50: "#f0f9ff",
  sky100: "#dff2fe",
  sky600: "#0084d1",
  sky800: "#00598a",
  sky900: "#024a71",
  violet100: "#ede9fe",
  violet800: "#5d0ec0",
  slate200: "#e2e8f0",
} as const;

export type ColorName = keyof typeof colors;

// Businesses' avatar colours: every Tailwind class in AVATAR_COLORS
// (src/lib/server/businesses.ts), one shade darker (the -700 hex), so the
// white initials on them pass 4.5:1.
export const avatarColors: Record<string, string> = {
  "bg-orange-500": "#ca3500",
  "bg-sky-600": "#0069a8",
  "bg-emerald-600": "#007a55",
  "bg-violet-600": "#7008e7",
  "bg-rose-600": "#c70036",
  "bg-amber-600": "#bb4d00",
  "bg-teal-600": "#00786f",
  "bg-indigo-600": "#432dd7",
};

export function avatarColor(tailwindClass: string | null | undefined) {
  return (tailwindClass && avatarColors[tailwindClass]) || colors.brand600;
}

// Tailwind's spacing scale: space[4] is p-4 (16px). The design uses the
// 4px steps 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64.
export const space = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  3.5: 14,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

// The side margin of every screen (px-4).
export const gutter = 16;

// The smallest touch target (Android's 48dp), and the height of a screen's
// main action.
export const touchTarget = 48;
export const mainTarget = 56;

export const radii = {
  sm: 4,
  md: 6,
  badge: 10, // badges
  input: 14, // inputs, chips, notices
  card: 20, // cards, tiles, choice rows
  panel: 28, // big panels, the Ask card
  full: 9999, // every button, pills
  // The website's Tailwind names, kept for the screens that use them.
  lg: 10,
  xl: 14,
  "2xl": 20,
  "3xl": 28,
} as const;

// The type scale in sp at the phone's default text size (it grows with the
// phone's font size setting).
export const type = {
  xs: { fontSize: 15, lineHeight: 20 }, // tab labels, counters: the smallest anything meaningful gets
  sm: { fontSize: 16, lineHeight: 22 }, // badges, small print
  base: { fontSize: 17, lineHeight: 26 }, // body text, hints, labels
  lg: { fontSize: 18, lineHeight: 24 }, // input text, buttons, row and card titles
  xl: { fontSize: 20, lineHeight: 26 }, // header titles
  "2xl": { fontSize: 23, lineHeight: 30 }, // section titles
  "3xl": { fontSize: 30, lineHeight: 36 }, // screen titles
  "4xl": { fontSize: 36, lineHeight: 42 },
} as const;

export type TextSize = keyof typeof type;

// On Android 7 and 8, 500 and 600 fall back to 400 and 700: show hierarchy
// with size and colour, not the medium/semibold difference.
export const weights = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export type TextWeight = keyof typeof weights;

// Slightly tight tracking (-0.005em), for headings.
export function tight(size: TextSize) {
  return -0.005 * type[size].fontSize;
}

// Soft warm-brown shadows. Old Android draws elevation in grey, so
// whatever has a shadow also has a 1px `line` edge.
export const shadows = {
  card: { shadowColor: "#4a2c14", shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  panel: { shadowColor: "#4a2c14", shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  raised: { shadowColor: "#4a2c14", shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
} as const;

// A soft shadow for things that float (the panel shadow).
export const shadow = shadows.panel;

// The phone's text size setting at which two-column grids become one
// column and side-by-side buttons stack (see useLargeText in the UI kit).
export const largeTextScale = 1.3;

export const theme = { colors, space, radii, type, weights, gutter, touchTarget, mainTarget, shadow, shadows };
