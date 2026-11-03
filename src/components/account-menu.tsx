"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, CircleUserRound, KeyRound, LogOut, House } from "lucide-react";
import { logOut } from "@/app/auth/actions";
import { buttonClass } from "./ui/button-styles";

const item =
  "flex min-h-12 w-full items-center gap-3 rounded-input px-3 text-left text-[1.0625rem] font-semibold text-ink hover:bg-brand-50 [&_svg]:size-[1.375rem] [&_svg]:shrink-0 [&_svg]:text-ink-soft";

// The dashboard header's "Account" button and its short list: change the
// password, go to the public website, log out. Escape or a tap elsewhere
// closes it.
export function AccountMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = `account-menu${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={box}
      className="relative ml-auto"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={buttonClass({ variant: "on-dark-outline", className: "gap-2 whitespace-nowrap pl-3.5 pr-3" })}
        data-testid="account-menu"
      >
        <CircleUserRound aria-hidden />
        Account
        <ChevronDown className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div
        id={listId}
        hidden={!open}
        className="focus-on-light absolute right-0 top-full z-40 mt-2 w-72 text-ink max-w-[calc(100vw-2rem)] rounded-card border border-line bg-white p-2 shadow-panel"
      >
        <ul>
          <li>
            <Link href="/account/password" className={item} onClick={() => setOpen(false)}>
              <KeyRound aria-hidden /> Change password
            </Link>
          </li>
          <li>
            <Link href="/" className={item} onClick={() => setOpen(false)}>
              <House aria-hidden /> Go to the website
            </Link>
          </li>
          <li className="mt-1 border-t border-line pt-1">
            <form action={logOut}>
              <button type="submit" className={item}>
                <LogOut aria-hidden /> Log out
              </button>
            </form>
          </li>
        </ul>
      </div>
    </div>
  );
}
