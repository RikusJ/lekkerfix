"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FormMessage } from "@/components/form";
import { containerClass } from "@/components/ui";

const notices: Record<string, string> = {
  "account-deleted": "Your account is deleted. Thanks for being part of LekkerFix.",
};

// A one-time message for someone sent to the home page with ?notice=,
// dropped from the address bar once shown.
export function HomeNotice() {
  const params = useSearchParams();
  const [notice] = useState(() => {
    const key = params.get("notice") ?? "";
    return Object.hasOwn(notices, key) ? notices[key] : undefined;
  });
  useEffect(() => {
    if (!notice) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("notice");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [notice]);
  if (!notice) return null;
  return (
    <div className={`${containerClass()} mb-6 md:mb-8`}>
      <FormMessage ok={notice} />
    </div>
  );
}
