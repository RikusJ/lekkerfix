"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Siren } from "lucide-react";
import { getTrade, liveTrades, pros, suburbs } from "@/lib/data";
import { ProCard } from "@/components/pro-card";

const sorts = {
  recommended: "Recommended",
  rating: "Highest rated",
  price: "Lowest call-out",
  distance: "Nearest",
} as const;
type Sort = keyof typeof sorts;

export function ProSearch() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const trade = getTrade(params.get("trade"))?.slug;
  const area = params.get("area") ?? "";
  const emergency = params.get("emergency") === "1";
  const sort = (params.get("sort") as Sort) in sorts ? (params.get("sort") as Sort) : "recommended";

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}?${next}`, { scroll: false });
  }

  const results = pros
    .filter((p) => !trade || p.trade === trade)
    .filter((p) => !area || p.serviceAreas.includes(area))
    .filter((p) => !emergency || p.emergency)
    .sort((a, b) => {
      if (sort === "rating") return b.rating - a.rating;
      if (sort === "price") return a.calloutFee - b.calloutFee;
      if (sort === "distance") return a.distanceKm - b.distanceKm;
      return b.rating * Math.log(b.reviewCount) - a.rating * Math.log(a.reviewCount);
    });

  return (
    <div className="mt-8">
      <div className="flex flex-col gap-3 rounded-2xl bg-canvas p-3 lg:flex-row lg:items-center">
        <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-line">
          {[{ slug: "", name: "All" }, ...liveTrades].map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => set("trade", t.slug)}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium ${
                (trade ?? "") === t.slug ? "bg-ink text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
        <select
          aria-label="Suburb"
          value={area}
          onChange={(e) => set("area", e.target.value)}
          className="rounded-xl bg-white px-4 py-2.5 text-sm font-medium ring-1 ring-line"
        >
          <option value="">All suburbs</option>
          {suburbs.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-medium ring-1 ring-line">
          <input
            type="checkbox"
            checked={emergency}
            onChange={(e) => set("emergency", e.target.checked ? "1" : "")}
            className="size-4 accent-red-600"
          />
          <Siren className="size-4 text-red-600" /> Emergency call-outs
        </label>
        <select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => set("sort", e.target.value === "recommended" ? "" : e.target.value)}
          className="rounded-xl bg-white px-4 py-2.5 text-sm font-medium ring-1 ring-line lg:ml-auto"
        >
          {Object.entries(sorts).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <p className="mt-6 text-sm text-ink-soft">
        {results.length} {results.length === 1 ? "pro" : "pros"}
        {area && ` covering ${area}`}
      </p>

      <div className="mt-3 grid gap-4">
        {results.map((p) => (
          <ProCard key={p.slug} pro={p} />
        ))}
      </div>

      {results.length === 0 && (
        <div className="rounded-3xl border border-dashed border-line p-10 text-center">
          <p className="font-semibold">No pros match those filters yet.</p>
          <p className="mt-1 text-sm text-ink-soft">
            Post your job anyway and we&apos;ll find someone who can travel to you.
          </p>
          <Link
            href={`/request${trade ? `?trade=${trade}` : ""}`}
            className="mt-4 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white"
          >
            Post a job
          </Link>
        </div>
      )}
    </div>
  );
}
