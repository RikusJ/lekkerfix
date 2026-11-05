// Colours, spacing, corners and type matching the website (Premium
// Marketplace; Tailwind 4 in src/app/globals.css sets the same hex values).
// The ratios are WCAG contrast against the surface each colour sits on.

export const colors = {
  white: "#ffffff",
  black: "#000000",
  transparent: "transparent",

  // Brand: Premium Marketplace action blue (--color-brand-*), approved
  // 2026-11-05.
  brand50: "#eff6ff", // blue wash: pressed wash, selected rows, the Customer choice row
  brand100: "#dbeafe", // pale blue: icon discs, the selected chip, the active tab pill
  brand200: "#bfdbfe", // a blue edge, for brand badges and tinted boxes
  brand500: "#3b82f6", // decorative icons only, never text
  brand600: "#2563eb", // primary buttons (white on it 5.17:1)
  brand700: "#1d4ed8", // blue text and links (6.41:1 on canvas), pressed
  brand800: "#1e40af", // primary pressed (white on it 8.72:1)
  peach: "#dbeafe", // old name, the same as brand100
  sand: "#eef2f7", // soft bands, chips and notes (inkSoft on it 6.74:1)
  stone: "#e2e8f0", // the Cancelled badge (inkSoft on it 6.15:1)
  navy: "#0b1f44", // dark panels, the dashboard header, the mark's square
  cocoa: "#0b1f44", // old name, the same as navy
  sun: "#facc15", // yellow: on navy only (the mark's wrench, icons there)
  apricot: "#facc15", // old name, the same as sun
  seal: "#1d4ed8", // the blue seal on checks LekkerFix made: icons
  sealTint: "#eff6ff",
  sealInk: "#1e3a8a", // text on sealTint 9.52:1
  brass: "#1d4ed8", // old name for the check seal, the same as seal
  star: "#facc15", // star ratings: the fill
  starEdge: "#a16207", // star ratings: the outline (4.92:1 on white, icon only)

  // Text, lines and backgrounds
  ink: "#0f172a", // body text: 17.1:1 on canvas
  heading: "#0b1f44", // titles: 15.5:1 on canvas
  inkSoft: "#475569", // secondary text and hints: 7.24:1 (6.74:1 on sand)
  line: "#e2e8f0", // hairlines: card edges and dividers (decoration only)
  lineStrong: "#64748b", // edges of things you tap: inputs, chips, secondary buttons (4.55:1 on canvas)
  canvas: "#f8fafc", // every screen's background, under white cards
  placeholder: "#64748b", // 4.76:1 on the white inputs; always "For example: ..."
  focusRing: "#0f172a", // 3dp ring around whatever has keyboard focus
  pressed: "rgba(11, 31, 68, 0.06)", // a light navy tint for pressed rows
  backdrop: "rgba(11, 31, 68, 0.45)",

  // Text on dark surfaces (navy, brand700)
  onDark: "#ffffff",
  onDarkSoft: "#cbd5e1",

  // Status. Never shown by colour alone: always with an icon and words.
  success: "#15803d", // leaf: white on it 5.02:1, icons on successTint 4.57:1
  successTint: "#dcfce7",
  successInk: "#14532d", // text on successTint 8.3:1
  danger: "#b91c1c", // alarm: emergency and errors, white on it 6.47:1
  dangerTint: "#fef2f2",
  dangerInk: "#7f1d1d", // text on dangerTint 9.16:1
  wait: "#713f12", // waiting on someone: text on waitTint 8.07:1
  waitTint: "#fef9c3",
  info: "#1e3a8a", // information and "Accepted": text on infoTint 8.49:1
  infoTint: "#dbeafe",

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
// look) shows as navy, like the website.
export const avatarColors: Record<string, string> = {
  "bg-orange-500": "#0b1f44",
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
  badge: 6, // badges
  input: 10, // buttons, inputs, chips, notices
  card: 14, // cards, tiles, choice rows
  panel: 16, // big panels, the Ask card
  full: 9999, // round marks only (radio choices, counts); buttons use input
  // The website's Tailwind names, kept for the screens that use them.
  lg: 10,
  xl: 14,
  "2xl": 20,
  "3xl": 28,
} as const;

// Plus Jakarta Sans, bundled in assets/fonts and loaded in
// app/_layout.tsx (the website loads the same family). One family name per
// file, so weights are picked by name, never with fontWeight. Titles use
// the extra bold, like the website's headings.
export const fonts = {
  regular: "PlusJakartaSans-Regular",
  semibold: "PlusJakartaSans-SemiBold",
  bold: "PlusJakartaSans-Bold",
  extrabold: "PlusJakartaSans-ExtraBold",
  titleBold: "PlusJakartaSans-Bold",
  title: "PlusJakartaSans-ExtraBold",
} as const;

// The files behind each name, for useFonts in app/_layout.tsx.
export const fontFiles = {
  [fonts.regular]: require("../../assets/fonts/PlusJakartaSans-Regular.ttf"),
  [fonts.semibold]: require("../../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
  [fonts.bold]: require("../../assets/fonts/PlusJakartaSans-Bold.ttf"),
  [fonts.extrabold]: require("../../assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
};

// The type scale in sp at the phone's default text size (it grows with the
// phone's font size setting). Each step carries the regular face, so text
// inputs that use a step directly get Plus Jakarta Sans too.
export const type = {
  xs: { fontSize: 16, lineHeight: 21, fontFamily: fonts.regular }, // tab labels, counters: never below 16sp
  sm: { fontSize: 16, lineHeight: 22, fontFamily: fonts.regular }, // badges, small print
  base: { fontSize: 17, lineHeight: 26, fontFamily: fonts.regular }, // body text, hints, labels
  lg: { fontSize: 18, lineHeight: 24, fontFamily: fonts.regular }, // input text, buttons, row and card titles
  xl: { fontSize: 20, lineHeight: 26, fontFamily: fonts.regular }, // header titles
  "2xl": { fontSize: 23, lineHeight: 30, fontFamily: fonts.regular }, // section titles
  "3xl": { fontSize: 30, lineHeight: 36, fontFamily: fonts.regular }, // screen titles
  "4xl": { fontSize: 36, lineHeight: 42, fontFamily: fonts.regular },
} as const;

export type TextSize = keyof typeof type;

// The weight names screens use. fontFor turns one into a Plus Jakarta Sans
// face; medium has no file of its own and uses semibold.
export const weights = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export type TextWeight = keyof typeof weights;

const titleSizes: TextSize[] = ["2xl", "3xl", "4xl"];

// The Plus Jakarta Sans face for a weight at a size: bold titles (2xl and
// up) use the extra bold.
export function fontFor(weight: TextWeight, size: TextSize = "base") {
  if (weight === "bold") return titleSizes.includes(size) ? fonts.title : fonts.bold;
  if (weight === "medium" || weight === "semibold") return fonts.semibold;
  return fonts.regular;
}

// Tracked in slightly, for headings: -0.02em on titles (2xl and up), like
// the website's, and -0.01em below that.
export function tight(size: TextSize) {
  return (titleSizes.includes(size) ? -0.02 : -0.01) * type[size].fontSize;
}

// Soft navy shadows, used sparingly: cards, menus and floating panels. Old
// Android draws elevation in grey, so whatever has a shadow also has a 1px
// `line` edge.
export const shadows = {
  card: { shadowColor: "#0b1f44", shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  panel: { shadowColor: "#0b1f44", shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  raised: { shadowColor: "#0b1f44", shadowOpacity: 0.18, shadowRadius: 26, shadowOffset: { width: 0, height: 12 }, elevation: 6 },
} as const;

// A soft shadow for things that float (the panel shadow).
export const shadow = shadows.panel;

// The phone's text size setting at which two-column grids become one
// column and side-by-side buttons stack (see useLargeText in the UI kit).
export const largeTextScale = 1.3;

export const theme = { colors, space, radii, type, fonts, weights, gutter, touchTarget, mainTarget, shadow, shadows };
