export function Avatar({ name, color, size = "size-14 text-lg" }: { name: string; color: string; size?: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2);
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${color} ${size}`}>
      {initials}
    </span>
  );
}
