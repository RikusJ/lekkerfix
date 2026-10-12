import Link from "next/link";
import { SearchX } from "lucide-react";

export default function BusinessNotFound() {
  return (
    <section className="rounded-3xl bg-white p-6 ring-1 ring-line sm:p-8">
      <SearchX className="size-8 text-ink-soft" />
      <h1 className="mt-3 text-xl font-semibold">We can&apos;t find that</h1>
      <p className="mt-1 text-ink-soft">
        It may have been deleted, or a request may no longer be open to you. Requests close once the customer books
        someone or cancels.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href="/business/requests" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/85">
          Your requests
        </Link>
        <Link href="/business" className="rounded-full px-5 py-2.5 font-semibold ring-1 ring-line hover:ring-ink/30">
          Overview
        </Link>
      </div>
    </section>
  );
}
