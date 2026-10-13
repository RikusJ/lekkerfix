import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getCatalog } from "@/lib/server/catalog";
import { getCustomerJob } from "@/lib/server/jobs";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { JobView } from "./job-view";

export const metadata: Metadata = {
  title: "Your request",
  // The link is private to the customer who made the request.
  robots: { index: false, follow: false },
};

export default function JobPage(props: PageProps<"/jobs/[id]">) {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white" />}>
          <Job params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Job({ params, searchParams }: Pick<PageProps<"/jobs/[id]">, "params" | "searchParams">) {
  await connection();
  const [{ id }, query, catalog] = await Promise.all([params, searchParams, getCatalog()]);
  const job = isSupabaseConfigured() ? await getCustomerJob(id, catalog) : null;
  if (!job) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-line">
        <h1 className="text-2xl font-semibold">We can&apos;t find that request</h1>
        <p className="mt-2 text-ink-soft">Check that the link is complete. It&apos;s the one shown when you sent your request.</p>
        <Link href="/request" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 font-semibold text-white">
          Start a new request
        </Link>
      </div>
    );
  }
  return <JobView job={job} fresh={query.new === "1"} />;
}
