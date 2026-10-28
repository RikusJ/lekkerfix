"use client";

import { Suspense, type ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { readDay, readLocation, readWhen, requestHref, type RequestQuery } from "@/lib/urls";

type Props = Omit<ComponentProps<typeof ButtonLink>, "href"> & { booking: RequestQuery };

// A Book button on a business's page. It carries the suburb and "when" the
// customer searched with, and the day they picked (in this page's address), so booking starts with
// them. The page itself stays static: only the link reads the address.
export function BookLink(props: Props) {
  return (
    <Suspense fallback={<ButtonLink {...props} href={requestHref(props.booking)} />}>
      <WithSearch {...props} />
    </Suspense>
  );
}

function WithSearch({ booking, ...props }: Props) {
  const params = useSearchParams();
  const when = readWhen(params);
  const href = requestHref({
    ...booking,
    location: readLocation(params),
    urgency: booking.urgency ?? (when || undefined),
    day: readDay(params),
  });
  return <ButtonLink {...props} href={href} />;
}
