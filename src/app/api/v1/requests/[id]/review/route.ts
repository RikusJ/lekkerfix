import { catalogChanged, fail, readBody } from "@/lib/server/api";
import { saveReview } from "@/lib/server/jobs";
import { TOO_MANY_MESSAGES, overLimit } from "@/lib/server/rate-limit";
import { readReview } from "@/lib/server/requests";
import { jobChange } from "../customer-job";

// The customer's review of the finished job, new or changed.
export const POST = jobChange("You can review the business once the job is done.", async (id, request) => {
  const body = await readBody(request);
  const review = readReview(body.rating, body.body);
  if (!review.ok) return fail(400, review.error, { rating: review.error });
  if (await overLimit("message")) return fail(429, TOO_MANY_MESSAGES);
  const saved = await saveReview(id, review.rating, review.body);
  // The business's rating changes on its cards.
  if (saved) catalogChanged();
  return saved;
});
