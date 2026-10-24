import { ArrowLeft } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ButtonLink } from "@/components/ui";

// A business, request or service that was deleted, or an old link.
export default function AdminNotFound() {
  return (
    <>
      <DashboardHeading title="We can't find that" subtitle="It may have been deleted, or the link is old or incomplete." />
      <ButtonLink href="/admin" variant="secondary" iconStart={<ArrowLeft aria-hidden />}>
        Back to the overview
      </ButtonLink>
    </>
  );
}
