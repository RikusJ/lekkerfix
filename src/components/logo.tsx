import Link from "next/link";
import { Wrench } from "lucide-react";
import { site } from "@/lib/config";

// The orange square with a wrench and the name. compact keeps only the
// square on phones (the name is still read out).
export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="flex min-h-12 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-input max-[379px]:gap-2">
      <span
        className="grid size-9 place-items-center rounded-[11px] bg-brand-500 text-white max-[379px]:size-8 max-[379px]:rounded-[10px] lg:size-10 lg:rounded-xl"
        aria-hidden
      >
        <Wrench className="size-5 lg:size-[1.375rem]" strokeWidth={2.5} />
      </span>
      <span
        className={`text-[1.3125rem] font-extrabold leading-none tracking-[-0.02em] max-[379px]:text-[1.1875rem] lg:text-[1.4375rem] ${
          light ? "text-on-dark" : "text-ink"
        } ${compact ? "max-sm:sr-only" : ""}`}
      >
        {site.name}
      </span>
    </Link>
  );
}
