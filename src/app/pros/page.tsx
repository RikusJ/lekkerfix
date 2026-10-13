import { Suspense } from "react";
import type { Metadata } from "next";
import { site } from "@/lib/config";
import { ProSearch } from "./pro-search";

export const metadata: Metadata = {
  title: `Find a pro for your home in ${site.city}`,
};

export default function ProsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-4xl">Find a pro in {site.city}</h1>
      <p className="mt-2 text-ink-soft">
        Repairs, cleaning, domestic workers, gardens and more. Every business is checked by our team before it&apos;s
        listed.
      </p>
      <Suspense
        fallback={
          <div className="mt-6 space-y-4">
            <div className="h-36 animate-pulse rounded-2xl bg-canvas sm:h-16" />
            <div className="h-10 animate-pulse rounded-full bg-canvas" />
            <div className="h-56 animate-pulse rounded-2xl bg-canvas" />
          </div>
        }
      >
        <ProSearch />
      </Suspense>
    </div>
  );
}
