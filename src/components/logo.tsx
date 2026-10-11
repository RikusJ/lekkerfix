import Link from "next/link";
import { Wrench } from "lucide-react";
import { site } from "@/lib/config";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-white">
        <Wrench className="size-4" strokeWidth={2.5} />
      </span>
      <span className={`text-xl ${light ? "text-white" : "text-ink"}`}>{site.name}</span>
    </Link>
  );
}
