import type { CatalogResponse } from "@/lib/api/contract";
import { handler, json } from "@/lib/server/api";
import { getCatalog } from "@/lib/server/catalog";

// Services, approved businesses and their listings: what the website shows
// everyone. Cached on the server and refreshed whenever any of it changes.
export const GET = handler(async () => json<CatalogResponse>(await getCatalog()));
