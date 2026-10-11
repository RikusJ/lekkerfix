import { Suspense } from "react";
import type { Metadata } from "next";
import { RequestWizard } from "./request-wizard";

export const metadata: Metadata = {
  title: "Get help",
};

export default function RequestPage() {
  return (
    <div className="bg-canvas">
      <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white" />}>
          <RequestWizard />
        </Suspense>
      </div>
    </div>
  );
}
