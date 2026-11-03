import { Suspense } from "react";
import type { Metadata } from "next";
import { site } from "@/lib/config";
import { PageContainer } from "@/components/ui";
import { ProSearch } from "./pro-search";

export const metadata: Metadata = {
  title: `Find a pro for your home in ${site.city}`,
};

export default function ProsPage() {
  return (
    <PageContainer className="pb-16 pt-5 md:pb-24 md:pt-8">
      {/* Like Fresha, the search (in the header) is the heading. */}
      <h1 className="sr-only">Find a business in {site.city}</h1>
      <Suspense
        fallback={
          <div className="mt-16 grid" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-4 border-b border-line py-4">
                <div className="size-22 shrink-0 animate-pulse rounded-badge bg-sand lg:h-21 lg:w-28" />
                <div className="h-6 w-1/2 animate-pulse rounded-badge bg-sand" />
              </div>
            ))}
          </div>
        }
      >
        <ProSearch />
      </Suspense>
    </PageContainer>
  );
}
