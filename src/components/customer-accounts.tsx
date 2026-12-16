/** A connected account as a host is shown it (`HandedAccount` in src/lib/profiles/photo.ts, which decides who is handed one). */
export type ShownAccount = { label: string; name: string; url: string };

/**
 * The accounts a customer or follower has connected, as the host they asked for a call (or follow) is shown them
 * (plans/132-hosts-see-a-customers-accounts.md; the founder, 15 December 2026: "Hosts see the name"). Drawn as a
 * host's own page draws hers: the network and "@name", one under the other, each a link to that account. Nothing at
 * all for someone with none, or whose accounts this host is not handed.
 *
 * `plain`: the words without the link, for a request to call right now. It waits for seconds, and in the phone app
 * leaving for the account's page would switch "Available now" off; the website says it the same way.
 */
export function CustomerAccounts({ accounts, plain = false, className = "" }: { accounts: ShownAccount[] | undefined; plain?: boolean; className?: string }) {
  if (!accounts || accounts.length === 0) return null;
  return (
    <ul className={`text-sm ${className}`} data-customer-accounts>
      {accounts.map((account) => (
        <li key={`${account.label}:${account.name}`}>
          {plain ? (
            `${account.label} @${account.name}`
          ) : (
            <a href={account.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-7 items-center underline decoration-[#c2410c] underline-offset-4">
              {`${account.label} @${account.name}`}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
