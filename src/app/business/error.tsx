"use client";

import { useEffect } from "react";
import { CircleAlert, RotateCw } from "lucide-react";

export default function BusinessError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="rounded-3xl bg-white p-6 ring-1 ring-line sm:p-8" role="alert">
      <CircleAlert className="size-8 text-red-600" />
      <h1 className="mt-3 text-xl font-semibold">Something went wrong</h1>
      <p className="mt-1 text-ink-soft">
        We couldn&apos;t finish that. Check your connection and try again. If it keeps happening, let us know.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white hover:bg-ink/85"
      >
        <RotateCw className="size-4" /> Try again
      </button>
    </section>
  );
}
