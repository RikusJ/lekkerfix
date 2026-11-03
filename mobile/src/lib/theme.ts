// Colours, spacing, corners and type matching the website (Tailwind 4, see
// src/app/globals.css, which sets the same hex values). The ratios are
// WCAG contrast against the surface each colour sits on.

export const colors = {
  white: "#ffffff",
  black: "#000000",
  transparent: "transparent",

  // Brand: Workbench fynbos green (--color-brand-*), approved 2026-11-03.
  brand50: "#eef6f1", // green wash: pressed wash, the Customer choice row
  brand100: "#e2f0e9", // pale green: icon discs, the selected chip, the active tab pill
  brand200: "#bfdccd", // a green edge, for brand badges and tinted boxes
  brand500: "#2f8a68", // the logo and decorative icons only, never text (4.2:1)
  brand600: "#1d6b50", // primary buttons (white on it 6.42:1)
  brand700: "#155440", // green text and links (8.85:1 on canvas), pressed
  brand800: "#0f4232", // primary pressed (white on it 11.4:1)
  peach: "#e2f0e9", // old name, the same as brand100
  sand: "#f3f5f2", // chalk: soft bands, chips and notes (inkSoft on it 6.58:1)
  stone: "#e7eae6", // the Cancelled badge (inkSoft on it 5.95:1)
  cocoa: "#1f2a30", // slate: dark panels and the Business disc
  apricot: "#d9b25a", // light brass: icons on slate (7.31:1)
  brass: "#9c701a", // seals on checks and star ratings: icons only (4.42:1)

  // Text, lines and backgrounds
  ink: "#1f2a30", // body text and headings: 14.7:1 on canvas
  inkSoft: "#4d595f", // secondary text and hints: 7.22:1 (6.58:1 on sand)
  line: "#d5dad6", // hairlines: card edges and dividers (decoration only)
  lineStrong: "#6f7b76", // edges of things you tap: inputs, chips, secondary buttons (4.4:1 on canvas)
  canvas: "#ffffff", // white: every screen's background
  placeholder: "#5f6b70", // 5.49:1 on the white inputs; always "For example: ..."
  focusRing: "#1f2a30", // 3dp ring around whatever has keyboard focus
  pressed: "rgba(31, 42, 48, 0.06)", // a light ink tint for pressed rows
  backdrop: "rgba(31, 42, 48, 0.4)",

  // Text on dark surfaces (cocoa, brand700)
  onDark: "#ffffff",
  onDarkSoft: "#c9d2d6",

  // Status. Never shown by colour alone: always with an icon and words.
  success: "#166534", // leaf: white on it 7.13:1, icons on successTint 6.32:1
  successTint: "#e9f4ec",
  successInk: "#14532d", // text on successTint 8.08:1
  danger: "#b3261e", // alarm: emergency and errors, white on it 6.54:1
  dangerTint: "#fbe9e7",
  dangerInk: "#7a1a14", // text on dangerTint 9.02:1
  wait: "#6e4e00", // waiting on someone: text on waitTint 6.72:1
  waitTint: "#fbf0d2",
  info: "#1f4f7a", // information and "Accepted": text on infoTint 7.28:1
  infoTint: "#e5eef6",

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
// white initials on them pass 4.5:1. The default (orange-500, from the old
// look) shows as slate, like the website.
export const avatarColors: Record<string, string> = {
  "bg-orange-500": "#1f2a30",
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
  badge: 4, // badges
  input: 6, // inputs, chips, notices
  card: 8, // cards, tiles, choice rows
  panel: 12, // big panels, the Ask card
  full: 9999, // round marks only (radio choices, counts); buttons use input
  // The website's Tailwind names, kept for the screens that use them.
  lg: 10,
  xl: 14,
  "2xl": 20,
  "3xl": 28,
} as const;

// Archivo, bundled in assets/fonts and loaded in app/_layout.tsx (the
// website loads the same family). One family name per file, so weights are
// picked by name, never with fontWeight. Titles use the semi-expanded width,
// like the website's headings.
export const fonts = {
  regular: "Archivo-Regular",
  semibold: "Archivo-SemiBold",
  bold: "Archivo-Bold",
  extrabold: "Archivo-ExtraBold",
  titleBold: "ArchivoSemiExpanded-Bold",
  title: "ArchivoSemiExpanded-ExtraBold",
} as const;

// The files behind each name, for useFonts in app/_layout.tsx.
export const fontFiles = {
  [fonts.regular]: require("../../assets/fonts/Archivo-Regular.ttf"),
  [fonts.semibold]: require("../../assets/fonts/Archivo-SemiBold.ttf"),
  [fonts.bold]: require("../../assets/fonts/Archivo-Bold.ttf"),
  [fonts.extrabold]: require("../../assets/fonts/Archivo-ExtraBold.ttf"),
  [fonts.titleBold]: require("../../assets/fonts/ArchivoSemiExpanded-Bold.ttf"),
  [fonts.title]: require("../../assets/fonts/ArchivoSemiExpanded-ExtraBold.ttf"),
};

// The type scale in sp at the phone's default text size (it grows with the
// phone's font size setting). Each step carries the regular face, so text
// inputs that use a step directly get Archivo too.
export const type = {
  xs: { fontSize: 15, lineHeight: 20, fontFamily: fonts.regular }, // tab labels, counters: the smallest anything meaningful gets
  sm: { fontSize: 16, lineHeight: 22, fontFamily: fonts.regular }, // badges, small print
  base: { fontSize: 17, lineHeight: 26, fontFamily: fonts.regular }, // body text, hints, labels
  lg: { fontSize: 18, lineHeight: 24, fontFamily: fonts.regular }, // input text, buttons, row and card titles
  xl: { fontSize: 20, lineHeight: 26, fontFamily: fonts.regular }, // header titles
  "2xl": { fontSize: 23, lineHeight: 30, fontFamily: fonts.regular }, // section titles
  "3xl": { fontSize: 30, lineHeight: 36, fontFamily: fonts.regular }, // screen titles
  "4xl": { fontSize: 36, lineHeight: 42, fontFamily: fonts.regular },
} as const;

export type TextSize = keyof typeof type;

// The weight names screens use. fontFor turns one into an Archivo face;
// medium has no file of its own and uses semibold.
export const weights = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export type TextWeight = keyof typeof weights;

const titleSizes: TextSize[] = ["2xl", "3xl", "4xl"];

// The Archivo face for a weight at a size: bold titles (2xl and up) use the
// semi-expanded width.
export function fontFor(weight: TextWeight, size: TextSize = "base") {
  if (weight === "bold") return titleSizes.includes(size) ? fonts.title : fonts.bold;
  if (weight === "medium" || weight === "semibold") return fonts.semibold;
  return fonts.regular;
}

// Slightly tight tracking (-0.005em), for headings.
export function tight(size: TextSize) {
  return -0.005 * type[size].fontSize;
}

// Cool slate shadows, used sparingly. Old Android draws elevation in grey,
// so whatever has a shadow also has a 1px `line` edge.
export const shadows = {
  card: { shadowColor: "#1f2a30", shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  panel: { shadowColor: "#1f2a30", shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  raised: { shadowColor: "#1f2a30", shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
} as const;

// A soft shadow for things that float (the panel shadow).
export const shadow = shadows.panel;

// The phone's text size setting at which two-column grids become one
// column and side-by-side buttons stack (see useLargeText in the UI kit).
export const largeTextScale = 1.3;

export const theme = { colors, space, radii, type, fonts, weights, gutter, touchTarget, mainTarget, shadow, shadows };
