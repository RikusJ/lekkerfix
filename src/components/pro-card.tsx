import Link from "next/link";
import { Clock, MapPin, Siren, Zap } from "lucide-react";
import type { Pro } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import { Avatar } from "./avatar";
import { RatingLine } from "./stars";
import { VerifiedBadges } from "./verified-badges";

export function ProCard({ pro }: { pro: Pro }) {
  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 transition hover:border-ink/20 hover:shadow-lg hover:shadow-ink/5 sm:flex-row">
      <Avatar name={pro.name} color={pro.color} />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-lg font-semibold">
            <Link href={`/pros/${pro.slug}`} className="after:absolute after:inset-0">
              {pro.business}
            </Link>
          </h3>
          {pro.emergency && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
              <Siren className="size-3.5" />
              Emergency call-outs
            </span>
          )}
        </div>
        <p className="text-sm text-ink-soft">
          {pro.name} · {pro.yearsExperience} years experience · {pro.jobsDone} jobs on Fixora
        </p>
        <RatingLine rating={pro.rating} count={pro.reviewCount} />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-4" /> {pro.base}, {pro.distanceKm} km away
          </span>
          <span className="inline-flex items-center gap-1">
            <Zap className="size-4" /> Replies in about {pro.responseMins} min
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4" /> {pro.nextAvailable}
          </span>
        </div>
        <VerifiedBadges pro={pro} compact />
      </div>
      <div className="flex shrink-0 flex-row items-end justify-between gap-1 border-t border-line pt-3 sm:flex-col sm:border-0 sm:pt-0 sm:text-right">
        <div>
          <p className="text-xs text-ink-soft">Call-out from</p>
          <p className="text-xl font-semibold">{formatMoney(pro.calloutFee)}</p>
          <p className="text-xs text-ink-soft">then {formatMoney(pro.hourlyRate)}/hour</p>
        </div>
        <span className="text-sm font-medium text-brand-600 group-hover:underline">View profile</span>
      </div>
    </article>
  );
}
