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
    <PageContainer className="pb-16 pt-8 md:pb-24 md:pt-14">
      <h1 className="heading-1">Find a pro in {site.city}</h1>
      <p className="lead mt-3 max-w-[34em] text-ink-soft">
        Repairs, cleaning, domestic workers, gardens and more. Every business is checked by our team before it&apos;s
        listed.
      </p>
      <Suspense
        fallback={
          <div className="mt-8 space-y-4" aria-hidden>
            <div className="h-64 animate-pulse rounded-panel bg-sand sm:h-36" />
            <div className="h-12 animate-pulse rounded-input bg-sand" />
            <div className="h-56 animate-pulse rounded-card bg-sand" />
          </div>
        }
      >
        <ProSearch />
      </Suspense>
    </PageContainer>
  );
}
