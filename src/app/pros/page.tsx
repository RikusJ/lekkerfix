import { Suspense } from "react";
import type { Metadata } from "next";
import { site } from "@/lib/config";
import { ProSearch } from "./pro-search";

export const metadata: Metadata = {
  title: `Find a pro for your home in ${site.city}`,
};

export default function ProsPage() {
  return (
    // Wider than other pages: the map sits beside the list.
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-5 sm:px-6 md:pb-24 md:pt-8 lg:px-10">
      {/* Like Fresha, the search (in the header) is the heading. */}
      <h1 className="sr-only">Find a business in {site.city}</h1>
      <Suspense
        fallback={
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-[16/10] animate-pulse rounded-[18px] bg-sand" />
            ))}
          </div>
        }
      >
        <ProSearch />
      </Suspense>
    </div>
  );
}
