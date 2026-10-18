import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAccount, homeFor } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Dashboard" };

// The header's account link points here; it sends people to the right
// place for their account (see homeFor): admins to /admin, customers to
// /my-requests and businesses to /business.
export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-6xl animate-pulse px-4 py-10" />}>
      <Send />
    </Suspense>
  );
}

async function Send() {
  const account = await getAccount();
  redirect(account ? homeFor(account) : "/login");
  return null;
}
