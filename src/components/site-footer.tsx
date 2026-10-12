import Link from "next/link";
import { Logo } from "./logo";
import { getService } from "@/lib/data";
import { site } from "@/lib/config";
import { prosHref, requestHref } from "@/lib/urls";

const popular = ["plumbing", "electrical", "domestic-workers", "garden-services", "pool-services", "pest-control"];

// "Electrician" -> "an electrician", "TV installer" -> "a TV installer".
function withArticle(noun: string) {
  const word = /^[A-Z]{2}/.test(noun) ? noun : noun.toLowerCase();
  return `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
}

export function SiteFooter() {
  const services = popular.map((slug) => getService(slug)).filter((s) => s !== undefined);

  return (
    <footer className="mt-auto bg-ink text-white/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo light />
          <p className="max-w-xs text-sm">
            Vetted pros for every home service in {site.city}: repairs, cleaning, domestic workers, gardens, pools and
            more, booked in minutes.
          </p>
        </div>
        <FooterCol title="For homeowners">
          {services.map((s) => (
            <Link key={s.slug} href={prosHref({ service: s.slug })}>
              Find {withArticle(s.pro)}
            </Link>
          ))}
          <Link href="/#services">All services</Link>
          <Link href={requestHref({ urgency: "emergency" })}>Emergency call-out</Link>
          <Link href="/request">Get a quote</Link>
        </FooterCol>
        <FooterCol title="For pros">
          <Link href="/for-pros">Run your business on {site.name}</Link>
          <Link href="/for-pros#pricing">Pricing</Link>
          <Link href="/for-pros#join">Apply to join</Link>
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
