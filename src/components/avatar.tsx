// Businesses keep the colour they were given (lib/server/businesses.ts), but
// white initials need a darker shade to stay readable (4.5:1 or more), so
// each is shown one or two steps darker. Listed in full so Tailwind keeps them.
// The default colour (orange-500, from the old look) shows as slate.
const readable: Record<string, string> = {
  "bg-orange-500": "bg-cocoa",
  "bg-sky-600": "bg-sky-700",
  "bg-emerald-600": "bg-emerald-700",
  "bg-violet-600": "bg-violet-700",
  "bg-rose-600": "bg-rose-700",
  "bg-amber-600": "bg-amber-700",
  "bg-teal-600": "bg-teal-700",
  "bg-indigo-600": "bg-indigo-700",
};

// A business's logo when it has one, otherwise its initials on its colour.
// Square with small corners, like a trade's stamp; people are never shown.
export function Avatar({
  name,
  color,
  logo,
  size = "size-14 text-lg",
}: {
  name: string;
  color: string;
  logo?: string | null;
  size?: string;
}) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} alt="" className={`shrink-0 rounded-card border border-line bg-white object-cover ${size}`} />
    );
  }
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-card font-bold text-white ${readable[color] ?? color} ${size}`}
      aria-hidden
    >
      {initials}
    </span>
  );
}
