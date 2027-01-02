import { withNotice } from "@/lib/notice";

/**
 * Where a person is sent after a step on "My social media accounts": that part of their Account page, with the
 * sentence the step has to say. The part stands on the Account page for everyone, and nowhere else (the founder,
 * 1 January 2027; plans/206-accounts-in-my-account.md): a host's Hosting page has no such row any more.
 *
 * `at=social` tells the page to say the sentence in the part, where the browser scrolls to, and not at its top.
 */
export function accountsAddress(text: string): string {
  return text ? `${withNotice("/account", text)}&at=social#social` : "/account?at=social#social";
}

/** Whether a page's sentence belongs in "My social media accounts" (see `accountsAddress`). */
export function saidAtAccounts(params: Record<string, string | string[] | undefined>): boolean {
  return params.at === "social";
}
