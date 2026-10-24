"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { site } from "@/lib/config";

export default function BusinessError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <DashboardHeading title="Something went wrong" />
      <Notice tone="alarm" role="alert" title="We couldn't finish that">
        Check your internet connection and try again. If it keeps happening, email us at{" "}
        <a href={`mailto:${site.supportEmail}`} className="underline underline-offset-4">
          {site.supportEmail}
        </a>
        .
      </Notice>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={() => retry()} icon={<RotateCw aria-hidden />}>
          Try again
        </Button>
        <ButtonLink href="/business" variant="secondary">
          Go to your overview
        </ButtonLink>
      </div>
    </>
  );
}
