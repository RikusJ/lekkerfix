"use client";

import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button-styles";

type Look = {
  variant?: ButtonVariant;
  size?: ButtonSize; // md 48px, lg 56px (the main action)
  block?: boolean; // full width
  icon?: ReactNode; // after the label (an arrow, a chevron)
  iconStart?: ReactNode; // before the label (only Back and Emergency)
};

// While `loading`, the button keeps its colour and focus, shows a spinner
// and ignores presses, so a form can't be sent twice.
export function Button({
  variant,
  size,
  block,
  icon,
  iconStart,
  loading = false,
  loadingText,
  className,
  children,
  type = "button",
  onClick,
  ...props
}: Look & ComponentProps<"button"> & { loading?: boolean; loadingText?: ReactNode }) {
  return (
    <button
      type={type}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={(e) => {
        if (loading) e.preventDefault();
        else onClick?.(e);
      }}
      className={buttonClass({ variant, size, block, className: `${loading ? "cursor-wait" : ""} ${className ?? ""}` })}
      {...props}
    >
      {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : iconStart}
      {loading && loadingText ? loadingText : children}
      {!loading && icon}
    </button>
  );
}

// A link that looks like a button. mailto:, tel: and outside links get a
// plain <a>.
export function ButtonLink({
  variant,
  size,
  block,
  icon,
  iconStart,
  className,
  children,
  href,
  prefetch,
  replace,
  scroll,
  ...props
}: Look & ComponentProps<typeof Link> & { href: string }) {
  const classes = buttonClass({ variant, size, block, className });
  const content = (
    <>
      {iconStart}
      {children}
      {icon}
    </>
  );
  if (/^(mailto:|tel:|https?:)/.test(href)) {
    return (
      <a href={href} className={classes} {...(props as ComponentProps<"a">)}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} prefetch={prefetch} replace={replace} scroll={scroll} className={classes} {...props}>
      {content}
    </Link>
  );
}
