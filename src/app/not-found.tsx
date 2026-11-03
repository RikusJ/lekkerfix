import { ArrowRight, MapPinOff } from "lucide-react";
import { site } from "@/lib/config";
import { helpHref } from "@/components/site-links";
import { ButtonLink, PageContainer } from "@/components/ui";

export default function NotFound() {
  return (
    <PageContainer width="text" className="py-16 text-center md:py-24">
      <span className="mx-auto grid size-16 place-items-center rounded-card bg-brand-100 text-brand-700" aria-hidden>
        <MapPinOff className="size-8" />
      </span>
      <p className="mt-6 text-body-sm font-bold text-brand-700">Page not found</p>
      <h1 className="heading-1 mt-2">We couldn&apos;t find that page</h1>
      <p className="lead mx-auto mt-4 max-w-[30em] text-ink-soft">
        The link may be old or incomplete, or the business may no longer be listed. You can still ask for help, or start
        again from the home page.
      </p>
      <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <ButtonLink href="/request" size="lg" icon={<ArrowRight aria-hidden />}>
          Ask for help
        </ButtonLink>
        <ButtonLink href="/" variant="secondary" size="lg">
          Go to the home page
        </ButtonLink>
      </div>
      <p className="mt-8 text-ink-soft">
        Looking for something else? Email us at{" "}
        <a href={helpHref} className="link inline-flex min-h-11 items-center">
          {site.supportEmail}
        </a>
      </p>
    </PageContainer>
  );
}
