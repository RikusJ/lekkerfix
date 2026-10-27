import type { NextRequest } from "next/server";
import type { BusinessPageResponse } from "@/lib/api/contract";
import { fail, handler, json } from "@/lib/server/api";
import { getBusiness } from "@/lib/data";
import { getCatalog } from "@/lib/server/catalog";
import { reviewsOf } from "@/lib/server/jobs";

// What a business's page shows beyond the catalog: its latest reviews.
export const GET = handler(async (_request: NextRequest, context: { params: Promise<{ slug: string }> }) => {
  const business = getBusiness(await getCatalog(), (await context.params).slug);
  if (!business) return fail(404, "This business isn't on LekkerFix.");
  return json<BusinessPageResponse>({ reviews: await reviewsOf(business.id) });
});
