import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Panel } from "@/components/dashboard-shell";
import { ServiceIcon } from "@/components/service-icon";
import { getServiceDetail } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { deleteService } from "../../actions";
import { ConfirmForm } from "../../forms";
import { ActiveBadge, BackLink, Notice, one, PanelTitle, type SearchParams } from "../../ui";
import { ServiceForm } from "../service-form";

export const metadata: Metadata = { title: "Service · Admin" };

export default async function AdminServicePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  await requireAdmin(`/admin/services/${slug}`);
  const [detail, query] = await Promise.all([getServiceDetail(slug), searchParams]);
  if (!detail) notFound();
  const { service, use } = detail;
  const inUse = use.businesses + use.listings + use.requests > 0;

  return (
    <>
      <BackLink href="/admin/services">All services</BackLink>
      <header className="mb-6 flex items-start gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <ServiceIcon icon={service.icon} className="size-7" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
              {service.name}
            </h1>
            <ActiveBadge active={service.active} />
          </div>
          <p className="mt-1 text-ink-soft">
            Main service of {use.businesses} {use.businesses === 1 ? "business" : "businesses"} · {use.listings}{" "}
            {use.listings === 1 ? "listing" : "listings"} · {use.requests} {use.requests === 1 ? "request" : "requests"}
          </p>
        </div>
      </header>
      {one(query.notice) === "added" && (
        <Notice>{service.active ? "Service added. It's on the site now." : "Service added. It's hidden until you show it."}</Notice>
      )}

      <div className="space-y-6">
        <Panel>
          <ServiceForm key={service.slug} service={service} />
        </Panel>

        <Panel>
          <PanelTitle>Delete service</PanelTitle>
          {inUse ? (
            <p className="text-sm text-ink-soft">
              Businesses, listings or requests use this service, so it can&apos;t be deleted. Untick &ldquo;Show on the
              site&rdquo; above to hide it instead.
            </p>
          ) : (
            <>
              <p className="mb-4 text-sm text-ink-soft">Nothing uses this service yet, so it can be deleted.</p>
              <ConfirmForm
                action={deleteService}
                fields={{ slug: service.slug }}
                label="Delete service"
                confirmLabel="Yes, delete it"
                pendingText="Deleting…"
                warning={<p className="font-semibold">Delete {service.name} for good?</p>}
              />
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
