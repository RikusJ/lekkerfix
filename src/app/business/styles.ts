// Class names shared by server and client parts of the business pages.

export const smallButton =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0";

export const buttonTones = {
  plain: "bg-white text-ink ring-1 ring-line hover:ring-ink/30",
  dark: "bg-ink text-white hover:bg-ink/85",
  brand: "bg-brand-500 text-white hover:bg-brand-600",
  danger: "bg-red-600 text-white hover:bg-red-700",
  quiet: "text-ink-soft hover:bg-canvas hover:text-ink",
};
