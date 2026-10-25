// Businesses keep the colour they were given (lib/server/businesses.ts), but
// white initials need a darker shade to stay readable (4.5:1 or more), so
// each is shown one or two steps darker. Listed in full so Tailwind keeps them.
const readable: Record<string, string> = {
  "bg-orange-500": "bg-orange-700",
  "bg-sky-600": "bg-sky-700",
  "bg-emerald-600": "bg-emerald-700",
  "bg-violet-600": "bg-violet-700",
  "bg-rose-600": "bg-rose-700",
  "bg-amber-600": "bg-amber-700",
  "bg-teal-600": "bg-teal-700",
  "bg-indigo-600": "bg-indigo-700",
};

export function Avatar({ name, color, size = "size-14 text-lg" }: { name: string; color: string; size?: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-bold text-white ${readable[color] ?? color} ${size}`}
      aria-hidden
    >
      {initials}
    </span>
  );
}
