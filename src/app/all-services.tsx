"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui";

const LIST_ID = "all-services";

// "See all 33 services" under the popular ones: opens the whole list, by
// group, in place. The list itself is rendered on the server.
export function AllServices({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-6 md:mt-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button
          variant="secondary"
          size="lg"
          aria-expanded={open}
          aria-controls={LIST_ID}
          onClick={() => setOpen((o) => !o)}
          icon={<ChevronDown className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />}
          data-testid="all-services-toggle"
        >
          {open ? "Show fewer services" : `See all ${count} services`}
        </Button>
        {!open && (
          <p className="min-w-0 text-ink-soft">Roofing, painting, pest control, nannies, aircon, solar, removals and more.</p>
        )}
      </div>
      <div id={LIST_ID} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
