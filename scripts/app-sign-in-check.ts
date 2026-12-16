/**
 * Testing tool: proving a social media account by signing in at the outside company, started from
 * the phone app: the server's half (plans/45-phone-apps/14b-outside-pages.md, decision 2;
 * src/lib/app-door/sign-in-attempts.ts).
 *
 * The rule it tries: only the signed-in app that started a try can attach the account that came
 * back through that same try. The good way first, then each wrong way by name.
 *
 * What is real and what is pretended:
 *   real       the try written down, the return, the look and the attaching (the app's own
 *              functions, and through them the website's own confirming of an account).
 *   pretended  the outside company (its answer about who signed in is made up here: nothing is
 *              asked of TikTok or Meta); the app's sign-ins (two made-up ids per person); the
 *              waiting (a later clock is handed to the functions); the founder's approval.
 *
 * It makes its own people (their ids start "asi-", their email is
 * "appsignin-<run>-<number>@example.test") and removes them at the end. Nothing leaves this
 * computer. It only runs against a database on this computer whose name ends in "_check".
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-sign-in-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { createHash, randomBytes } from "node:crypto";
import { and, eq, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  const { ATTEMPT_MINUTES, ATTEMPT_NO_YES, ATTEMPT_OVER, attachProof, beginAttempt, lookAtAttempt, noteReturn } = await import("../src/lib/app-door/sign-in-attempts");
  const { confirmInstagramBySignIn, ProfileError, SEVERAL_INSTAGRAM_SHARED, SIGN_IN_NOT_THE_ONE } = await import("../src/lib/profiles/profiles");

  const RUN = randomBytes(3).toString("hex");
  let made = 0;
  type Person = { id: string; sessionId: string };
  /** A host with a profile, signed in to the app (a made-up sign-in). */
  async function host(kind: string): Promise<Person> {
    const id = `asi-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Sign-in check ${kind}`, email: `appsignin-${RUN}-${made}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    await db.insert(schema.hostProfiles).values({ userId: id, handle: `asi${RUN}${made}`, handleKey: `asi${RUN}${made}`, displayName: `Host ${kind}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: stamp });
    return { id, sessionId: `asi-sign-in-${RUN}-${made}` };
  }
  const entryOf = async (who: Person, network: "tiktok" | "instagram") => (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, who.id), eq(schema.socialAccounts.network, network))))[0];
  const printOf = (secret: string) => createHash("sha256").update(secret).digest("hex");
  const account = (name: string) => ({ accountId: `id-${RUN}-${name}`, username: `${name}.${RUN}` });
  const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);

  /** One try as far as the return: the app's secret, the value sent to the company, and the ticket for the phone. `asked` counts the questions to the company. */
  let asked = 0;
  async function upToTheReturn(who: Person, network: "tiktok" | "instagram", says: Array<{ accountId: string; username: string }> | null, purpose: "proof" | "photo" = "proof") {
    const secret = randomBytes(32).toString("base64url");
    const begun = await beginAttempt({ person: who, network, purpose, secretPrint: printOf(secret) });
    if (!begun) throw new Error("the try could not be begun");
    const back = await noteReturn({
      network,
      state: begun.state,
      ask: async () => {
        asked++;
        return says;
      },
    });
    return { secret, state: begun.state, ticket: back?.ticket ?? null };
  }

  try {
    console.log("1. The good way");
    const hana = await host("hana");
    const good = await upToTheReturn(hana, "tiktok", [account("hana")]);
    check("the return gives a ticket, the company was asked once, and nothing is attached by it", typeof good.ticket === "string" && asked === 1 && (await entryOf(hana, "tiktok")) === undefined);
    const looked = await lookAtAttempt({ person: hana, ticket: good.ticket, secret: good.secret, purpose: "proof" });
    check("the app that started, with the ticket and its secret, is told the name; looking attaches nothing", "name" in looked && looked.name === `hana.${RUN}` && (await entryOf(hana, "tiktok")) === undefined, looked);
    const noYes = await attachProof({ person: hana, ticket: good.ticket, secret: good.secret, name: `someone.else.${RUN}` });
    check("without a yes to that very name, nothing is attached", !noYes.ok && noYes.said === ATTEMPT_NO_YES && (await entryOf(hana, "tiktok")) === undefined);
    const attached = await attachProof({ person: hana, ticket: good.ticket, secret: good.secret, name: `hana.${RUN}` });
    const entry = await entryOf(hana, "tiktok");
    check("with the yes: exactly that account is confirmed on her page", attached.ok && attached.said === `TikTok @hana.${RUN} is confirmed.` && entry?.providerAccountId === `id-${RUN}-hana` && entry.confirmedAt !== null, attached);
    const twice = await attachProof({ person: hana, ticket: good.ticket, secret: good.secret, name: `hana.${RUN}` });
    check("used twice: refused, and looking at it again is refused too", !twice.ok && twice.said === ATTEMPT_OVER && "refused" in (await lookAtAttempt({ person: hana, ticket: good.ticket, secret: good.secret, purpose: "proof" })));

    console.log("\n2. Each wrong way: a famous person signs in through a stranger's try");
    // Mallory starts a try in her app and passes the link on. Star signs in at TikTok with it.
    const mallory = await host("mallory");
    const star = await host("star");
    const trap = await upToTheReturn(mallory, "tiktok", [account("star")]);
    check("Star's return attaches nothing to anyone", trap.ticket !== null && (await entryOf(mallory, "tiktok")) === undefined && (await entryOf(star, "tiktok")) === undefined);
    // The ticket went to the phone that came back (Star's). Mallory has her secret and no ticket.
    const noTicket = await attachProof({ person: mallory, ticket: randomBytes(32).toString("base64url"), secret: trap.secret, name: `star.${RUN}` });
    const stateAsTicket = await attachProof({ person: mallory, ticket: trap.state, secret: trap.secret, name: `star.${RUN}` });
    check("the starter with her secret and no ticket (or the value she sent in the ticket's place) gets nothing", !noTicket.ok && noTicket.said === ATTEMPT_OVER && !stateAsTicket.ok && (await entryOf(mallory, "tiktok")) === undefined);
    const mallorysLooks = [await lookAtAttempt({ person: mallory, ticket: "", secret: trap.secret, purpose: "proof" }), await lookAtAttempt({ person: mallory, ticket: randomBytes(32).toString("base64url"), secret: trap.secret, purpose: "proof" }), await lookAtAttempt({ person: mallory, ticket: trap.state, secret: trap.secret, purpose: "proof" })];
    check("and she is not told Star's name either: without the ticket, looking is refused with the one sentence", mallorysLooks.every((one) => "refused" in one && one.refused === ATTEMPT_OVER) && !JSON.stringify(mallorysLooks).includes(`star.${RUN}`), mallorysLooks);
    // Star's app holds the ticket, and is not the app that started.
    const starsApp = await attachProof({ person: star, ticket: trap.ticket, secret: trap.secret, name: `star.${RUN}` });
    const starsLook = await lookAtAttempt({ person: star, ticket: trap.ticket, secret: trap.secret, purpose: "proof" });
    check("another person's app, even with the ticket and the secret, gets nothing and learns no name", !starsApp.ok && starsApp.said === ATTEMPT_OVER && "refused" in starsLook && starsLook.refused === ATTEMPT_OVER && (await entryOf(star, "tiktok")) === undefined);
    const noSecret = await attachProof({ person: mallory, ticket: trap.ticket, secret: "", name: `star.${RUN}` });
    const wrongSecret = await attachProof({ person: mallory, ticket: trap.ticket, secret: randomBytes(32).toString("base64url"), name: `star.${RUN}` });
    check("the ticket without the secret, or with another secret: refused", !noSecret.ok && !wrongSecret.ok && wrongSecret.said === ATTEMPT_OVER && (await entryOf(mallory, "tiktok")) === undefined);
    const otherSignIn = await attachProof({ person: { id: mallory.id, sessionId: `${mallory.sessionId}-another-phone` }, ticket: trap.ticket, secret: trap.secret, name: `star.${RUN}` });
    check("the same person signed in on another phone: refused", !otherSignIn.ok && otherSignIn.said === ATTEMPT_OVER && (await entryOf(mallory, "tiktok")) === undefined);

    console.log("\n3. Once, in time, and for what it was started for");
    const ines = await host("ines");
    const before = asked;
    const open = await beginAttempt({ person: ines, network: "tiktok", purpose: "proof", secretPrint: printOf(randomBytes(32).toString("base64url")) });
    const changed = await noteReturn({ network: "tiktok", state: `${open!.state}x`, ask: async () => (asked++, [account("ines")]) });
    check("a changed value on an open try: no ticket, and the company is not asked", changed === null && asked === before);
    const atOnce = await Promise.all([1, 2].map(() => noteReturn({ network: "tiktok", state: open!.state, ask: async () => (asked++, [account("ines")]) })));
    check("the right value still works after that; two returns at the same moment: one ticket, and the company is asked once", atOnce.filter((one) => one !== null).length === 1 && asked === before + 1, atOnce.length);
    const againBefore = asked;
    const again = await noteReturn({ network: "tiktok", state: trap.state, ask: async () => (asked++, [account("ines")]) });
    check("a second return of a try already come back: no ticket, and the company is not asked", again === null && asked === againBefore);
    const before2 = asked;
    const slowSecret = randomBytes(32).toString("base64url");
    const slow = await beginAttempt({ person: ines, network: "tiktok", purpose: "proof", secretPrint: printOf(slowSecret) });
    const tooLate = await noteReturn({ network: "tiktok", state: slow!.state, now: later(ATTEMPT_MINUTES + 1), ask: async () => (asked++, [account("ines")]) });
    check("a return after the ten minutes: no ticket, and the company is not asked", tooLate === null && asked === before2);
    const otherCompany = await noteReturn({ network: "instagram", state: slow!.state, ask: async () => (asked++, [account("ines")]) });
    check("a value of a TikTok try coming back as Instagram's: no ticket", otherCompany === null && asked === before2);
    const inTime = await upToTheReturn(ines, "tiktok", [account("ines")]);
    const lateYes = await attachProof({ person: ines, ticket: inTime.ticket, secret: inTime.secret, name: `ines.${RUN}`, now: later(ATTEMPT_MINUTES + 1) });
    check("a yes after the ten minutes: refused", !lateYes.ok && lateYes.said === ATTEMPT_OVER && (await entryOf(ines, "tiktok")) === undefined);
    const both = await Promise.all([1, 2].map(() => attachProof({ person: ines, ticket: inTime.ticket, secret: inTime.secret, name: `ines.${RUN}` })));
    check("two yeses at the same moment: one attaches, the other is refused", both.filter((one) => one.ok).length === 1 && both.filter((one) => one.said === ATTEMPT_OVER).length === 1, both);
    const forPhoto = await upToTheReturn(ines, "tiktok", [account("ines-2")], "photo");
    const lookAsPhoto = await lookAtAttempt({ person: ines, ticket: forPhoto.ticket, secret: forPhoto.secret, purpose: "photo" });
    const asProof = await attachProof({ person: ines, ticket: forPhoto.ticket, secret: forPhoto.secret, name: `ines-2.${RUN}` });
    const lookAsProof = await lookAtAttempt({ person: ines, ticket: forPhoto.ticket, secret: forPhoto.secret, purpose: "proof" });
    check("a try started for the photo (whose ticket works for the photo) cannot be used for the proof", "name" in lookAsPhoto && !asProof.ok && asProof.said === ATTEMPT_OVER && "refused" in lookAsProof && (await entryOf(ines, "tiktok"))?.providerAccountId === `id-${RUN}-ines`);
    const older = await upToTheReturn(ines, "tiktok", [account("ines-3")]);
    await upToTheReturn(ines, "tiktok", [account("ines-4")]);
    const olderYes = await attachProof({ person: ines, ticket: older.ticket, secret: older.secret, name: `ines-3.${RUN}` });
    check("a newer try ends the one before", !olderYes.ok && olderYes.said === ATTEMPT_OVER);
    await Promise.all([1, 2, 3].map(() => beginAttempt({ person: ines, network: "instagram", purpose: "photo", secretPrint: printOf(randomBytes(32).toString("base64url")) })));
    const openNow = (await db.select().from(schema.appSignInAttempts).where(and(eq(schema.appSignInAttempts.userId, ines.id), eq(schema.appSignInAttempts.network, "instagram"), eq(schema.appSignInAttempts.purpose, "photo")))).filter((row) => row.usedAt === null);
    check("three starts at the same moment leave one try open, not three", openNow.length === 1, openNow.length);
    const beforeNothing = asked;
    const nothing = await upToTheReturn(ines, "tiktok", null);
    check("the company gave no account (the person said no there, or it could not be asked): no ticket", nothing.ticket === null && asked === beforeNothing + 1);
    check("a fingerprint that is not one is not taken", (await beginAttempt({ person: ines, network: "tiktok", purpose: "proof", secretPrint: "abc" })) === null);

    console.log("\n4. The website's own refusals still hold at the yes");
    const pia = await host("pia");
    const paused = await upToTheReturn(pia, "tiktok", [account("pia")]);
    await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, pia.id));
    const whilePaused = await attachProof({ person: pia, ticket: paused.ticket, secret: paused.secret, name: `pia.${RUN}` });
    await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, pia.id));
    const afterPause = await attachProof({ person: pia, ticket: paused.ticket, secret: paused.secret, name: `pia.${RUN}` });
    check("a paused account at the moment of the yes: refused, nothing attached, and that try is over", !whilePaused.ok && whilePaused.said === "Your account cannot do this at the moment. Nothing was changed." && !afterPause.ok && afterPause.said === ATTEMPT_OVER && (await entryOf(pia, "tiktok")) === undefined, whilePaused);
    const taken = await upToTheReturn(pia, "tiktok", [account("hana")]);
    const takenYes = await attachProof({ person: pia, ticket: taken.ticket, secret: taken.secret, name: `hana.${RUN}` });
    check("an account already confirmed for another person: refused with the website's sentence", !takenYes.ok && takenYes.said === "That account is already confirmed for another person. If it is yours, write to us." && (await entryOf(pia, "tiktok")) === undefined, takenYes);

    console.log("\n5. Instagram, through Meta");
    const one = await upToTheReturn(pia, "instagram", [account("piaig")]);
    const oneLook = await lookAtAttempt({ person: pia, ticket: one.ticket, secret: one.secret, purpose: "proof" });
    const oneYes = await attachProof({ person: pia, ticket: one.ticket, secret: one.secret, name: `piaig.${RUN}` });
    check("one account shared: its name is told and, with the yes, it is confirmed", "name" in oneLook && oneLook.name === `piaig.${RUN}` && oneYes.ok && oneYes.said === `Instagram @piaig.${RUN} is confirmed.` && (await entryOf(pia, "instagram"))?.providerAccountId === `id-${RUN}-piaig`, oneYes);
    const several = await upToTheReturn(star, "instagram", [account("stara"), account("starb")]);
    const severalLook = await lookAtAttempt({ person: star, ticket: several.ticket, secret: several.secret, purpose: "proof" });
    const severalYes = await attachProof({ person: star, ticket: several.ticket, secret: several.secret, name: `stara.${RUN}` });
    check("several shared and none of them hers already: the website's sentence, and nothing attached", "refused" in severalLook && severalLook.refused === SEVERAL_INSTAGRAM_SHARED && !severalYes.ok && (await entryOf(star, "instagram")) === undefined, severalLook);
    const hers = await upToTheReturn(pia, "instagram", [account("other"), account("piaig")]);
    const hersLook = await lookAtAttempt({ person: pia, ticket: hers.ticket, secret: hers.secret, purpose: "proof" });
    check("several shared, one of them the account already on her page: that one is named", "name" in hersLook && hersLook.name === `piaig.${RUN}`, hersLook);
    // The guard inside the website's own saving, reached directly: with her profile locked the account chosen is
    // the one on her page, and she said yes to another name. Nothing is saved.
    const beforeGuard = await entryOf(pia, "instagram");
    const guarded = await confirmInstagramBySignIn({ userId: pia.id, shared: [account("other"), account("piaig")], saidYesTo: `other.${RUN}` }).then(() => "saved", (error: unknown) => (error instanceof ProfileError ? error.message : "another error"));
    const afterGuard = await entryOf(pia, "instagram");
    check("the account chosen with her profile locked is not the one she said yes to: refused there, and her page is as it was", guarded === SIGN_IN_NOT_THE_ONE && afterGuard?.providerAccountId === beforeGuard?.providerAccountId && afterGuard?.confirmedAt?.getTime() === beforeGuard?.confirmedAt?.getTime(), guarded);
    // Between the look and the yes her page changes: the account on it is removed. The choice among the two shared
    // accounts is made again at the yes, with her profile locked, and is no longer the one she said yes to.
    await db.delete(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, pia.id), eq(schema.socialAccounts.network, "instagram")));
    const changedPage = await attachProof({ person: pia, ticket: hers.ticket, secret: hers.secret, name: `piaig.${RUN}` });
    check("her page changed between the look and the yes: the website's own refusal, and nothing is attached", !changedPage.ok && changedPage.said === SEVERAL_INSTAGRAM_SHARED && (await entryOf(pia, "instagram")) === undefined, changedPage);

    console.log("\n6. What is kept");
    const rows = await db.select().from(schema.appSignInAttempts).where(like(schema.appSignInAttempts.userId, `asi-${RUN}-%`));
    const text = JSON.stringify(rows);
    const kept = rows.find((row) => row.stateHash === printOf(good.state));
    check("no secret, no ticket and no value sent to a company is kept as it is: only their fingerprints", rows.length > 8 && kept?.secretHash === printOf(good.secret) && kept.ticketHash === printOf(good.ticket ?? "") && ![good, trap, inTime, forPhoto, one].some((made) => text.includes(made.secret) || text.includes(made.ticket ?? "-") || text.includes(made.state)));
  } finally {
    const mine = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, `asi-${RUN}-%`));
    for (const one of mine) {
      await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, one.id));
      await db.delete(schema.hostProfiles).where(eq(schema.hostProfiles.userId, one.id));
      await db.delete(schema.user).where(eq(schema.user.id, one.id));
    }
    const [left] = await db.select({ id: schema.appSignInAttempts.id }).from(schema.appSignInAttempts).where(like(schema.appSignInAttempts.userId, `asi-${RUN}-%`));
    check("afterwards: what this run made is removed, its tries with its people", left === undefined);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
