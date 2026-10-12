import Link from "next/link";
import { Clock, MapPin, Siren, Zap } from "lucide-react";
import { getService, type Pro } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import { Avatar } from "./avatar";
import { RatingLine } from "./stars";
import { VerifiedBadges } from "./verified-badges";

export function formatKm(km: number) {
  if (km < 1) return "Under 1 km";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;
}

export function replyTime(mins: number) {
  if (mins < 60) return `${mins} min`;
  const hours = Math.round(mins / 30) / 2;
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export function priceNote(pro: Pro) {
  return pro.hourlyRate ? `${pro.priceUnit}, then ${formatMoney(pro.hourlyRate)}/hour` : pro.priceUnit;
}

export function ProCard({ pro, km }: { pro: Pro; km?: number }) {
  const service = getService(pro.service);
  const also = (pro.alsoServices ?? []).map((slug) => getService(slug)?.name).filter(Boolean);

  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 transition hover:border-ink/20 hover:shadow-lg hover:shadow-ink/5 sm:flex-row sm:p-5">
      <div className="flex min-w-0 flex-1 gap-4">
        <Avatar name={pro.name} color={pro.color} />
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            {service && (
              <p className="text-sm font-medium text-brand-600">
                {service.pro}
                {also.length > 0 && <span className="font-normal text-ink-soft"> · Also {also.join(", ")}</span>}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="text-lg font-semibold leading-snug">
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
          </div>
          <p className="text-sm text-ink-soft">
            {pro.name} · {pro.yearsExperience} years experience · {pro.jobsDone} jobs on Fixora
          </p>
          <RatingLine rating={pro.rating} count={pro.reviewCount} />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4 shrink-0" />
              {km !== undefined ? `${pro.base}, ${formatKm(km)} away` : `Based in ${pro.base}`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Zap className="size-4 shrink-0" /> Replies in about {replyTime(pro.responseMins)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4 shrink-0" /> {pro.nextAvailable}
            </span>
          </div>
          <VerifiedBadges pro={pro} compact />
        </div>
      </div>
      <div className="flex shrink-0 flex-row items-end justify-between gap-3 border-t border-line pt-3 sm:w-40 sm:flex-col sm:border-0 sm:pt-0 sm:text-right">
        <div>
          <p className="text-xs text-ink-soft">From</p>
          <p className="text-xl font-semibold">{formatMoney(pro.priceFrom)}</p>
          <p className="text-xs text-ink-soft">{priceNote(pro)}</p>
        </div>
        <span className="shrink-0 text-sm font-medium text-brand-600 group-hover:underline">View profile</span>
      </div>
    </article>
  );
}
