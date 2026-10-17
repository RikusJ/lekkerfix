import { fail } from "@/lib/server/api";
import { withdrawQuote } from "@/lib/server/jobs";
import { leadChange } from "../lead";

// Takes back a quote the customer hasn't answered yet.
export const POST = leadChange(async ({ business }, lead) =>
  (await withdrawQuote(business, lead.id)) ? null : fail(409, "There's no open quote to withdraw."),
);
