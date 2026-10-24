import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui";

// "Back to …" above a page's title: a text button, lined up with the text
// under it.
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <ButtonLink href={href} variant="tertiary" iconStart={<ArrowLeft aria-hidden />} className="-ml-3 mb-3">
      {children}
    </ButtonLink>
  );
}
