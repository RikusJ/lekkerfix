"use server";

import { redirect } from "next/navigation";
import type { RequestInput } from "@/lib/api/contract";
import { createRequest } from "@/lib/server/requests";

// Sends the request form. The same checks run for the app's API, in
// src/lib/server/requests.ts.
export async function submitRequest(input: RequestInput): Promise<{ error: string }> {
  const result = await createRequest(input);
  if ("error" in result) return { error: result.error };
  redirect(`/jobs/${result.id}?new=1`);
}
