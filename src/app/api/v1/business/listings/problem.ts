import "server-only";
import { fail } from "@/lib/server/api";
import { LISTING_NOT_FOUND, LISTINGS_FULL, type ListingProblem } from "@/lib/server/listings";

// The answer when a change to a listing didn't happen.
export function problemAnswer(problem: ListingProblem) {
  if (problem.problem === "missing") return fail(404, LISTING_NOT_FOUND);
  if (problem.problem === "full") return fail(409, LISTINGS_FULL);
  throw new Error(`Couldn't change a listing: ${problem.message}`);
}
