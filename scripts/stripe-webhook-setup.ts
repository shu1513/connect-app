/**
 * Setup tool: tells Stripe (test mode only) where to send its messages, and
 * saves the signing secrets into a file without printing them.
 *
 * For this computer: run it again whenever the app's public address changes, for example after
 * the development tunnel restarts. The secrets go into .env.local.
 *
 *   npx tsx scripts/stripe-webhook-setup.ts https://your-public-address
 *
 * For the website that is online (plans/111-going-online-on-render.md, step 7): add `--online`.
 * It then makes entries of its own beside this computer's, removes only its own earlier ones, and
 * leaves .env.local alone. The two secrets go into .env.stripe-online.local (not in git); from
 * there they are pasted into the website's settings at the hosting company.
 *
 *   npx tsx scripts/stripe-webhook-setup.ts https://creatorblvd.com --online
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const EVENTS = [
  "payment_intent.amount_capturable_updated",
  "payment_intent.canceled",
  "payment_intent.payment_failed",
  // For membership months: the taking of a held month, and a bank that wants the member's own approval.
  "payment_intent.succeeded",
  "payment_intent.requires_action",
  "charge.dispute.created",
  // A bank's question that becomes a chargeback, and any other change while a dispute is open (plans/47).
  "charge.dispute.updated",
  "charge.dispute.closed",
  // A dispute that was lost and is later decided the other way.
  "charge.dispute.funds_reinstated",
  // A refund that Stripe first confirmed and that then failed after all: the app undoes its record, and a host who
  // was to pay for it owes nothing (plans/46-part-3-money-owed.md).
  "refund.failed",
  "refund.updated",
  // A host's transfer was reversed: one made by hand at Stripe may have paid a take-back, or paid one twice.
  "transfer.reversed",
] as const;
/** About hosts' payout accounts, not Connect's own: Stripe wants a second address entry for these ("Connect"). */
const HOST_ACCOUNT_EVENTS = [
  // A host's bank sent a payment back (plans/79, part 4): she is told, and the founder's list shows it.
  "payout.failed",
] as const;
const ONLINE = process.argv.includes("--online");
/** Each place has a mark of its own, so setting one up never removes the other's entries. */
const MARK = ONLINE ? "connect-app-online" : "connect-app-dev";
const SECRETS_FILE = ONLINE ? ".env.stripe-online.local" : ".env.local";

function setEnv(name: string, value: string) {
  let text = existsSync(SECRETS_FILE) ? readFileSync(SECRETS_FILE, "utf8") : "";
  const line = `${name}=${value}`;
  if (new RegExp(`^${name}=.*$`, "m").test(text)) text = text.replace(new RegExp(`^${name}=.*$`, "m"), () => line);
  else text = text.trim() ? `${text.replace(/\n*$/, "\n")}\n${line}\n` : `${line}\n`;
  // Only the owner may read the online secrets: a file left from before is closed first, a new one is made closed.
  if (ONLINE && existsSync(SECRETS_FILE)) chmodSync(SECRETS_FILE, 0o600);
  writeFileSync(SECRETS_FILE, text, { mode: 0o600 });
}

async function main() {
  const base = process.argv.slice(2).find((word) => !word.startsWith("--"))?.replace(/\/$/, "");
  if (!base?.startsWith("https://")) throw new Error("Give the app's public https address.");
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");

  const { stripe } = await import("../src/lib/payments/stripe");
  const url = `${base}/api/stripe/webhook`;

  // Remove the endpoints this script made earlier for the same place; the address has changed.
  const existing = await stripe().webhookEndpoints.list({ limit: 100 });
  for (const endpoint of existing.data) {
    if (endpoint.metadata?.createdBy === MARK) await stripe().webhookEndpoints.del(endpoint.id);
  }

  const endpoint = await stripe().webhookEndpoints.create({
    url,
    enabled_events: [...EVENTS],
    metadata: { createdBy: MARK },
  });
  if (!endpoint.secret) throw new Error("Stripe did not return a signing secret.");
  // Saved at once: the old endpoint is gone, so the app must not be left with its secret if the next step fails.
  setEnv("STRIPE_WEBHOOK_SECRET", endpoint.secret);

  const forHosts = await stripe().webhookEndpoints.create({
    url,
    enabled_events: [...HOST_ACCOUNT_EVENTS],
    connect: true,
    metadata: { createdBy: MARK },
  });
  if (!forHosts.secret) throw new Error("Stripe did not return a signing secret for the messages about hosts' accounts.");

  setEnv("STRIPE_CONNECT_WEBHOOK_SECRET", forHosts.secret);
  console.log(`Stripe will send its messages to ${url}`);
  if (ONLINE) {
    console.log(`The two signing secrets were saved to ${SECRETS_FILE}. Paste both lines into the website's settings`);
    console.log("at the hosting company and start the website again. .env.local was not changed.");
  } else {
    setEnv("PUBLIC_APP_URL", base);
    console.log("The two signing secrets and the public address were saved to .env.local.");
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
