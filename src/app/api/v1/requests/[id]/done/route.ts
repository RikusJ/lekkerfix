import { customerConfirmDone } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// The customer confirms the job the business marked completed is done,
// which opens the review. Not before the business has marked it.
export const POST = jobChange(
  "This job can only be confirmed once the business has marked it completed.",
  (id) => customerConfirmDone(id),
);
