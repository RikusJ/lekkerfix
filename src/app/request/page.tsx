import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getAccount } from "@/lib/server/auth";
import { customerPrefill } from "@/lib/server/customers";
import { PageContainer } from "@/components/ui";
import { RequestWizard } from "./request-wizard";

export const metadata: Metadata = {
  title: "Ask for help",
};

// A focused flow, so it gets the slim footer (data-slim-footer).
export default function RequestPage() {
  return (
    <div data-slim-footer>
      <PageContainer width="text" className="py-6 sm:py-14">
        <Suspense fallback={<WizardSkeleton />}>
          <Wizard />
        </Suspense>
      </PageContainer>
    </div>
  );
}

// A signed-in customer's saved details fill in the form; everyone else
// starts with it empty and sends the request as a guest.
async function Wizard() {
  await connection();
  const customer = customerPrefill(await getAccount());
  return <RequestWizard customer={customer} />;
}

function WizardSkeleton() {
  return (
    <div className="space-y-6 sm:rounded-panel sm:border sm:border-line sm:bg-white sm:p-8" aria-hidden>
      <div className="h-5 w-40 animate-pulse rounded-badge bg-sand" />
      <div className="h-9 w-3/4 animate-pulse rounded-badge bg-sand" />
      <div className="h-14 animate-pulse rounded-input bg-sand" />
      <div className="grid gap-2 min-[30rem]:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-input bg-sand" />
        ))}
      </div>
    </div>
  );
}
