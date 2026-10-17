import { openToEveryone } from "@/lib/server/jobs";
import { jobChange } from "../customer-job";

// Sends a request made to one business to every business that covers it.
export const POST = jobChange("This request is no longer open.", (id) => openToEveryone(id));
