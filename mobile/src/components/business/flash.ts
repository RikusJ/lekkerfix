// One-off messages for the business screens, like the website's ?done= and
// ?welcome= notices: a screen that closes (a saved form, a deleted account)
// leaves a message for the screen it goes back to, which shows it once.
//
//   setFlash("services", { tone: "success", text: "Your changes are saved." });
//   router.back();
//   ...
//   const [flash, clearFlash] = useFlash("services");
import { useEffect, useState } from "react";
import { useIsFocused } from "expo-router";
import type { NoticeTone } from "@/components/ui";

export type Flash = { tone: NoticeTone; text: string; title?: string; welcome?: boolean };
export type FlashScreen = "home" | "services";

const pending = new Map<FlashScreen, Flash>();
const listeners = new Set<() => void>();

export function setFlash(screen: FlashScreen, flash: Flash) {
  pending.set(screen, flash);
  listeners.forEach((listener) => listener());
}

// The message left for this screen, taken when the screen is in view and
// dropped when they leave it.
export function useFlash(screen: FlashScreen): [Flash | null, () => void] {
  const focused = useIsFocused();
  const [shown, setShown] = useState<Flash | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    // Shown until they leave the screen, like the website's one-time
    // messages.
    if (!focused) {
      setShown(null);
      return;
    }
    const flash = pending.get(screen);
    if (!flash) return;
    pending.delete(screen);
    setShown(flash);
  }, [focused, version, screen]);

  return [shown, () => setShown(null)];
}

// Logging out on purpose (Log out, or deleting the account). Any other
// sign-out, such as the API answering 401, means the session ran out, and
// the business tab asks them to log in again.
let signingOut = false;

export async function signOutOnPurpose(signOut: () => Promise<void>, flash?: Flash) {
  signingOut = true;
  try {
    await signOut();
  } catch (e) {
    // Still logged in, such as an admin account that can't be deleted.
    signingOut = false;
    throw e;
  }
  if (flash) setFlash("home", flash);
}

// True once after a sign-out that signOutOnPurpose() started.
export function takeSignOutOnPurpose() {
  const was = signingOut;
  signingOut = false;
  return was;
}
