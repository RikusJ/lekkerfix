import { AccountLink } from "./account-link";
import { Logo } from "./logo";
import { MainNav, SiteMenu } from "./site-menu";

// Desktop: logo, Find a pro, How it works, For businesses, Help, then Log in
// and Sign up. Phones and tablets: logo, Sign up and a Menu button whose
// sheet holds the rest. On phones (below 430px) those three only just fit
// inside the 16px gutters, so the buttons tighten a little; below 380px the
// logo shrinks too and a signed-in "Account" becomes an icon.
export function SiteHeader() {
  return (
    <header data-public-chrome className="sticky top-0 z-30 border-b border-line bg-canvas/95">
      <div className="mx-auto flex min-h-17 w-full max-w-[1200px] items-center gap-2 px-4 max-[379px]:gap-1.5 sm:px-6 lg:min-h-20 lg:gap-4 lg:px-10">
        <Logo />
        <MainNav />
        <div className="ml-auto flex items-center gap-2 max-[429px]:gap-1.5 lg:gap-3">
          <AccountLink />
          <SiteMenu />
        </div>
      </div>
    </header>
  );
}
