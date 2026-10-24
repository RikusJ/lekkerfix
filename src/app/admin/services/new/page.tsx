import { connection } from "next/server";
import type { Metadata } from "next";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { getAllServices } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { BackLink } from "../../ui";
import { ServiceForm } from "../service-form";

export const metadata: Metadata = { title: "Add a service · Admin" };

export default async function NewServicePage() {
  // The session read uses the clock, so render at request time first.
  await connection();
  await requireAdmin("/admin/services/new");
  const services = await getAllServices();
  // New services go to the end of their group unless given a position.
  const nextPosition = Math.max(0, ...services.map((s) => s.position)) + 10;

  return (
    <>
      <BackLink href="/admin/services">Back to all services</BackLink>
      <DashboardHeading
        title="Add a service"
        subtitle="A new kind of work that businesses can offer and customers can search for."
      />
      <Panel>
        <ServiceForm nextPosition={nextPosition} />
      </Panel>
    </>
  );
}
