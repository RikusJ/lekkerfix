import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="We'll email you a link to choose a new one."
      footer={
        <p className="flex flex-wrap items-center justify-center gap-x-1 text-ink-soft">
          Remembered it?
          <Link href="/login" className="link inline-flex min-h-12 items-center px-1.5">
            Log in
          </Link>
        </p>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}
