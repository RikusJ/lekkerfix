import { cancelJob } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// Cancels a request that hasn't been booked yet.
export const POST = jobChange("This request can no longer be cancelled.", (id) => cancelJob(id));
