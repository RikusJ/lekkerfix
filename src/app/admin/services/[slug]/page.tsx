import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Panel } from "@/components/dashboard-shell";
import { ServiceIconDisc } from "@/components/service-icon";
import { Notice } from "@/components/ui";
import { getServiceDetail } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { deleteService } from "../../actions";
import { ConfirmForm } from "../../forms";
import { ActiveBadge, BackLink, one, PanelTitle, type SearchParams } from "../../ui";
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
  // The session read uses the clock, so render at request time first.
  await connection();
  await requireAdmin(`/admin/services/${slug}`);
  const [detail, query] = await Promise.all([getServiceDetail(slug), searchParams]);
  if (!detail) notFound();
  const { service, use } = detail;
  const inUse = use.businesses + use.listings + use.requests > 0;

  return (
    <>
      <BackLink href="/admin/services">Back to all services</BackLink>
      <header className="mb-6 flex items-start gap-4">
        <ServiceIconDisc icon={service.icon} className="size-14 rounded-card" />
        <div className="min-w-0">
          <h1 className="text-[1.75rem] leading-tight font-extrabold [overflow-wrap:anywhere] sm:text-[2rem]">
            {service.name}
          </h1>
          <div className="mt-2">
            <ActiveBadge active={service.active} />
          </div>
          <p className="mt-2 text-ink-soft">
            Main service of <span className="price">{use.businesses}</span>{" "}
            {use.businesses === 1 ? "business" : "businesses"} · <span className="price">{use.listings}</span>{" "}
            {use.listings === 1 ? "listing" : "listings"} · <span className="price">{use.requests}</span>{" "}
            {use.requests === 1 ? "request" : "requests"}
          </p>
        </div>
      </header>
      {one(query.notice) === "added" && (
        <Notice tone="leaf" role="status" className="mb-6">
          {service.active ? "Service added. It's on the site now." : "Service added. It's hidden until you show it."}
        </Notice>
      )}

      <div className="space-y-6">
        <Panel>
          <ServiceForm key={service.slug} service={service} />
        </Panel>

        <Panel>
          <PanelTitle>Delete service</PanelTitle>
          {inUse ? (
            <p className="text-ink-soft">
              Businesses, listings or requests use this service, so it can&apos;t be deleted. Untick &ldquo;Show on the
              site&rdquo; above to hide it instead.
            </p>
          ) : (
            <>
              <p className="mb-4 text-ink-soft">Nothing uses this service yet, so it can be deleted.</p>
              <ConfirmForm
                action={deleteService}
                fields={{ slug: service.slug }}
                label="Delete service"
                icon={<Trash2 aria-hidden />}
                title={`Delete ${service.name} for good?`}
                warning={<p>It disappears from the site straight away. This can&apos;t be undone.</p>}
                confirmLabel="Yes, delete it"
                pendingText="Deleting…"
              />
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
