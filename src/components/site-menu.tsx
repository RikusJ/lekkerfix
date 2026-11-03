"use client";

import { Suspense, useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, LogOut, Menu, X } from "lucide-react";
import { logOut } from "@/app/auth/actions";
import { useSignedIn } from "./account-link";
import { menuNav } from "./site-links";
import { Button } from "./ui/button";

// The header's "Menu" button and what it opens, like Fresha's: on phones a
// sheet under the header, on wide screens a small panel under the button. A
// short list: "For customers" with Log in or sign up (or My account) first,
// then For businesses on its own, and Log out at the end once signed in. Escape or "Close" shuts it and puts focus back on the button; the
// page behind can't be reached while it is open. Its contents are only
// rendered while it is open, so its links and buttons (Log out) aren't in
// the page the rest of the time.
export function SiteMenu() {
  return (
    <Suspense fallback={<MenuButton open={false} controls="" onClick={() => {}} />}>
      <PhoneMenu />
    </Suspense>
  );
}

function MenuButton({
  open,
  controls,
  onClick,
  ref,
}: {
  open: boolean;
  controls: string;
  onClick: () => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Button
      ref={ref}
      variant="on-dark-outline"
      aria-expanded={open}
      aria-controls={controls || undefined}
      onClick={onClick}
      iconStart={open ? <X aria-hidden /> : <Menu aria-hidden />}
      className="gap-1.5 whitespace-nowrap pl-3 pr-3.5 max-[429px]:gap-1 max-[429px]:pl-2.5 max-[429px]:pr-3"
      data-testid="menu-button"
    >
      {open ? "Close" : "Menu"}
    </Button>
  );
}

function PhoneMenu() {
  const pathname = usePathname();
  const signedIn = useSignedIn();
  const id = useId();
  const sheetId = `site-menu${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [open, setOpen] = useState(false);
  const [openPath, setOpenPath] = useState(pathname);
  const sheetRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Following a link closes the menu.
  if (open && openPath !== pathname) {
    setOpen(false);
    setOpenPath(pathname);
  }
  const shown = open;

  useEffect(() => {
    if (!shown) return;
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const behind = [document.getElementById("main"), ...document.querySelectorAll<HTMLElement>("[data-site-footer]")];
    for (const el of behind) el?.setAttribute("inert", "");
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    // A click outside the panel closes it (on wide screens the page shows
    // around it).
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (sheetRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      for (const el of behind) el?.removeAttribute("inert");
      root.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [shown]);

  function toggle() {
    setOpenPath(pathname);
    setOpen((o) => !o);
  }

  return (
    <>
      <MenuButton ref={buttonRef} open={shown} controls={sheetId} onClick={toggle} />
      <div
        id={sheetId}
        ref={sheetRef}
        hidden={!shown}
        className="focus-on-light absolute inset-x-0 top-full h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain bg-canvas text-ink lg:inset-x-auto lg:right-10 lg:top-[calc(100%-0.5rem)] lg:h-auto lg:max-h-[calc(100dvh-6rem)] lg:w-72 lg:rounded-card lg:border lg:shadow-panel"
      >
        {shown && (
          <nav aria-label="Menu" className="mx-auto max-w-xl px-4 pb-12 pt-4 sm:px-6 lg:px-2 lg:py-3">
            <p className="px-3 pb-1 text-xl font-bold">For customers</p>
            <ul>
              <li>
                <MenuLink href={signedIn ? "/dashboard" : "/login"} onClick={() => setOpen(false)} tone="accent">
                  {signedIn ? "My account" : "Log in or sign up"}
                </MenuLink>
              </li>
              {menuNav.map((link) => (
                <li key={link.href}>
                  <MenuLink href={link.href} onClick={() => setOpen(false)}>
                    {link.label}
                  </MenuLink>
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t border-line pt-2">
              <MenuLink href="/for-pros" onClick={() => setOpen(false)} tone="strong">
                For businesses
                <ArrowRight className="size-5 shrink-0" aria-hidden />
              </MenuLink>
              {signedIn && (
                <form action={logOut}>
                  <Button type="submit" variant="tertiary" block iconStart={<LogOut aria-hidden />} className="mt-1 justify-start! px-3! no-underline! text-ink!">
                    Log out
                  </Button>
                </form>
              )}
            </div>
          </nav>
        )}
      </div>
    </>
  );
}

// The account row stands out in the brand colour, For businesses in bold.
const tones = {
  accent: "font-bold text-brand-700",
  strong: "font-bold text-ink",
  plain: "font-medium text-ink-soft hover:text-ink",
};

function MenuLink({
  href,
  onClick,
  tone = "plain",
  children,
}: {
  href: string;
  onClick: () => void;
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex min-h-12 items-center justify-between gap-3 rounded-input px-3 text-body hover:bg-brand-50 focus-visible:-outline-offset-3 ${tones[tone]}`}
    >
      {children}
    </Link>
  );
}
