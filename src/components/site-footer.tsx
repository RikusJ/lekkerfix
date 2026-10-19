import Link from "next/link";
import { Logo } from "./logo";
import { emergencyHref, helpHref } from "./site-links";
import { signupPaths } from "./ui/signup-choice";
import { site } from "@/lib/config";

// The full footer, and the slim one that log in and sign up pages get
// instead (globals.css swaps them when an AuthShell is on the page).
export function SiteFooter() {
  return (
    <>
      <footer data-public-chrome data-site-footer="full" className="mt-auto bg-cocoa text-on-dark-soft focus-on-dark">
        <div className="mx-auto w-full max-w-[1200px] px-4 pb-8 pt-14 sm:px-6 lg:px-10 lg:pt-16">
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] lg:gap-10">
            <div className="col-span-2 lg:col-span-1">
              <Logo light />
              <p className="mt-3 max-w-[22em] text-body-sm">
                Checked local help for every home service in {site.city}. Questions? Email{" "}
                <a href={helpHref} className="inline-flex min-h-11 items-center font-bold text-on-dark underline underline-offset-4">
                  {site.supportEmail}
                </a>
              </p>
            </div>
            <FooterCol title="For customers">
              <FooterLink href="/request">Ask for help</FooterLink>
              <FooterLink href="/pros">Find a pro</FooterLink>
              <FooterLink href="/#services">All services</FooterLink>
              <FooterLink href={emergencyHref}>Emergency help</FooterLink>
              <FooterLink href={signupPaths.customer.href}>{signupPaths.customer.title}</FooterLink>
            </FooterCol>
            <FooterCol title="For businesses">
              <FooterLink href={signupPaths.business.href}>{signupPaths.business.title}</FooterLink>
              <FooterLink href="/for-pros">How it works for businesses</FooterLink>
              <FooterLink href="/login">Log in</FooterLink>
            </FooterCol>
            <FooterCol title={site.name}>
              <FooterLink href="/#trust">How we check businesses</FooterLink>
              <FooterLink href={helpHref}>Help and contact</FooterLink>
              <FooterLink href="/privacy">Privacy policy</FooterLink>
            </FooterCol>
          </div>
          <p className="mt-10 border-t border-on-dark/15 pt-6 text-badge">© 2026 {site.name}</p>
        </div>
      </footer>
      <footer data-public-chrome data-site-footer="slim" className="mt-auto hidden bg-cocoa text-on-dark-soft focus-on-dark">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-5 text-body-sm sm:px-6 lg:px-10">
          <p className="py-2.5">© 2026 {site.name}</p>
          <a href={helpHref} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-on-dark">
            Help and contact
          </a>
          <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-on-dark">
            Privacy policy
          </Link>
        </div>
      </footer>
    </>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h2 className="mb-2 text-lg font-bold text-on-dark">{title}</h2>
      <ul>{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  const className = "flex min-h-12 items-center py-1.5 text-body-sm leading-snug hover:text-on-dark hover:underline lg:min-h-11";
  return (
    <li>
      {href.startsWith("mailto:") ? (
        <a href={href} className={className}>
          {children}
        </a>
      ) : (
        <Link href={href} className={className}>
          {children}
        </Link>
      )}
    </li>
  );
}
