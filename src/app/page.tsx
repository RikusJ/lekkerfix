import Link from "next/link";
import Form from "next/form";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  CreditCard,
  FileText,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Siren,
  Star,
  Truck,
} from "lucide-react";
import { liveTrades, pros, suburbs, trades } from "@/lib/data";
import { formatMoney, site } from "@/lib/config";
import { TradeIcon } from "@/components/trade-icon";
import { ProCard } from "@/components/pro-card";
import { Avatar } from "@/components/avatar";

export default function Home() {
  const topPros = [...pros].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount).slice(0, 3);
  const popularJobs = liveTrades.flatMap((t) => t.fixedJobs.slice(0, 2).map((j) => ({ ...j, trade: t })));

  return (
    <>
      <Hero />

      <section className="mx-auto max-w-6xl px-4 py-16">
        <SectionHeading title="What needs fixing?" subtitle={`Plumbers and electricians are live in ${site.city}. More trades are on the way.`} />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {trades.map((t) =>
            t.live ? (
              <Link
                key={t.slug}
                href={`/request?trade=${t.slug}`}
                className="group flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-lg hover:shadow-brand-500/10"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-500 group-hover:text-white">
                  <TradeIcon trade={t.slug} className="size-5" />
                </span>
                <span className="font-semibold">{t.name}</span>
                <span className="text-xs text-ink-soft">{t.blurb}</span>
              </Link>
            ) : (
              <div key={t.slug} className="flex flex-col gap-3 rounded-2xl border border-dashed border-line p-4 text-ink-soft">
                <span className="grid size-11 place-items-center rounded-xl bg-canvas">
                  <TradeIcon trade={t.slug} className="size-5" />
                </span>
                <span className="font-semibold">{t.name}</span>
                <span className="text-xs">Coming soon</span>
              </div>
            ),
          )}
        </div>
      </section>

      <section className="bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <SectionHeading title="How it works" subtitle="From something broken to sorted, without phoning around." />
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Camera, title: "Tell us what's wrong", text: "Pick the problem, add a few photos and your address. Two minutes, tops." },
              { icon: FileText, title: "Book or get quotes", text: "Common jobs have a fixed price you can book straight away. For anything else, local pros send quotes." },
              { icon: Truck, title: "Track your pro", text: "See who is coming, when they will arrive, and message them in the app." },
              { icon: CreditCard, title: "Pay when it's done", text: "Your payment is held safely and released once the job is finished. Then leave a review." },
            ].map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative rounded-2xl bg-white p-6">
                <span className="absolute right-5 top-5 text-4xl font-bold text-line">{i + 1}</span>
                <Icon className="size-6 text-brand-600" />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading title="Fixed-price jobs" subtitle="No quote needed. The price includes the call-out." />
          <Link href="/request" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
            Something else? Get a quote <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {popularJobs.map((job) => (
            <Link
              key={job.id}
              href={`/request?trade=${job.trade.slug}&job=${job.id}`}
              className="flex items-center gap-4 rounded-2xl border border-line p-4 transition hover:border-ink/25"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-canvas">
                <TradeIcon trade={job.trade.slug} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{job.name}</span>
                <span className="block text-sm text-ink-soft">{job.duration}</span>
              </span>
              <span className="text-right">
                <span className="block font-semibold">{formatMoney(job.price)}</span>
                <span className="text-xs text-brand-600">Book</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section id="trust" className="scroll-mt-20 bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-500">Trust comes first</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Only checked, licensed pros get through the door.
            </h2>
            <p className="mt-4 text-white/70">
              You are letting someone into your home. Every pro on {site.name} is checked before they can take a job,
              and checked again every year.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: BadgeCheck, title: "Licence checked", text: "Trade registration verified against the official register." },
              { icon: ShieldCheck, title: "Insured", text: "Public liability cover confirmed before the first job." },
              { icon: Star, title: "Real reviews only", text: "Only customers with a completed, paid job can leave a review." },
              { icon: CreditCard, title: "Payment protection", text: "Money is held until the job is done. Problems? We step in." },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <Icon className="size-6 text-brand-500" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-white/65">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading title={`Top-rated pros in ${site.city}`} subtitle="Rated by neighbours who booked them." />
          <Link href="/pros" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
            See all pros <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-8 grid gap-4">
          {topPros.map((p) => (
            <ProCard key={p.slug} pro={p} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-500 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Are you a plumber or electrician?</h2>
            <p className="mt-2 max-w-xl text-white/85">
              Quotes, bookings, invoices and payments in one app. Free to start, and you only pay when we bring you a
              new customer.
            </p>
          </div>
          <Link href="/for-pros" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-brand-700 hover:bg-brand-50">
            Grow your business <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-white">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-ink-soft ring-1 ring-line">
            <span className="size-2 rounded-full bg-emerald-500" />{" "}
            {pros.filter((p) => p.nextAvailable.startsWith("Today")).length} pros available today in {site.city}
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-6xl">
            Something broken? <span className="text-brand-600">Fixed today.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-ink-soft">
            Book a vetted plumber or electrician near you. Fixed prices for common jobs, quotes for the rest, and
            emergency call-outs around the clock.
          </p>

          <Form
            action="/pros"
            className="mt-8 flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl shadow-ink/5 ring-1 ring-line sm:flex-row"
          >
            <label className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 hover:bg-canvas">
              <Search className="size-5 shrink-0 text-ink-soft" />
              <span className="sr-only">Trade</span>
              <select name="trade" defaultValue="plumbing" className="w-full bg-transparent py-1 font-medium outline-none">
                {liveTrades.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.pro}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 hover:bg-canvas sm:border-l sm:border-line">
              <MapPin className="size-5 shrink-0 text-ink-soft" />
              <span className="sr-only">Suburb</span>
              <select name="area" defaultValue="" className="w-full bg-transparent py-1 font-medium outline-none">
                <option value="">Any suburb</option>
                {suburbs.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <button className="rounded-xl bg-ink px-6 py-3 font-semibold text-white hover:bg-ink/85">Find a pro</button>
          </Form>

          <Link
            href="/request?urgency=emergency"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700"
          >
            <Siren className="size-4" /> Emergency? Get someone out now
          </Link>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  const pro = pros[0];
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden>
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-brand-200/40 blur-2xl" />
      <div className="rounded-3xl bg-white p-5 pb-12 shadow-2xl shadow-ink/10 ring-1 ring-line sm:pb-14">
        <div className="flex items-center justify-between text-xs text-ink-soft">
          <span>Job #4821 · Rondebosch</span>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">On the way</span>
        </div>
        <h3 className="mt-3 text-lg font-semibold">Geyser leaking through ceiling</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["bg-sky-100", "bg-slate-200", "bg-amber-100"].map((c, i) => (
            <div key={c} className={`grid aspect-square place-items-center rounded-xl ${c}`}>
              <Camera className="size-5 text-ink/30" />
              <span className="sr-only">Photo {i + 1}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-canvas p-3">
          <Avatar name={pro.name} color={pro.color} size="size-10 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{pro.name}</p>
            <p className="text-xs text-ink-soft">Arriving 14:20 · 3.2 km away</p>
          </div>
          <MessageSquare className="size-5 text-ink-soft" />
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-canvas">
          <div className="h-full w-2/3 rounded-full bg-brand-500" />
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-ink-soft">
          <span>Requested</span>
          <span>Quote accepted</span>
          <span className="font-medium text-ink">On the way</span>
          <span>Done</span>
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 hidden rounded-2xl bg-white p-3 shadow-xl ring-1 ring-line sm:block">
        <p className="flex items-center gap-1 text-sm font-semibold">
          <Star className="size-4 fill-amber-400 text-amber-400" /> 4.9 from 214 jobs
        </p>
        <p className="text-xs text-ink-soft">PIRB registered · Insured</p>
      </div>
    </div>
  );
}

function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
    </div>
  );
}
