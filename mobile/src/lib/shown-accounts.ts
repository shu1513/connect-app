/**
 * The connected accounts of a customer or follower, as the server hands them to the host they asked for a call or
 * follow (plans/132-hosts-see-a-customers-accounts.md). Plain logic with no phone in it, so it can be tested on its
 * own. Who is handed an account is the server's to decide, each time; the app only reads the list.
 */
import type { AppShownAccount } from "../../../src/lib/app-door/types";

/**
 * The list as the app draws it: whatever the server sent that is whole, and nothing for anything else. An older
 * server sends no list at all. An account with no address (null) is said in words, with no link: the server sends
 * it so in a request to call right now. A link is only ever opened when it is a locked (`https`) address.
 */
export function shownAccounts(value: unknown): AppShownAccount[] {
  if (!Array.isArray(value)) return [];
  return value.filter((one): one is AppShownAccount => {
    if (one === null || typeof one !== "object") return false;
    const { label, name, url } = one as Record<string, unknown>;
    return typeof label === "string" && label !== "" && typeof name === "string" && name !== "" && (url === null || (typeof url === "string" && /^https:\/\/[^\s]+$/.test(url)));
  });
}
