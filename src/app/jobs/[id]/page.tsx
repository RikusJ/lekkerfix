import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { SearchX } from "lucide-react";
import { getAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { requestSaveState } from "@/lib/server/customers";
import { getCustomerJob } from "@/lib/server/jobs";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ButtonLink, PageContainer, cardClass } from "@/components/ui";
import { JobView } from "./job-view";

export const metadata: Metadata = {
  title: "Your request",
  // The link is private to the customer who made the request.
  robots: { index: false, follow: false },
};

export default function JobPage(props: PageProps<"/jobs/[id]">) {
  return (
    <div className="min-h-[70vh]">
      <PageContainer width="text" className="py-6 sm:py-14">
        <Suspense fallback={<JobSkeleton />}>
          <Job params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </PageContainer>
    </div>
  );
}

async function Job({ params, searchParams }: Pick<PageProps<"/jobs/[id]">, "params" | "searchParams">) {
  await connection();
  const [{ id }, query, catalog, account] = await Promise.all([params, searchParams, getCatalog(), getAccount()]);
  const [job, saved] = isSupabaseConfigured()
    ? await Promise.all([getCustomerJob(id, catalog), requestSaveState(id, account)])
    : [null, null];
  if (!job) {
    return (
      <div className={cardClass({ padding: "lg", className: "flex flex-col items-center py-10 text-center sm:py-12" })}>
        <span className="grid size-14 place-items-center rounded-full bg-brand-100 text-brand-700 [&_svg]:size-7" aria-hidden>
          <SearchX />
        </span>
        <h1 className="heading-panel mt-4">We can&apos;t find that request</h1>
        <p className="mt-2 max-w-[32em] text-ink-soft">
          Check that the link is complete. It&apos;s the one shown when you sent your request.
        </p>
        <ButtonLink href="/request" className="mt-6">
          Ask for help
        </ButtonLink>
      </div>
    );
  }
  return <JobView job={job} fresh={query.new === "1"} saved={saved} />;
}

function JobSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="h-5 w-48 animate-pulse rounded-badge bg-sand" />
      <div className="h-10 w-3/4 animate-pulse rounded-badge bg-sand" />
      <div className="h-40 animate-pulse rounded-card bg-sand" />
      <div className="h-56 animate-pulse rounded-card bg-sand" />
    </div>
  );
}
