import { Suspense } from "react";
import type { Metadata } from "next";
import { JobView } from "./job-view";

export const metadata: Metadata = {
  title: "Your job",
};

export default function JobPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white" />}>
          <JobView />
        </Suspense>
      </div>
    </div>
  );
}
