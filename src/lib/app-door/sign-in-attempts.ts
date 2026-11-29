/**
 * Proving a social media account by signing in at the outside company, started from the phone
 * app: the server's half (plans/45-phone-apps/14b-outside-pages.md, decision 2).
 *
 * The rule: **only the signed-in app that started a try can attach the account that came back
 * through that same try.** On the website a cookie in the browser keeps that rule. A phone's
 * browser sheet has no cookie of the app's, so a try is written down here instead:
 *
 *   1. beginAttempt   the app, signed in, starts: this person, this sign-in of the app, this
 *                     company, this purpose, ten minutes. The app made a secret and sends only its
 *                     fingerprint.
 *   2. noteReturn     the person comes back from the outside company. What the company says about
 *                     who signed in is NOTED on the try. Nothing is attached, and nobody's sign-in
 *                     is looked at: the browser that comes back may be anyone's. A ticket is made
 *                     for the phone.
 *   3. lookAtAttempt  the app that started, still signed in the same way, shows the ticket and its
 *                     secret, and is told the account's name, to ask "Attach @name?".
 *   4. attachProof    with the ticket, the secret and the name the person said yes to: that
 *                     account is confirmed on that person's page, and the try is used up.
 *
 * A link that was passed on, another person's app, another sign-in of the same person, a try used
 * twice or too late, a changed value, a ticket without the secret, and a try made for the photo
 * used for the proof are each refused, all with the same sentence.
 *
 * **Not switched on.** No address of the app's door and no page calls this yet: the page the
 * person comes back to must hand the ticket to the real Connect app and to no other, which needs
 * Connect's real address and the apps' identities at Apple and Google (part 20). Until then the
 * app says that this is done on the website. The check script tries this file with a made-up
 * answer in the outside company's place.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { chooseAccount, type SharedAccount } from "@/lib/profiles/instagram";
import { confirmInstagramBySignIn, confirmSocialByLogin, NO_INSTAGRAM_SHARED, ProfileError, SEVERAL_INSTAGRAM_SHARED } from "@/lib/profiles/profiles";

export const ATTEMPT_MINUTES = 10;
export type AttemptNetwork = "tiktok" | "instagram";
/** What a try is for: to confirm the account on the host's page, or to take the host's photo from it. */
export type AttemptPurpose = "proof" | "photo";
/** The app's own sign-in: the person, and the login tool's id of this sign-in of theirs. */
export type AttemptPerson = { id: string; sessionId: string };

/** One sentence for every reason a try cannot be used, so that it tells nobody which reason it was. */
export const ATTEMPT_OVER = "This sign-in can no longer be used. Nothing was changed. Please start again.";
export const ATTEMPT_NO_YES = "Nothing was changed.";

const attempts = schema.appSignInAttempts;
/**
 * "Not yet run out", asked of the database's own clock at the moment of the writing, never of a clock read
 * before a wait (the outside company's answer, a lock): a try that ran out meanwhile is not written to. A later
 * clock handed in (a check script's) still counts.
 */
const notRunOut = (now: Date) => gt(attempts.expiresAt, sql`greatest(${now.toISOString()}::timestamptz, now())`);
const printOf = (text: string) => createHash("sha256").update(text).digest("hex");
const isPrint = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
const isShown = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 200;
function same(one: string, other: string): boolean {
  const a = Buffer.from(one);
  const b = Buffer.from(other);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Step 1. Writes the try down and gives back the random value to send to the outside company.
 * `secretPrint` is the fingerprint (SHA-256, in hex) of a secret the app made and keeps. A person
 * has one open try per company and purpose: a new one ends the one before (the person's own row
 * is held while that is done, so that two starts at the same moment go one after the other). Null
 * if the fingerprint is not one.
 */
export async function beginAttempt(input: { person: AttemptPerson; network: AttemptNetwork; purpose: AttemptPurpose; secretPrint: unknown; now?: Date }): Promise<{ state: string; expiresAt: Date } | null> {
  if (!isPrint(input.secretPrint)) return null;
  const secretHash = input.secretPrint;
  const now = input.now ?? new Date();
  const state = randomBytes(24).toString("base64url");
  const expiresAt = new Date(now.getTime() + ATTEMPT_MINUTES * 60_000);
  await db.transaction(async (tx) => {
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, input.person.id)).for("no key update");
    await tx
      .update(attempts)
      .set({ usedAt: now })
      .where(and(eq(attempts.userId, input.person.id), eq(attempts.network, input.network), eq(attempts.purpose, input.purpose), isNull(attempts.usedAt)));
    await tx.insert(attempts).values({ userId: input.person.id, sessionId: input.person.sessionId, network: input.network, purpose: input.purpose, stateHash: printOf(state), secretHash, expiresAt });
  });
  return { state, expiresAt };
}

/**
 * Step 2. The person is back from the outside company with the value it was sent. Only the first
 * return of an open try counts. Only then is the company asked who signed in (`ask`: the caller
 * holds what the company put in the address, and none of it is looked at before our own value has
 * been found). What it says is noted; **nothing is attached**. Gives the ticket for the phone, or
 * null when there is nothing to hand over.
 *
 * It takes no person: whoever's browser this is, and whether it is signed in to the website, does
 * not matter here.
 */
