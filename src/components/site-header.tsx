import { AccountLink } from "./account-link";
import { HeaderSearch } from "./header-search";
import { Logo } from "./logo";
import { SiteMenu } from "./site-menu";
import { ButtonLink } from "./ui/button";

// Like Fresha's, and it stays at the top while the page scrolls: the logo
// (always back to the home page), the search on every page but the home
// page's own, then For businesses and Menu (My account too, once signed
// in; Log in is in the Menu). The Menu's panel lines up with this row. On
// phones and tablets the search sits on a row of its own under the logo.
// Workbench: a slate bar with white words and outlined buttons; the white
// boxes inside it (the search, the menu) turn the focus ring back to ink.
export function SiteHeader() {
  return (
    <header data-public-chrome className="sticky top-0 z-30 bg-cocoa text-on-dark focus-on-dark">
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-2 px-4 sm:px-6 lg:min-h-20 lg:flex-nowrap lg:gap-x-6 lg:px-10">
        <div className="flex min-h-17 items-center lg:min-h-0">
          <Logo light />
        </div>
        <HeaderSearch />
        <div className="ml-auto flex items-center gap-2 max-[429px]:gap-1.5 lg:shrink-0">
          <AccountLink />
          <ButtonLink href="/for-pros" variant="on-dark-outline" className="whitespace-nowrap max-2xl:hidden" data-testid="header-for-businesses">
            For businesses
          </ButtonLink>
          <SiteMenu />
        </div>
      </div>
    </header>
  );
}
