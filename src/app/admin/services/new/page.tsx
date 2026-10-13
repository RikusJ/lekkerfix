import type { Metadata } from "next";
import { Panel } from "@/components/dashboard-shell";
import { getAllServices } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { BackLink } from "../../ui";
import { ServiceForm } from "../service-form";

export const metadata: Metadata = { title: "Add a service · Admin" };

export default async function NewServicePage() {
  await requireAdmin("/admin/services/new");
  const services = await getAllServices();
  // New services go to the end of their group unless given a position.
  const nextPosition = Math.max(0, ...services.map((s) => s.position)) + 10;

  return (
    <>
      <BackLink href="/admin/services">All services</BackLink>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Add a service</h1>
      <Panel>
        <ServiceForm nextPosition={nextPosition} />
      </Panel>
    </>
  );
}
