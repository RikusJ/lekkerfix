import { customerMarkDone } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// The customer says the job is finished, once its appointment has started.
export const POST = jobChange("This job can't be marked as done yet.", (id) => customerMarkDone(id));
