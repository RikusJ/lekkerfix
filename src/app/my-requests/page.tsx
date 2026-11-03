import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowRight, Inbox, PartyPopper } from "lucide-react";
import { CustomerShell } from "@/components/customer-shell";
import { DashboardHeading, DashboardLoading } from "@/components/dashboard-shell";
import { ButtonLink, CardLink, EmptyState, JobStatusBadge, Notice } from "@/components/ui";
import { appointmentText } from "@/lib/appointments";
import { getService } from "@/lib/data";
import { estimateText, formatDate } from "@/lib/jobs";
import { requireCustomer } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { customerRequests } from "@/lib/server/jobs";
import { createUserClient } from "@/lib/supabase/server";
import type { Catalog, RequestListItem } from "@/lib/types";
import { ForgetParam } from "./forget-param";

export const metadata: Metadata = { title: "My requests", robots: { index: false } };

// A customer's requests, newest first. Each one opens its own page
// (/jobs/<id>), the same page its private link opens.
export default function MyRequestsPage(props: PageProps<"/my-requests">) {
  return (
    <CustomerShell>
      <DashboardHeading title="My requests" subtitle="Your requests and the businesses you chose, on any device." />
      <ButtonLink
        href="/request"
        size="lg"
        icon={<ArrowRight aria-hidden />}
        className="max-sm:w-full"
        data-testid="my-requests-ask"
      >
        Ask for help
      </ButtonLink>
      <Suspense fallback={<DashboardLoading />}>
        <Requests searchParams={props.searchParams} />
      </Suspense>
    </CustomerShell>
  );
}

async function Requests({ searchParams }: Pick<PageProps<"/my-requests">, "searchParams">) {
  const account = await requireCustomer("/my-requests");
  const [{ welcome }, catalog] = await Promise.all([searchParams, getCatalog()]);
  let requests: RequestListItem[] | null = null;
  try {
    requests = await customerRequests(await createUserClient(), account.id);
  } catch (error) {
    console.error(error);
  }
  const firstName = account.name.split(" ")[0];

  return (
    <div className="mt-8 space-y-6">
      {welcome === "1" && (
        <Notice
          tone="leaf"
          role="status"
          icon={<PartyPopper />}
          title={firstName ? `Welcome to LekkerFix, ${firstName}!` : "Welcome to LekkerFix!"}
        >
          <ForgetParam name="welcome" />
          {requests?.length
            ? "Your account is ready, and your request is saved below. Requests you send while logged in are saved here too."
            : "Your account is ready. When you ask for help while logged in, your request shows up here."}
        </Notice>
      )}

      {!requests ? (
        <Notice tone="alarm" role="alert" title="We couldn't load your requests">
          Refresh the page to try again. Your requests are safe.
        </Notice>
      ) : requests.length ? (
        <section aria-labelledby="my-requests-list">
          <h2 id="my-requests-list" className="sr-only">
            Your requests
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:gap-4">
            {requests.map((request) => (
              <li key={request.id} className="min-w-0">
                <RequestCard request={request} catalog={catalog} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState icon={<Inbox />} title="No requests yet">
          When you ask for help while logged in, your request shows up here.
        </EmptyState>
      )}

      <Notice tone="sand">Sent a request before you had an account? Open its link and press Save to my account.</Notice>
    </div>
  );
}

// "Plumbing", or the slug if the service has since been removed.
function serviceName(catalog: Catalog, slug: string) {
  return getService(catalog, slug)?.name ?? slug;
}

// "3 Oct", with the year only when it isn't this year.
function sentOn(iso: string) {
  const date = formatDate(iso);
  const thisYear = ` ${new Date().getFullYear()}`;
  return date.endsWith(thisYear) ? date.slice(0, -thisYear.length) : date;
}

function RequestCard({ request, catalog }: { request: RequestListItem; catalog: Catalog }) {
  const needsBusiness = request.status === "open" && !request.business;
  return (
    <CardLink href={`/jobs/${request.id}`} data-testid="my-request">
      <span className="heading-3 block [overflow-wrap:anywhere]">{request.title}</span>
      <span className="mt-1 block text-body-sm text-ink-soft">
        Request <span className="price">#{request.number}</span> · {serviceName(catalog, request.service)} · Sent{" "}
        {sentOn(request.createdAt)}
      </span>
      {/* "[Booked] with Mokoena Plumbing" reads as one phrase and wraps like text. */}
      <span className="mt-3 block font-semibold leading-8 [overflow-wrap:anywhere]">
        <JobStatusBadge
          status={request.status}
          hasAppointment={request.startsAt !== null}
          needsBusiness={needsBusiness}
          className="mr-2 align-middle"
        />
        {request.business && request.status !== "cancelled" && <>{request.status === "open" ? "· sent to" : "with"} {request.business}</>}
      </span>
      {request.status === "booked" && request.startsAt && (
        <span className="mt-1 block font-bold">{appointmentText(request.startsAt)}</span>
      )}
      {request.status === "booked" && !request.startsAt && request.estimate && (
        <span className="mt-1 block">
          Estimated: <span className="font-bold">{estimateText(request.estimate)}</span>
        </span>
      )}
      {request.status === "done" && !request.completionConfirmedAt && (
        <span className="mt-1 block font-bold text-brand-700">Marked completed. Please confirm or report a problem.</span>
      )}
    </CardLink>
  );
}
