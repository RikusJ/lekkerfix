import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Briefcase, Clock, MapPin, Siren, Zap } from "lucide-react";
import { getPro, getTrade, pros } from "@/lib/data";
import { formatMoney } from "@/lib/config";
import { Avatar } from "@/components/avatar";
import { RatingLine, Stars } from "@/components/stars";
import { VerifiedBadges } from "@/components/verified-badges";

export function generateStaticParams() {
  return pros.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/pros/[slug]">): Promise<Metadata> {
  const pro = getPro((await props.params).slug);
  return { title: pro ? `${pro.business}, ${getTrade(pro.trade)?.pro.toLowerCase()} in ${pro.base}` : "Pro not found" };
}

export default async function ProPage(props: PageProps<"/pros/[slug]">) {
  const pro = getPro((await props.params).slug);
  if (!pro) notFound();
  const trade = getTrade(pro.trade)!;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Link href={`/pros?trade=${trade.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" /> All {trade.pro.toLowerCase()}s
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-10">
          <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar name={pro.name} color={pro.color} size="size-20 text-2xl" />
            <div className="space-y-2">
              <p className="text-sm font-medium text-brand-600">{trade.pro}</p>
              <h1 className="text-3xl font-semibold tracking-tight">{pro.business}</h1>
              <p className="text-ink-soft">
                {pro.name} · based in {pro.base}
              </p>
              <RatingLine rating={pro.rating} count={pro.reviewCount} />
            </div>
          </header>

          <VerifiedBadges pro={pro} />

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat icon={Briefcase} label="Jobs on Fixora" value={String(pro.jobsDone)} />
            <Stat icon={Clock} label="Experience" value={`${pro.yearsExperience} years`} />
            <Stat icon={Zap} label="Usually replies" value={`${pro.responseMins} min`} />
            <Stat icon={MapPin} label="From you" value={`${pro.distanceKm} km`} />
          </dl>

          <section>
            <h2 className="text-xl font-semibold">About</h2>
            <p className="mt-2 text-ink-soft">{pro.bio}</p>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Fixed-price jobs</h2>
            <p className="mt-1 text-sm text-ink-soft">Book these straight away. Call-out included.</p>
            <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
              {trade.fixedJobs.map((j) => (
                <li key={j.id} className="flex items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{j.name}</p>
                    <p className="text-sm text-ink-soft">{j.duration} · {j.includes}</p>
                  </div>
                  <p className="font-semibold">{formatMoney(j.price)}</p>
                  <Link
                    href={`/request?trade=${trade.slug}&job=${j.id}&pro=${pro.slug}`}
                    className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/85"
                  >
                    Book
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Areas covered</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {pro.serviceAreas.map((a) => (
                <li key={a} className="rounded-full bg-canvas px-3 py-1.5 text-sm">
                  {a}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Reviews</h2>
            <p className="mt-1 text-sm text-ink-soft">Only customers who booked and paid through Fixora can review.</p>
            <ul className="mt-4 space-y-4">
              {pro.reviews.map((r) => (
                <li key={r.name + r.date} className="rounded-2xl border border-line p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars rating={r.rating} />
                    <span className="text-xs text-ink-soft">{r.date}</span>
                  </div>
                  <p className="mt-3">{r.text}</p>
                  <p className="mt-3 text-sm text-ink-soft">
                    {r.name}, {r.suburb} · {r.job}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl bg-white p-6 shadow-xl shadow-ink/5 ring-1 ring-line">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm text-ink-soft">Call-out fee</p>
                <p className="text-3xl font-semibold">{formatMoney(pro.calloutFee)}</p>
              </div>
              <p className="text-right text-sm text-ink-soft">
                then <span className="font-semibold text-ink">{formatMoney(pro.hourlyRate)}</span>/hour
              </p>
            </div>
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <Clock className="size-4" /> Next available: {pro.nextAvailable}
            </p>
            <Link
              href={`/request?trade=${trade.slug}&pro=${pro.slug}`}
              className="mt-5 block rounded-full bg-brand-500 px-6 py-3 text-center font-semibold text-white hover:bg-brand-600"
            >
              Request a quote
            </Link>
            {pro.emergency && (
              <Link
                href={`/request?trade=${trade.slug}&pro=${pro.slug}&urgency=emergency`}
                className="mt-2 flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
              >
                <Siren className="size-4" /> Emergency call-out
              </Link>
            )}
            <p className="mt-4 text-center text-xs text-ink-soft">You won&apos;t be charged until you accept a quote.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-2xl bg-canvas p-4">
      <Icon className="size-5 text-ink-soft" />
      <dt className="order-last text-xs text-ink-soft">{label}</dt>
      <dd className="mt-2 text-lg font-semibold">{value}</dd>
    </div>
  );
}
