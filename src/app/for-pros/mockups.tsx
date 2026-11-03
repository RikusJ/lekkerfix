import type { ReactNode } from "react";
import { CalendarClock, Hourglass, IdCard, MapPin, ShieldCheck, Tag } from "lucide-react";
import { formatMoney } from "@/lib/config";
import { RatingLine } from "@/components/rating";
import { Badge } from "@/components/ui";

// Examples for the For businesses page, at real size and in the real styles,
// so a business sees what it will get and what customers will see. The names
// and prices are made up, so each is marked "Example". Screen readers skip
// them: the words beside each example say the same.

function Example({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div aria-hidden className={`relative rounded-card border border-line bg-white text-left text-ink shadow-hero ${className}`}>
      <Badge tone="example" className="absolute right-4 top-4">
        Example
      </Badge>
      {children}
    </div>
  );
}

// A new request, the way it arrives on a business's phone.
export function RequestExample() {
  return (
    <Example className="p-5 sm:p-6">
      <Badge tone="wait" icon={<Hourglass />}>
        Waiting for your answer
      </Badge>
      <p className="mt-4 text-body-sm font-semibold text-ink-soft">Plumbing</p>
      <p className="heading-3 mt-0.5">Burst geyser</p>
      <ul className="mt-3 space-y-1.5">
        <li className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-5 shrink-0 text-ink-soft" />
          Claremont, 2.1 km away
        </li>
        <li className="flex items-start gap-2">
          <CalendarClock className="mt-0.5 size-5 shrink-0 text-ink-soft" />
          Today, morning
        </li>
        <li className="flex items-start gap-2">
          <Tag className="mt-0.5 size-5 shrink-0 text-ink-soft" />
          <span>
            Chosen from your services: <span className="font-semibold">Geyser repair</span>,{" "}
            <span className="price font-semibold">from {formatMoney(650)}</span>
          </span>
        </li>
      </ul>
      <p className="mt-4 border-l-4 border-line pl-3 text-ink-soft">
        Water is coming through the ceiling under the geyser. The mains are off.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <span className="inline-flex min-h-12 items-center rounded-input bg-brand-600 px-4 font-bold text-white">
          Accept with an estimate
        </span>
        <span className="inline-flex min-h-12 items-center rounded-input border-[1.5px] border-control px-4 font-bold">
          I can&apos;t take it
        </span>
      </div>
    </Example>
  );
}

const exampleServices = [
  { name: "Fix a leaking tap", price: formatMoney(450) },
  { name: "Unblock a drain", price: formatMoney(550) },
  { name: "Geyser replacement", price: `from ${formatMoney(6500)}` },
];

// A business page the way customers compare it: checks, then prices.
export function ProfileExample() {
  return (
    <Example className="p-5 sm:p-6">
      <div className="flex items-center gap-3 pr-24">
        <span className="grid size-12 shrink-0 place-items-center rounded-card bg-brand-700 text-lg font-extrabold text-white">SP</span>
        <p className="min-w-0 leading-snug">
          <span className="block text-lg font-bold">Sipho&apos;s Plumbing</span>
          <span className="block text-body-sm text-ink-soft">Plumber in Claremont</span>
        </p>
      </div>
      <RatingLine rating={{ average: 4.9, count: 38 }} className="mt-3" />
      <p className="mt-5 font-bold">What we checked</p>
      <ul className="mt-1 divide-y divide-line">
        {[
          { icon: IdCard, label: "ID verified" },
          { icon: ShieldCheck, label: "Insured" },
        ].map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-3 py-2">
            <Icon className="size-5 shrink-0 text-brass" strokeWidth={2.25} />
            {label}
          </li>
        ))}
      </ul>
      <p className="mt-5 font-bold">Services</p>
      <ul className="mt-1">
        {exampleServices.map((s) => (
          <li key={s.name} className="flex items-baseline gap-2 border-b border-line py-2.5 last:border-0">
            <span>{s.name}</span>
            <span className="min-w-6 flex-1 translate-y-[-0.3em] border-b-2 border-dotted border-control" />
            <span className="price font-bold">{s.price}</span>
          </li>
        ))}
      </ul>
    </Example>
  );
}
