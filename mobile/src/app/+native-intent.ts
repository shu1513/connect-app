import { isBankReturn } from "@/lib/call-rules";
import { APP_SCHEME } from "@/lib/config";

/**
 * Links into the app, before they open a screen. One link is no screen at all: the way back from a bank after
 * "Approve with your bank" (plans/65-approve-with-the-saved-card.md), which Stripe's kit makes and which is handed
 * to the kit (`useCardReturns` in src/lib/card.ts). The person stays on the page they are on (a call's, or a
 * membership's: plans/66-approve-the-membership-month.md). Every other
 * link is left as it is. (If that link is what starts the app, there is no page to stay on: it is left alone too,
 * and leads to the front page like any link that names no screen.)
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    return !initial && isBankReturn(APP_SCHEME, path) ? null : path;
  } catch {
    return path;
  }
}