export async function noteReturn(input: { network: AttemptNetwork; state: unknown; ask: () => Promise<SharedAccount[] | null>; now?: Date }): Promise<{ ticket: string } | null> {
  if (!isShown(input.state)) return null;
  const now = input.now ?? new Date();
  const [taken] = await db
    .update(attempts)
    .set({ returnedAt: now })
    .where(and(eq(attempts.stateHash, printOf(input.state)), eq(attempts.network, input.network), isNull(attempts.returnedAt), isNull(attempts.usedAt), gt(attempts.expiresAt, now)))
    .returning({ id: attempts.id });
  if (!taken) return null;
  const said = await input.ask().catch(() => null);
  const found = (said ?? []).filter((one) => typeof one?.accountId === "string" && typeof one?.username === "string").map((one) => ({ accountId: one.accountId, username: one.username }));
  if (found.length === 0) return null;
  const ticket = randomBytes(32).toString("base64url");
  const [noted] = await db
    .update(attempts)
    .set({ found, ticketHash: printOf(ticket) })
    // (The company may have taken its time over the answer: a try that ran out meanwhile gets no ticket.)
    .where(and(eq(attempts.id, taken.id), isNull(attempts.usedAt), notRunOut(now)))
    .returning({ id: attempts.id });
  return noted ? { ticket } : null;
}

/** The try a ticket belongs to, if the one showing it is the app that started it, with its secret, for this purpose, in time, and it was not used. */
async function openFor(input: { person: AttemptPerson; ticket: unknown; secret: unknown; purpose: AttemptPurpose }, now: Date) {
  if (!isShown(input.ticket) || !isShown(input.secret)) return null;
  const [row] = await db.select().from(attempts).where(eq(attempts.ticketHash, printOf(input.ticket)));
  if (!row || !row.found || row.usedAt || row.expiresAt.getTime() <= now.getTime()) return null;
  // Every one of these must hold. The secret is compared in constant time, though it is only a fingerprint here.
  const theirs = row.userId === input.person.id && row.sessionId === input.person.sessionId && row.purpose === input.purpose;
  return same(row.secretHash, printOf(input.secret)) && theirs ? row : null;
}

/** The one account of what the company said that would be attached, or the sentence for why there is none (Instagram, when several were shared). */
async function accountOf(row: { userId: string; network: string; found: SharedAccount[] | null }): Promise<SharedAccount | string> {
  const found = row.found ?? [];
  if (row.network === "tiktok") return found[0] ?? ATTEMPT_OVER;
  const [entry] = await db
    .select({ nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, row.userId), eq(schema.socialAccounts.network, "instagram")));
  const choice = chooseAccount(found, entry ?? null);
  return choice.kind === "take" ? choice.account : choice.kind === "several" ? SEVERAL_INSTAGRAM_SHARED : NO_INSTAGRAM_SHARED;
}

/** Step 3. The name of the account that came back, for the app to ask "Attach @name to your profile?". Changes nothing. */
export async function lookAtAttempt(input: { person: AttemptPerson; ticket: unknown; secret: unknown; purpose: AttemptPurpose; now?: Date }): Promise<{ name: string } | { refused: string }> {
  const row = await openFor(input, input.now ?? new Date());
  if (!row) return { refused: ATTEMPT_OVER };
  const account = await accountOf(row);
  return typeof account === "string" ? { refused: account } : { name: account.username };
}

/**
 * Step 4. The person said yes to the name they were shown: exactly that account is confirmed on
 * their page, as "Connect your TikTok" and "Connect your Instagram" do on the website (the same
 * functions, with the same refusals: a paused or closed account, no host profile, an account
 * confirmed for another host; for Instagram, the choice among several shared accounts, made again
 * with her profile locked). The try is used up before anything is attached, so of two at the
 * same moment only one goes on, and a try whose attaching was refused cannot be tried again.
 */
export async function attachProof(input: { person: AttemptPerson; ticket: unknown; secret: unknown; name: unknown; now?: Date }): Promise<{ ok: boolean; said: string }> {
  const now = input.now ?? new Date();
  const row = await openFor({ ...input, purpose: "proof" }, now);
  if (!row) return { ok: false, said: ATTEMPT_OVER };
  const account = await accountOf(row);
  if (typeof account === "string") return { ok: false, said: account };
  if (input.name !== account.username) return { ok: false, said: ATTEMPT_NO_YES };
  const [mine] = await db
    .update(attempts)
    .set({ usedAt: now })
    .where(and(eq(attempts.id, row.id), isNull(attempts.usedAt), notRunOut(now)))
    .returning({ id: attempts.id });
  if (!mine) return { ok: false, said: ATTEMPT_OVER };
  try {
    const { nameKey } =
      row.network === "tiktok"
        ? await confirmSocialByLogin({ userId: row.userId, network: "tiktok", accountId: account.accountId, username: account.username, now })
        : // Everything Meta shared goes along, with the name she said yes to: the choice is made again with her
          // profile locked, and nothing is saved unless it is still that account.
          await confirmInstagramBySignIn({ userId: row.userId, shared: row.found ?? [], now, saidYesTo: account.username });
    return { ok: true, said: `${row.network === "tiktok" ? "TikTok" : "Instagram"} @${nameKey} is confirmed.` };
  } catch (error) {
    if (error instanceof ProfileError) return { ok: false, said: error.message };
    throw error;
  }
}
