import Link from "next/link";
import { Logo } from "./logo";
import { liveTrades } from "@/lib/data";
import { site } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-white/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo light />
          <p className="max-w-xs text-sm">
            Vetted plumbers and electricians in {site.city}, booked in minutes.
          </p>
        </div>
        <FooterCol title="For homeowners">
          {liveTrades.map((t) => (
            <Link key={t.slug} href={`/pros?trade=${t.slug}`}>
              Find {/^[aeiou]/i.test(t.pro) ? "an" : "a"} {t.pro.toLowerCase()}
            </Link>
          ))}
          <Link href="/request?urgency=emergency">Emergency call-out</Link>
          <Link href="/request">Get a quote</Link>
        </FooterCol>
        <FooterCol title="For tradespeople">
          <Link href="/for-pros">Run your business on {site.name}</Link>
          <Link href="/for-pros#pricing">Pricing</Link>
          <Link href="/for-pros#join">Join the waitlist</Link>
        </FooterCol>
        <FooterCol title="Company">
          <Link href="/#trust">How we vet pros</Link>
          <a href={`mailto:${site.supportEmail}`}>Contact us</a>
        </FooterCol>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs">
          © 2026 {site.name}. Prototype: pros, prices and reviews shown are sample data.
        </p>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-white">{title}</h3>
      <div className="flex flex-col gap-2 text-sm [&_a:hover]:text-white">{children}</div>
    </div>
  );
}
