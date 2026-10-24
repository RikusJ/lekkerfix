"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { Button, Notice } from "@/components/ui";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert">
      <Notice tone="alarm" title="We couldn't load this page">
        Check your connection and try again. If it keeps happening, the database may be down: check the Supabase
        dashboard.
      </Notice>
      <Button variant="secondary" icon={<RotateCw aria-hidden />} onClick={() => retry()} className="mt-4">
        Try again
      </Button>
    </div>
  );
}
