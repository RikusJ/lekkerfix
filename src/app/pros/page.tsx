import { Suspense } from "react";
import type { Metadata } from "next";
import { site } from "@/lib/config";
import { ProSearch } from "./pro-search";

export const metadata: Metadata = {
  title: `Plumbers and electricians in ${site.city}`,
};

export default function ProsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Find a pro in {site.city}</h1>
      <p className="mt-2 text-ink-soft">Every pro is licence-checked, insured and ID-verified.</p>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-3xl bg-canvas" />}>
        <ProSearch />
      </Suspense>
    </div>
  );
}
