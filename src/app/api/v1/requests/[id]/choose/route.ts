import { fail, readBody } from "@/lib/server/api";
import { chooseRequestBusiness } from "@/lib/server/requests";
import { jobChange } from "../customer-job";

// Sends the open request to another business the customer chose.
export const POST = jobChange("This request is no longer open.", async (id, request) => {
  const { business, listing } = await readBody(request);
  const problem = await chooseRequestBusiness(id, business, listing);
  return problem ? fail(problem.status, problem.error, problem.status === 400 ? { business: problem.error } : undefined) : true;
});
