import type { MyRequestsResponse } from "@/lib/api/contract";
import { customerHandler, json } from "@/lib/server/api";
import { customerRequests } from "@/lib/server/jobs";

// The requests saved to the signed-in customer's account, newest first.
export const GET = customerHandler(async ({ account, db }) =>
  json<MyRequestsResponse>({ requests: await customerRequests(db, account.id) }),
);
