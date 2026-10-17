// Moving between the business screens.
import { router } from "expo-router";
import { businessHref } from "@/lib/routes";

// Log in from a business screen that asked them to log in again, which it
// gets back to afterwards (the business tab otherwise).
export const loginAgainHref = `${businessHref.login}?back=1`;

// After logging in: back to the screen that asked for it, or the business tab.
export function leaveToBusiness(back = false) {
  if (back && router.canGoBack()) router.back();
  else showBusinessTab();
}

// Closes every screen above the tabs and shows the business tab, such as
// after logging in, signing up or deleting the account.
export function showBusinessTab() {
  router.dismissTo(businessHref.home);
}
