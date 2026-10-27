import { signInWithGoogle } from "@/app/auth/actions";
import { SubmitButton } from "./form";

// "Continue with Google", for logging in and signing up. `kind` makes a new
// login that kind of account; `next` is where to go afterwards.
export function GoogleButton({ kind, next, label = "Continue with Google" }: { kind?: "customer" | "business"; next?: string; label?: string }) {
  return (
    <form action={signInWithGoogle}>
      {kind && <input type="hidden" name="kind" value={kind} />}
      {next && <input type="hidden" name="next" value={next} />}
      <SubmitButton variant="secondary" pendingText="Opening Google…" className="w-full" icon={<GoogleLogo />} data-testid="google-button">
        {label}
      </SubmitButton>
    </form>
  );
}

// "or", between Google and the email form.
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-ink-soft" aria-hidden>
      <span className="h-px flex-1 bg-line" />
      <span className="font-semibold">or with your email</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="order-first">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </svg>
  );
}
