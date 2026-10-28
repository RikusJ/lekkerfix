"use client";

import { Suspense, useEffect, useId, useRef, useState, type Ref } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LogOut, Menu, X } from "lucide-react";
import { logOut } from "@/app/auth/actions";
import { useSignedIn } from "./account-link";
import { menuNav } from "./site-links";
import { Button, ButtonLink } from "./ui/button";
import { SignupChoice } from "./ui/signup-choice";

// The header's "Menu" button and what it opens, like Fresha's: on phones a
// sheet under the header, on wide screens a panel at the right. Big rows
// (Home first), then the two ways to sign up and Log in (or My account and
// Log out). Escape or "Close" shuts it and puts focus back on the button; the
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
      variant="secondary"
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
        className="absolute inset-x-0 top-full h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain border-t border-line bg-canvas lg:inset-x-auto lg:right-10 lg:top-[calc(100%-0.5rem)] lg:h-auto lg:max-h-[calc(100dvh-6rem)] lg:w-[26rem] lg:rounded-card lg:border lg:shadow-panel"
      >
        {shown && (
          <nav aria-label="Menu" className="mx-auto max-w-xl px-4 pb-12 pt-4 sm:px-6 lg:p-4">
            <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
              {menuNav.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-15 items-center justify-between gap-3 px-4 py-3 text-lg font-semibold text-ink hover:bg-brand-50 focus-visible:-outline-offset-3"
                  >
                    {link.label}
                    <ChevronRight className="size-6 shrink-0 text-ink-soft" strokeWidth={2.25} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            {signedIn ? (
              <div className="mt-6 grid gap-3">
                <ButtonLink href="/dashboard" size="lg" block onClick={() => setOpen(false)}>
                  My account
                </ButtonLink>
                <form action={logOut}>
                  <Button type="submit" variant="secondary" size="lg" block iconStart={<LogOut aria-hidden />}>
                    Log out
                  </Button>
                </form>
              </div>
            ) : (
              <div className="mt-6">
                <p className="mb-3 text-lg font-bold">New here? Sign up free</p>
                <SignupChoice variant="menu" />
                <p className="mb-3 mt-6 text-lg font-bold">Already have an account?</p>
                <ButtonLink href="/login" variant="secondary" size="lg" block onClick={() => setOpen(false)}>
                  Log in
                </ButtonLink>
              </div>
            )}
            <p className="mt-6 text-body-sm text-ink-soft">You don&apos;t need an account to book.</p>
          </nav>
        )}
      </div>
    </>
  );
}
