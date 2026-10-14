// Colours, spacing, corners and type matching the website (Tailwind 4, see
// src/app/globals.css). Tailwind's colours are written in oklch; the hex
// values here are what browsers show for them.

export const colors = {
  white: "#ffffff",
  black: "#000000",
  transparent: "transparent",

  // Brand (--color-brand-*)
  brand50: "#fff4ed",
  brand100: "#ffe6d4",
  brand200: "#ffc9a8",
  brand500: "#f26b1d",
  brand600: "#dc5510",
  brand700: "#b44210",

  // Text, lines and backgrounds
  ink: "#121826",
  inkSoft: "#4b5565",
  line: "#e6e8ec",
  canvas: "#f7f7f5",
  placeholder: "rgba(75, 85, 101, 0.6)", // ink-soft/60
  focusRing: "rgba(242, 107, 29, 0.15)", // brand-500/15
  pressed: "rgba(18, 24, 38, 0.06)", // a light ink tint for pressed rows
  backdrop: "rgba(18, 24, 38, 0.4)",

  // Tailwind's palette, as used on the website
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
// (src/lib/server/businesses.ts) and its hex.
export const avatarColors: Record<string, string> = {
  "bg-orange-500": "#ff6900",
  "bg-sky-600": "#0084d1",
  "bg-emerald-600": "#009966",
  "bg-violet-600": "#7f22fe",
  "bg-rose-600": "#ec003f",
  "bg-amber-600": "#e17100",
  "bg-teal-600": "#009689",
  "bg-indigo-600": "#4f39f6",
};

export function avatarColor(tailwindClass: string | null | undefined) {
  return (tailwindClass && avatarColors[tailwindClass]) || colors.brand500;
}

// Tailwind's spacing scale: space[4] is p-4 (16px).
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

// The smallest comfortable touch target.
export const touchTarget = 44;

export const radii = {
  sm: 4,
  md: 6,
  lg: 8, // rounded-lg
  xl: 12, // rounded-xl: inputs
  "2xl": 16, // rounded-2xl: cards, notices
  "3xl": 24, // rounded-3xl: big panels
  full: 9999, // buttons, chips, badges
} as const;

// Tailwind's text sizes with their line heights.
export const type = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  base: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 28 },
  xl: { fontSize: 20, lineHeight: 28 },
  "2xl": { fontSize: 24, lineHeight: 32 },
  "3xl": { fontSize: 30, lineHeight: 36 },
  "4xl": { fontSize: 36, lineHeight: 40 },
} as const;

export type TextSize = keyof typeof type;

export const weights = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export type TextWeight = keyof typeof weights;

// tracking-tight (-0.025em), for headings.
export function tight(size: TextSize) {
  return -0.025 * type[size].fontSize;
}

// A soft shadow for things that float, like the website's shadow-ink/5.
export const shadow = {
  shadowColor: colors.ink,
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;

export const theme = { colors, space, radii, type, weights, gutter, touchTarget, shadow };
