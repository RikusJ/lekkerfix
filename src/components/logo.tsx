import Link from "next/link";
import { Wrench } from "lucide-react";
import { site } from "@/lib/config";

// The mark (a yellow wrench on a navy square, the same as the app icon and
// favicon) and the name. On navy (light) the square turns yellow and the
// wrench navy. compact keeps only the square on phones (the name is
// still read out).
export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="flex min-h-12 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-input max-[379px]:gap-2">
      <span
        className={`grid size-9 place-items-center rounded-input max-[379px]:size-8 lg:size-10 ${
          light ? "bg-sun text-navy" : "bg-navy text-sun"
        }`}
        aria-hidden
      >
        <Wrench className="size-5 lg:size-[1.375rem]" strokeWidth={2.5} />
      </span>
      <span
        className={`text-[1.3125rem] font-extrabold leading-none tracking-[-0.025em] max-[379px]:text-[1.1875rem] lg:text-[1.4375rem] ${
          light ? "text-on-dark" : "text-heading"
        } ${compact ? "max-sm:sr-only" : ""}`}
      >
        {site.name}
      </span>
    </Link>
  );
}
