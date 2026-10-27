import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Review } from "@/lib/types";
import { CATALOG_TAG } from "./catalog";
import { reviewsOf } from "./jobs";

// A business's latest reviews for its public page, cached with the catalog:
// a new or hidden review changes the catalog's ratings too, and clears both.
export async function publicReviews(businessId: string): Promise<Review[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  if (!isSupabaseConfigured()) {
    cacheLife("max");
    return [];
  }
  cacheLife("hours");
  return reviewsOf(businessId);
}
