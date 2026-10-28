import type { Metadata } from "next";
import { DashboardHeading } from "@/components/dashboard-shell";
import { requireBusinessAccount } from "@/lib/server/auth";
import { MAX_WORK_PHOTOS, ownPhotos } from "@/lib/server/photos";
import { SetupBusiness } from "../setup-business";
import { PhotoManager } from "./photo-manager";

export const metadata: Metadata = { title: "Photos" };

export default async function BusinessPhotosPage() {
  const account = await requireBusinessAccount("/business/photos");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;
  const photos = await ownPhotos(business.id);

  return (
    <>
      <DashboardHeading
        title="Photos"
        subtitle="Customers compare businesses by their photos. Show your logo, a cover photo and the work you're proud of."
      />
      <PhotoManager
        business={{ name: business.name, color: business.color, slug: business.slug, live: business.status === "approved" }}
        photos={photos}
        maxWork={MAX_WORK_PHOTOS}
      />
    </>
  );
}
