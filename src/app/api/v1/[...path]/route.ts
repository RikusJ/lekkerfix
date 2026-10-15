import { connection } from "next/server";
import { fail } from "@/lib/server/api";

// Any other address under /api/v1 answers in JSON too, instead of the
// website's page-not-found.
async function notFound() {
  await connection();
  return fail(404, "There's nothing here. Update the app and try again.");
}

export { notFound as GET, notFound as POST, notFound as PUT, notFound as PATCH, notFound as DELETE };
