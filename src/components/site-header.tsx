import Link from "next/link";
import { Search } from "lucide-react";
import { AccountLink } from "./account-link";
import { Logo } from "./logo";

// On a 360px phone the logo, two icon links and "Get help now" only just
// fit, so the gaps and the button's padding are smaller below sm.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4">
        <Logo />
        <nav className="flex items-center text-sm font-medium sm:gap-2">
          <Link
            href="/pros"
            aria-label="Find a pro"
            className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-canvas hover:text-ink sm:hidden"
          >
            <Search className="size-5" />
          </Link>
          <Link href="/pros" className="hidden rounded-full px-3 py-2 text-ink-soft hover:text-ink sm:block">
            Find a pro
          </Link>
          <Link href="/for-pros" className="hidden rounded-full px-3 py-2 text-ink-soft hover:text-ink md:block">
            For pros
          </Link>
          <AccountLink />
          <Link
            href="/request"
            className="rounded-full bg-ink px-3 py-2 text-white transition hover:bg-ink/85 sm:px-4"
          >
            Get help now
          </Link>
        </nav>
      </div>
    </header>
  );
}
