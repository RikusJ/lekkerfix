import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { ButtonLink } from "@/components/ui";

export default function BusinessNotFound() {
  return (
    <>
      <DashboardHeading title="We can't find that" />
      <Panel>
        <p className="max-w-[40em]">
          It may have been deleted, or a request may no longer be open to you. Requests close once the customer books
          someone or cancels.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/business/requests">See your requests</ButtonLink>
          <ButtonLink href="/business" variant="secondary">
            Go to your overview
          </ButtonLink>
        </div>
      </Panel>
    </>
  );
}
