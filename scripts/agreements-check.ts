/**
 * Testing tool: the legal documents in the app and the proof of who accepted what
 * (plans/46-agreements-live.md, parts 1 and 2), against the local database. It makes its own people,
 * touches no other account, needs neither Stripe nor the video service, and removes what it made.
 *
 * Usage: npx tsx scripts/agreements-check.ts
 *
 * With --app=http://localhost:3000 it also asks the running app for the seven document pages.
 * What only a browser shows (the welcome step and the Hosting page as a logged-in person sees
 * them) is not covered here; it is tried by hand.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const APP = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? null;
const RUN = randomUUID().slice(0, 8);
const DAY = 24 * 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const A = await import("../src/legal/accept");
  const R = await import("../src/legal/registry");
  const P = await import("../src/lib/profiles/profiles");
  const closing = await import("../src/lib/profiles/closing");

  const made: string[] = [];
  const emailOf = (name: string) => `agreecheck-${RUN}-${name}@example.test`;
  async function person(name: string, extra: Partial<typeof schema.user.$inferInsert> = {}) {
    const id = `ag-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Person ${name}`, email: emailOf(name), emailVerified: true, ...extra });
    made.push(id);
    return { id, name: `Person ${name}`, email: emailOf(name) };
  }
  const userNow = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];
  const linesOf = async (id: string) => db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, id)).orderBy(schema.agreementAcceptances.acceptedAt, schema.agreementAcceptances.document);
  const mailTo = async (name: string, subject: string) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, emailOf(name)), like(schema.emailOutbox.subject, `%${subject}%`)));
  const refusal = async (attempt: Promise<unknown>): Promise<string | null> => attempt.then(() => null, (error: Error) => error.message);
  const shownNow = (occasion: "sign_up" | "hosting", now = new Date()) => Object.fromEntries(R.agreementsToAccept(occasion, now).map((a) => [a.name, a.version]));

  try {
    console.log("\n1. Finishing sign-up");
    {
      const ann = await person("ann");
      const now = new Date();
      check("a form that names no versions writes nothing", (await A.acceptGeneralAgreements({ userId: ann.id, adult: true, shown: {}, timeZone: "UTC", now })) === "changed" && (await linesOf(ann.id)).length === 0 && (await userNow(ann.id)).termsVersion === null);
      check("nor does one that names an older version of one of the three", (await A.acceptGeneralAgreements({ userId: ann.id, adult: true, shown: { ...shownNow("sign_up"), "payment-terms": "2020-01-01" }, timeZone: "UTC", now })) === "changed" && (await linesOf(ann.id)).length === 0);
      check("what a form carries is read back as it was written", JSON.stringify(A.readShown(A.shownValue(R.agreementsToAccept("sign_up", now)))) === JSON.stringify(shownNow("sign_up")) && JSON.stringify(A.readShown("nonsense@1|terms-of-service")) === "{}");

      const first = await A.acceptGeneralAgreements({ userId: ann.id, adult: true, shown: shownNow("sign_up"), timeZone: "America/New_York", now });
      check("with the versions in effect it answers that it is done", first === "done");
      const lines = await linesOf(ann.id);
      const after = await userNow(ann.id);
      check("finishing sign-up writes one line for each of the three documents, as a sign-up", lines.length === 3 && lines.every((line) => line.occasion === "sign_up" && line.version === shownNow("sign_up", now)[line.document]) && lines.map((line) => line.document).sort().join() === "community-rules,payment-terms,terms-of-service", JSON.stringify(lines.map((l) => [l.document, l.version, l.occasion])));
      check("and the stamp, the moment, 18 or older and the time zone on the person's own line, in the same step", after.termsVersion === R.generalStamp(now) && after.termsAcceptedAt?.getTime() === now.getTime() && after.adultConfirmedAt?.getTime() === now.getTime() && after.timeZone === "America/New_York");
      check("every line carries the same moment", lines.every((line) => line.acceptedAt.getTime() === now.getTime()));

      const later = new Date(now.getTime() + 5_000);
      const second = await A.acceptGeneralAgreements({ userId: ann.id, adult: true, shown: shownNow("sign_up"), timeZone: "Europe/London", now: later });
      const again = await linesOf(ann.id);
      const twice = await userNow(ann.id);
      check("pressing a second time answers \"already\", writes no new line, and leaves the first moment and the first time zone as they were", second === "already" && again.length === 3 && again.every((line) => line.acceptedAt.getTime() === now.getTime()) && twice.adultConfirmedAt?.getTime() === now.getTime() && twice.termsAcceptedAt?.getTime() === now.getTime() && twice.timeZone === "America/New_York");

      // Nobody is asked for a time zone: the browser or the phone sends its own, and a bad one is no reason to refuse.
      const nowhere = await person("nowhere");
      check("a time zone that is no zone does not stop sign-up: the step is done, with its three lines, and no zone is saved", (await A.acceptGeneralAgreements({ userId: nowhere.id, adult: true, shown: shownNow("sign_up"), timeZone: "Mars/Olympus", now })) === "done" && (await linesOf(nowhere.id)).length === 3 && (await userNow(nowhere.id)).timeZone === null);

      const unverified = await person("unverified", { emailVerified: false });
      const closed = await person("closed", { closedAt: new Date() });
      check("someone whose email address is not confirmed cannot accept, and neither can a closed account", (await A.acceptGeneralAgreements({ userId: unverified.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC", now })) === "gone" && (await A.acceptGeneralAgreements({ userId: closed.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC", now })) === "gone" && (await linesOf(unverified.id)).length + (await linesOf(closed.id)).length === 0);
      // On the sign-up form (plans/112-sign-up-on-one-page.md): the tick and the documents stand beside "Create account", so the
      // acceptance is written when the account is made, before its email address is confirmed.
      const fresh = await person("fresh", { emailVerified: false });
      const atSignUp = await A.acceptGeneralAgreements({ userId: fresh.id, adult: true, shown: shownNow("sign_up"), timeZone: "Europe/London", now, atSignUp: true });
      const freshLines = await linesOf(fresh.id);
      const freshNow = await userNow(fresh.id);
      check("on the sign-up form an address not confirmed yet does accept: three lines as a sign-up", atSignUp === "done" && freshLines.length === 3 && freshLines.every((line) => line.occasion === "sign_up" && line.acceptedAt.getTime() === now.getTime()));
      check("with the stamp, 18 or older and the time zone on the person's line, and the address still not confirmed", freshNow.termsVersion === R.generalStamp(now) && freshNow.adultConfirmedAt?.getTime() === now.getTime() && freshNow.timeZone === "Europe/London" && freshNow.emailVerified === false);
      const half = await person("half", { emailVerified: false });
      check("there too a missing tick, or an older version, writes nothing", (await A.acceptGeneralAgreements({ userId: half.id, adult: false, shown: shownNow("sign_up"), timeZone: "UTC", now, atSignUp: true })) === "boxes" && (await A.acceptGeneralAgreements({ userId: half.id, adult: true, shown: { ...shownNow("sign_up"), "payment-terms": "2020-01-01" }, timeZone: "UTC", now, atSignUp: true })) === "changed" && (await linesOf(half.id)).length === 0 && (await userNow(half.id)).termsVersion === null);
      check("and a closed account is refused there as well", (await A.acceptGeneralAgreements({ userId: closed.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC", now, atSignUp: true })) === "gone");
    }

    console.log("\n2. A new version");
    {
      const bob = await person("bob");
      const now = new Date();
      await A.acceptGeneralAgreements({ userId: bob.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC", now });
      const before = R.generalStamp(now);
      // The versions in effect before the made-up one: what an old page showed.
      const shownBefore = shownNow("sign_up", now);
      const day = (offsetDays: number) => new Date(now.getTime() + offsetDays * DAY).toISOString().slice(0, 10);
      const versions = R.DOCUMENTS["terms-of-service"].versions;
      const texts = R.TEXTS["terms-of-service"];
      // A made-up next version of the Terms, only inside this run: first still to come, then in effect.
      const next = { version: "2099-01-01", effectiveFrom: day(40), addedOn: day(0), draft: true, summary: "A change made up for this check." };
      versions.push(next);
      texts[next.version] = "# Terms of Service\n\nA version made up for this check.";
      try {
        check("a version whose day has not come changes nothing yet: the stamp stays, and it is named as coming", R.generalStamp(now) === before && R.comingVersion("terms-of-service", now)?.version === "2099-01-01" && R.currentVersion("terms-of-service", now).version === shownBefore["terms-of-service"]);
        // While it is coming, nobody is emailed about it (the founder, 24 December 2026): not someone who finishes the
        // welcome step, and not someone who accepts on the sign-up form (plans/112-sign-up-on-one-page.md). Both get their three lines.
        const sue = await person("sue", { emailVerified: false });
        const tom = await person("tom");
        await A.acceptGeneralAgreements({ userId: sue.id, adult: true, shown: shownNow("sign_up", now), timeZone: "UTC", now, atSignUp: true });
        await A.acceptGeneralAgreements({ userId: tom.id, adult: true, shown: shownNow("sign_up", now), timeZone: "UTC", now });
        const mailFor = async (name: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, emailOf(name)))).length;
        check("someone who accepts on the sign-up form, or on the welcome step, while a version is coming gets the three lines and no email about it", (await mailFor("sue")) === 0 && (await mailFor("tom")) === 0 && (await linesOf(sue.id)).length === 3 && (await linesOf(tom.id)).length === 3, `${await mailFor("sue")} ${await mailFor("tom")}`);
        // Its day is today. (The first version's own day is the day these documents were written, so a day before that would not do.)
        next.effectiveFrom = day(0);
        check("from its day the stamp is another one, so the person is asked again", R.generalStamp(now) !== before && (await userNow(bob.id)).termsVersion === before);
        check("the versions the old page showed are refused now", (await A.acceptGeneralAgreements({ userId: bob.id, adult: true, shown: shownBefore, timeZone: "UTC", now })) === "changed");
        const later = new Date(now.getTime() + 60_000);
        // The browser says another zone this time: the one already saved stays.
        await A.acceptGeneralAgreements({ userId: bob.id, adult: true, shown: shownNow("sign_up", later), timeZone: "Europe/London", now: later });
        const lines = await linesOf(bob.id);
        const added = lines.filter((line) => line.version === "2099-01-01");
        check("accepting it adds one line for the new version, as a new version, and keeps the three old lines with their moment", lines.length === 4 && added.length === 1 && added[0].document === "terms-of-service" && added[0].occasion === "new_version" && lines.filter((line) => line.version !== "2099-01-01").every((line) => line.acceptedAt.getTime() === now.getTime() && line.occasion === "sign_up"));
        const after = await userNow(bob.id);
        check("the stamp is the new one, and the day they first said 18 or older stays", after.termsVersion === R.generalStamp(later) && after.adultConfirmedAt?.getTime() === now.getTime() && after.termsAcceptedAt?.getTime() === later.getTime());
        check("and so does the time zone they had saved, whatever the browser sent this time", after.timeZone === "UTC", String(after.timeZone));
      } finally {
        versions.pop();
        delete texts[next.version];
      }
      check("(afterwards the list of documents is as it was)", R.registryProblems().length === 0 && R.generalStamp(now) === before);
    }

    console.log("\n3. Applying to host");
    const decider = await person("decider");
    {
      const cara = await person("cara");
      const details = { handle: `ag${RUN}cara`, displayName: "Cara Check", about: "", pricePer15Cents: 2000, country: "US", languages: ["en"] };
      const profileOf = async (id: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, id)))[0];
      check("without the tick for the Host Agreement an application is refused, and no profile is made", /tick the box/.test((await refusal(P.createHostProfile(cara.id, { ...details, sellerKind: "private", agreements: null }))) ?? "") && !(await profileOf(cara.id)));
      check("without saying business or private it is refused too", /business or as a private person/.test((await refusal(P.createHostProfile(cara.id, { ...details, sellerKind: "", agreements: shownNow("hosting") }))) ?? "") && !(await profileOf(cara.id)));
      check("and with a Host Agreement version that is not the one in effect: no profile and no line", (await refusal(P.createHostProfile(cara.id, { ...details, sellerKind: "private", agreements: { "host-agreement": "2020-01-01" } }))) === A.STALE_AGREEMENTS && !(await profileOf(cara.id)) && (await linesOf(cara.id)).length === 0);
      await P.createHostProfile(cara.id, { ...details, sellerKind: "business", agreements: shownNow("hosting") });
      const lines = await linesOf(cara.id);
      // Two lines: the Host Agreement, and the Identity Check Notice, which its section 2.1b names (the founder, 29 December 2026).
      check("with both, the profile is made with her answer, and the Host Agreement's line is written with it", (await profileOf(cara.id))?.sellerKind === "business" && lines.filter((line) => line.document === "host-agreement").length === 1 && lines.every((line) => line.occasion === "host_application") && (await A.holdsHostAgreement(cara.id, new Date())));
      check("and with it a line for the Identity Check Notice in effect: she has agreed to it, and is not asked again under her buttons", lines.length === 2 && lines.some((line) => line.document === "identity-check-notice" && line.version === R.currentVersion("identity-check-notice", new Date()).version) && (await A.holdsIdentityNotice(cara.id, new Date())), JSON.stringify(lines.map((line) => [line.document, line.version])));
      check("her page says how she offers calls", (await P.sellerLine(cara.id, "Cara Check")) === "Cara Check says these calls are offered as a business.");
      await P.updateHostProfile(cara.id, { displayName: "Cara Check", about: "", pricePer15Cents: 2000, languages: ["en"], sellerKind: "private" });
      check("she can change her answer, and a form that does not ask leaves it alone", /private person, not as a business/.test((await P.sellerLine(cara.id, "Cara Check")) ?? "") && (await P.updateHostProfile(cara.id, { displayName: "Cara Check", about: "", pricePer15Cents: 2000, languages: ["en"] }).then(() => profileOf(cara.id)))?.sellerKind === "private");

      // A host from before all this: made directly, as she was then.
      const old = await person("old");
      await db.insert(schema.hostProfiles).values({ userId: old.id, handle: `ag${RUN}old`, handleKey: `ag${RUN}old`, displayName: "Old Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
      check("a host from before has said nothing: her page says nothing about it, and she does not hold the Host Agreement", (await P.sellerLine(old.id, "Old Host")) === null && !(await A.holdsHostAgreement(old.id, new Date())));
      check("the box on her Hosting page needs both answers", /tick the box/.test((await refusal(P.answerHostBox(old.id, { sellerKind: "private", agreements: null }))) ?? "") && /business or as a private person/.test((await refusal(P.answerHostBox(old.id, { sellerKind: "", agreements: shownNow("hosting") }))) ?? ""));
      await P.answerHostBox(old.id, { sellerKind: "private", agreements: shownNow("hosting") });
      const oldLines = await linesOf(old.id);
      check("answering it writes her line, the notice's line with it, and her answer", oldLines.length === 2 && oldLines.every((line) => line.occasion === "host_new_version") && oldLines.map((line) => line.document).sort().join() === "host-agreement,identity-check-notice" && (await A.holdsHostAgreement(old.id, new Date())) && (await profileOf(old.id))?.sellerKind === "private");

      // A new version of the Host Agreement is asked for on the welcome step, the next time she opens Connect
      // (plans/91): of a host who accepted an earlier version, and of nobody else.
      {
        const owes = async (id: string, at: Date) => (await db.select({ owes: A.owesNewHostAgreement(at) }).from(schema.user).where(eq(schema.user.id, id)))[0].owes;
        const hostLines = async (id: string) => (await linesOf(id)).filter((line) => line.document === "host-agreement");
        const signedUp = async (name: string) => {
          const one = await person(name);
          await A.acceptGeneralAgreements({ userId: one.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC" });
          return one;
        };
        const dana = await signedUp("newversion-dana");
        await P.createHostProfile(dana.id, { handle: `ag${RUN}dana`, displayName: "Dana Check", about: "", pricePer15Cents: 2000, country: "US", languages: ["en"], sellerKind: "private", agreements: shownNow("hosting") });
        // Made directly, with no line for the Host Agreement at all, as a check script makes its hosts.
        const bare = await signedUp("newversion-bare");
        await db.insert(schema.hostProfiles).values({ userId: bare.id, handle: `ag${RUN}bare`, handleKey: `ag${RUN}bare`, displayName: "Bare Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
        // Both at once: a host whose general documents are an older version too.
        const eve = await signedUp("newversion-eve");
        await P.createHostProfile(eve.id, { handle: `ag${RUN}eve`, displayName: "Eve Check", about: "", pricePer15Cents: 2000, country: "US", languages: ["en"], sellerKind: "private", agreements: shownNow("hosting") });
        const guest = await signedUp("newversion-guest");
        const before = new Date();
        const heldBefore = shownNow("hosting", before);
        check("a host who holds the Host Agreement in effect owes nothing, and the welcome step has nothing to write for her", !(await owes(dana.id, before)) && (await A.acceptGeneralAgreements({ userId: dana.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC" })) === "already");

        const versions = R.DOCUMENTS["host-agreement"].versions;
        const texts = R.TEXTS["host-agreement"];
        const next = { version: "2099-02-01", effectiveFrom: new Date(before.getTime() + 40 * DAY).toISOString().slice(0, 10), addedOn: before.toISOString().slice(0, 10), draft: true, summary: "A change made up for this check." };
        versions.push(next);
        texts[next.version] = "# Host Agreement\n\nA version made up for this check.";
        try {
          check("a version whose day has not come asks nothing of her yet", !(await owes(dana.id, before)));
          next.effectiveFrom = before.toISOString().slice(0, 10);
          const now = new Date();
          check("from its day she owes it; a host with no line at all does not (her Hosting page's box asks her), nor does someone who is not a host", (await owes(dana.id, now)) === true && (await owes(bare.id, now)) === false && (await owes(guest.id, now)) === false, `${await owes(dana.id, now)} ${await owes(bare.id, now)} ${await owes(guest.id, now)}`);
          const stampBefore = (await userNow(dana.id)).termsAcceptedAt?.getTime();
          check("a step that did not show the Host Agreement, or showed the earlier version, writes nothing", (await A.acceptGeneralAgreements({ userId: dana.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC" })) === "changed" && (await A.acceptGeneralAgreements({ userId: dana.id, adult: true, shown: heldBefore, timeZone: "UTC" })) === "changed" && (await hostLines(dana.id)).length === 1 && (await owes(dana.id, new Date())) === true);
          // Without the tick "18 or older": a host who only owes a new Host Agreement is not asked for it again.
          const done = await A.acceptGeneralAgreements({ userId: dana.id, adult: false, shown: shownNow("hosting"), timeZone: "Europe/London" });
          const lines = await hostLines(dana.id);
          const added = lines.find((line) => line.version === "2099-02-01");
          check("pressing the button writes one line for the new version, as a new version, and keeps the earlier line", done === "done" && lines.length === 2 && added?.occasion === "host_new_version" && lines.some((line) => line.version === heldBefore["host-agreement"] && line.occasion === "host_application"), `${done} ${JSON.stringify(lines.map((l) => [l.version, l.occasion]))}`);
          check("nothing of her general documents is touched: the moment she accepted them and her time zone stay", (await userNow(dana.id)).termsAcceptedAt?.getTime() === stampBefore && (await userNow(dana.id)).timeZone === "UTC" && (await linesOf(dana.id)).length === 6);
          // (Six lines: the three general documents, the two versions of the Host Agreement, and the Identity Check Notice, written once with the first of them.)
          check("she owes nothing more, holds the version in effect, and a second press writes nothing", (await owes(dana.id, new Date())) === false && (await A.holdsHostAgreement(dana.id, new Date())) && (await A.acceptGeneralAgreements({ userId: dana.id, adult: true, shown: shownNow("hosting"), timeZone: "UTC" })) === "already" && (await hostLines(dana.id)).length === 2);

          // Both on one screen: her stamp is set back by hand, as if the general documents had a new version too.
          // And one of her three lines is taken away, so that the press has a general line to write.
          await db.update(schema.user).set({ termsVersion: "an-older-stamp" }).where(eq(schema.user.id, eve.id));
          await db.delete(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, eve.id), eq(schema.agreementAcceptances.document, "payment-terms")));
          check("a host who owes both is refused when only one of the two was shown, and nothing is written", (await A.acceptGeneralAgreements({ userId: eve.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC" })) === "changed" && (await A.acceptGeneralAgreements({ userId: eve.id, adult: true, shown: shownNow("hosting"), timeZone: "UTC" })) === "changed" && (await hostLines(eve.id)).length === 1 && (await userNow(eve.id)).termsVersion === "an-older-stamp");
          check("with general documents owed too, both shown but no tick: she is asked for the tick, and nothing is written", (await A.acceptGeneralAgreements({ userId: eve.id, adult: false, shown: { ...shownNow("sign_up"), ...shownNow("hosting") }, timeZone: "UTC" })) === "boxes" && (await hostLines(eve.id)).length === 1 && (await userNow(eve.id)).termsVersion === "an-older-stamp");
          const both = await A.acceptGeneralAgreements({ userId: eve.id, adult: true, shown: { ...shownNow("sign_up"), ...shownNow("hosting") }, timeZone: "UTC" });
          check("one press with both shown writes both: the stamp, the missing general line as a new version, and the Host Agreement's line", both === "done" && (await linesOf(eve.id)).some((line) => line.document === "payment-terms" && line.occasion === "new_version") && (await userNow(eve.id)).termsVersion === R.generalStamp(new Date()) && (await hostLines(eve.id)).some((line) => line.version === "2099-02-01" && line.occasion === "host_new_version") && (await owes(eve.id, new Date())) === false, both);
        } finally {
          versions.pop();
          delete texts[next.version];
        }
        check("(afterwards the list of documents is as it was)", R.registryProblems().length === 0 && JSON.stringify(shownNow("hosting")) === JSON.stringify(heldBefore));
      }

      // A host who passed the identity check under an earlier Identity Check Notice (plans/62-stand-in-hosts.md, part 2,
      // decision 19): the box asks her for the notice in effect too, and one tick accepts both.
      const earlier = await person("earlier");
      await db.insert(schema.hostProfiles).values({ userId: earlier.id, handle: `ag${RUN}earlier`, handleKey: `ag${RUN}earlier`, displayName: "Earlier Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
      await P.answerHostBox(earlier.id, { sellerKind: "private", agreements: shownNow("hosting") });
      const noticeNow = R.currentVersion("identity-check-notice", new Date()).version;
      // Accepting the Host Agreement in the box accepted the notice in effect too. For what follows that line is
      // taken away, as if the notice had changed since: only then can she "owe" a notice.
      check("answering the box wrote the notice's line with the Host Agreement's", await A.holdsIdentityNotice(earlier.id, new Date()));
      await db.delete(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, earlier.id), eq(schema.agreementAcceptances.document, "identity-check-notice")));
      const boxNames = async (id: string) => (await A.hostBoxAgreements(id, new Date())).map((one) => `${one.name}@${one.version}`).join();
      check("a host who never passed the identity check owes no notice: her box names the Host Agreement only", !(await A.owesIdentityNotice(earlier.id, new Date())) && (await boxNames(earlier.id)) === `host-agreement@${shownNow("hosting")["host-agreement"]}`);
      await db.insert(schema.identityChecks).values({ userId: earlier.id, stripeSessionId: `vs_agreecheck_${randomUUID()}`, status: "verified", adult: true, noticeVersion: "2026-11-20" });
      await db.insert(schema.agreementAcceptances).values({ userId: earlier.id, document: "identity-check-notice", version: "2026-11-20", occasion: "identity_check", acceptedAt: new Date() });
      check("once she has passed under an earlier notice, she owes the one in effect, and her box names both documents", (await A.owesIdentityNotice(earlier.id, new Date())) && !(await A.holdsIdentityNotice(earlier.id, new Date())) && (await boxNames(earlier.id)) === `host-agreement@${shownNow("hosting")["host-agreement"]},identity-check-notice@${noticeNow}`);
      check("a box that did not show the notice in effect is refused, and nothing is written", (await refusal(P.answerHostBox(earlier.id, { sellerKind: "business", agreements: shownNow("hosting") }))) === A.STALE_AGREEMENTS && (await refusal(P.answerHostBox(earlier.id, { sellerKind: "business", agreements: { ...shownNow("hosting"), "identity-check-notice": "2026-11-20" } }))) === A.STALE_AGREEMENTS && (await A.owesIdentityNotice(earlier.id, new Date())) && (await profileOf(earlier.id))?.sellerKind === "private");
      await P.answerHostBox(earlier.id, { sellerKind: "private", agreements: { ...shownNow("hosting"), "identity-check-notice": noticeNow } });
      const noticeLines = (await linesOf(earlier.id)).filter((line) => line.document === "identity-check-notice" && line.version === noticeNow);
      check("one tick for both: the notice's line is written, and she owes nothing more", noticeLines.length === 1 && noticeLines[0].occasion === "host_new_version" && (await A.holdsIdentityNotice(earlier.id, new Date())) && !(await A.owesIdentityNotice(earlier.id, new Date())));

      console.log("\n4. The reason for a decision");
      check("declining without a rule and a sentence is refused", /Choose the rule/.test((await refusal(P.decideProfile({ userId: cara.id, decision: "declined", by: decider.id }))) ?? "") && /Choose the rule/.test((await refusal(P.decideProfile({ userId: cara.id, decision: "declined", by: decider.id, reason: { ruleKey: "impersonation", note: "  " } }))) ?? "") && (await profileOf(cara.id))?.status === "pending");
      await P.decideProfile({ userId: cara.id, decision: "declined", by: decider.id, reason: { ruleKey: "impersonation", note: "The name on the page is not the name on the confirmed account." } });
      const declined = await profileOf(cara.id);
      const told = await mailTo("cara", "was not approved");
      const reason = "No pretending to be someone else. The name on the page is not the name on the confirmed account.";
      check("with them, the reason is saved with the decision", declined?.status === "declined" && declined.decidedReason === reason, String(declined?.decidedReason));
      check("and the host is told it by email, in the same step", told.length === 1 && told[0].body.includes(`The reason:\n\n${reason}`));
      await P.decideProfile({ userId: cara.id, decision: "declined", by: decider.id, reason: { ruleKey: "scam", note: "Another reason, given the second time." } });
      const repeated = await profileOf(cara.id);
      check("the same decision given again changes nothing: the first reason and its moment stay, and no second email goes out", repeated?.decidedReason === reason && repeated.decidedAt?.getTime() === declined?.decidedAt?.getTime() && (await mailTo("cara", "was not approved")).length === 1);
      await P.updateHostProfile(cara.id, { displayName: "Cara Check", about: "Changed, and sent in again.", pricePer15Cents: 2000, languages: ["en"] });
      // plans/62-stand-in-hosts.md, decision 26: an edit never changes where a page stands, or it would make a declined page live again by itself.
      check("a declined page that its host edits stays declined, and keeps the reason it was given", (await profileOf(cara.id))?.status === "declined" && (await profileOf(cara.id))?.decidedReason === reason && (await profileOf(cara.id))?.about === "Changed, and sent in again.");
      check("the email she got no longer promises another look after an edit: it says where to write", !told[0].body.includes("look at it again") && told[0].body.includes("If you think this is a mistake, write to"));
      await P.decideProfile({ userId: old.id, decision: "suspended", by: decider.id, reason: { ruleKey: "scam", note: `Asked customers for money outside ${APP_NAME}.` } });
      const suspendedMail = await mailTo("old", "has been suspended");
      check("a suspension carries its reason too, on the page and in the email", (await profileOf(old.id))?.decidedReason === `No scams. Asked customers for money outside ${APP_NAME}.` && suspendedMail.length === 1 && suspendedMail[0].body.includes(`The reason:\n\nNo scams. Asked customers for money outside ${APP_NAME}.`));
    }

    console.log("\n5. The identity check's notice");
    {
      const dan = await person("dan");
      const now = new Date();
      check("a page that showed no notice, or an older one, starts nothing", (await refusal(A.acceptIdentityNotice({ userId: dan.id, shown: {}, now }))) === A.STALE_AGREEMENTS && (await refusal(A.acceptIdentityNotice({ userId: dan.id, shown: { "identity-check-notice": "2020-01-01" }, now }))) === A.STALE_AGREEMENTS && (await linesOf(dan.id)).length === 0);
      const version = await A.acceptIdentityNotice({ userId: dan.id, shown: { "identity-check-notice": R.currentVersion("identity-check-notice", now).version }, now });
      const lines = await linesOf(dan.id);
      check("agreeing to the notice writes its line and gives back the version for the check's own line", version === R.currentVersion("identity-check-notice", now).version && lines.length === 1 && lines[0].document === "identity-check-notice" && lines[0].occasion === "identity_check" && lines[0].acceptedAt.getTime() === now.getTime());
      await A.acceptIdentityNotice({ userId: dan.id, shown: { "identity-check-notice": version }, now: new Date(now.getTime() + 1000) });
      check("a second check under the same notice keeps the first line as it is", (await linesOf(dan.id)).length === 1 && (await linesOf(dan.id))[0].acceptedAt.getTime() === now.getTime());
      // No line stands under the button of someone who has agreed (the founder, 29 December 2026), so their page's word is not asked for.
      check("someone who has agreed to the notice in effect is not asked again: a press that names no notice starts under that version, and writes nothing", (await A.acceptIdentityNotice({ userId: dan.id, shown: {}, now: new Date(now.getTime() + 2000) })) === version && (await linesOf(dan.id)).length === 1);
      await db.insert(schema.identityChecks).values({ userId: dan.id, stripeSessionId: `vs_agreecheck_${randomUUID()}`, status: "started", noticeVersion: version });
      check("and each check's own line can hold the version it was started under", (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, dan.id)))[0].noticeVersion === version);
    }

    console.log("\n6. Closing an account with a reason");
    {
      const eve = await person("eve");
      const fay = await person("fay");
      await closing.closeAccount({ userId: eve.id, by: decider.id, reason: `No scams. Took payment outside ${APP_NAME}, three reports.` });
      const mail = await mailTo("eve", "has been closed");
      check("the reason is saved, and the person is told it by email in the same step", (await userNow(eve.id)).closedReason === `No scams. Took payment outside ${APP_NAME}, three reports.` && mail.length === 1 && mail[0].body.includes(`The reason:\n\nNo scams. Took payment outside ${APP_NAME}, three reports.`));
      // A host's page that a closing suspends carries the closing's reason, not an older one.
      await db.insert(schema.hostProfiles).values({ userId: fay.id, handle: `ag${RUN}fay`, handleKey: `ag${RUN}fay`, displayName: "Fay Host", pricePer15Cents: 2000, status: "declined", decidedReason: "An older reason.", usConfirmedAt: new Date() });
      await closing.closeAccount({ userId: fay.id, by: decider.id, reason: "You asked us to close your account." });
      const fayPage = (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, fay.id)))[0];
      check("a host page suspended by a closing shows the closing's reason, not an older one", fayPage.status === "suspended" && fayPage.decidedReason === "Your account was closed. You asked us to close your account.", String(fayPage.decidedReason));
    }

    console.log("\n7. A coming version: nobody is emailed about it (the founder, 24 December 2026)");
    {
      const delivery = await import("../src/lib/notifications/delivery");
      const mine = `agreecheck-${RUN}-n-%`;
      const now = new Date();
      const day = (offsetDays: number) => new Date(now.getTime() + offsetDays * DAY).toISOString().slice(0, 10);
      const long = new Date(now.getTime() - 60 * DAY);
      const done = { adultConfirmedAt: long, termsAcceptedAt: long };
      const early = await person("n-early", done);
      const unfinished = await person("n-unfinished");
      const applicant = await person("n-applicant", done);
      const mailOf = async (who: { email: string }) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, who.email));
      const coming = () => JSON.stringify(R.DOCUMENT_NAMES.map((name) => [name, R.comingVersion(name, new Date())?.version ?? null]));
      const comingBefore = coming();

      // Made up, only inside this run. The Payment Terms: a published version in effect, and one coming in 40 days.
      // The Host Agreement: a version coming in 40 days.
      const payments = R.DOCUMENTS["payment-terms"].versions;
      const hosting = R.DOCUMENTS["host-agreement"].versions;
      // In effect from today: the real first version's own day is the day the documents were written, so an earlier day would sort before it.
      const inForce = { version: "2098-01-01", effectiveFrom: day(0), addedOn: day(0), draft: false, summary: "Made up for this check." };
      const next = { version: "2099-01-01", effectiveFrom: day(40), addedOn: day(0), draft: false, summary: "Refunds are explained in section 4. Made up for this check." };
      const nextHost = { version: "2099-01-01", effectiveFrom: day(40), addedOn: day(0), draft: false, summary: "Made up for this check." };
      // Real versions that are still to come on the day of this run (a draft named for a later day) are set aside for
      // this section and put back after it.
      const setAside: Array<{ list: Array<{ effectiveFrom: string }>; at: number; version: { effectiveFrom: string } }> = [];
      for (const document of Object.values(R.DOCUMENTS)) {
        const list = document.versions as Array<{ effectiveFrom: string }>;
        for (let at = list.length - 1; at >= 0; at--) if (list[at].effectiveFrom > day(0)) setAside.push({ list, at, version: list.splice(at, 1)[0] });
      }
      payments.push(inForce, next);
      hosting.push(nextHost);
      const madeUp = [["payment-terms", inForce], ["payment-terms", next], ["host-agreement", nextHost]] as const;
      for (const [name, version] of madeUp) R.TEXTS[name][version.version] = "# Made up\n\nA version made up for this check.";
      try {
        check("the coming versions are known: the document's page can say so", R.comingVersion("payment-terms", new Date())?.version === "2099-01-01" && R.comingVersion("host-agreement", new Date())?.version === "2099-01-01");
        // Someone who finishes signing up while a version is coming.
        const finished = await A.acceptGeneralAgreements({ userId: unfinished.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC" });
        const held = (await linesOf(unfinished.id)).find((line) => line.document === "payment-terms")?.version;
        check("someone who finishes signing up meanwhile accepts the version in effect, not a coming one", finished === "done" && held === "2098-01-01", `${finished} ${held}`);
        check("and is not emailed about the coming one", (await mailOf(unfinished)).length === 0, JSON.stringify((await mailOf(unfinished)).map((one) => one.subject)));
        // The same for someone who applies to host.
        await P.createHostProfile(applicant.id, { handle: `ag${RUN}napp`, displayName: "Notice Applicant", about: "", pricePer15Cents: 2000, country: "US", languages: ["en"], sellerKind: "private", agreements: A.hostAgreementShown(new Date()) });
        check("someone who applies to host meanwhile is not emailed about the coming Host Agreement", !(await mailOf(applicant)).some((one) => /agreement|will change/i.test(`${one.subject} ${one.dedupeKey ?? ""}`)), JSON.stringify((await mailOf(applicant)).map((one) => one.subject)));
        check("nothing with such an email's key is in the outbox for anyone of this run", (await db.select().from(schema.emailOutbox).where(and(like(schema.emailOutbox.to, mine), like(schema.emailOutbox.dedupeKey, "agreement-notice:%")))).length === 0);

        // Emails of that kind written by an older version of the app and still waiting are given up, never handed to
        // the sending service: one never tried, one that waits for another try, one whose sending was cut off (its
        // lease ran out), and a warning to the founders about a late notice. Written as they were: an email about an
        // event, running out on the version's day.
        const keyFor = (who: { id: string }) => `agreement-notice:payment-terms:2099-01-01:${day(40)}:${who.id}`;
        const retried = await person("n-retried", done);
        const cutOff = await person("n-cut-off", done);
        const founder = await person("n-founder");
        const waiting = { subject: "Our Payment Terms will change", body: "Made up for this check.", kind: "booking", expiresAt: new Date(`${day(40)}T00:00:00.000Z`), nextAttemptAt: new Date(Date.now() - 60_000) };
        await db.insert(schema.emailOutbox).values([
          { ...waiting, to: early.email, dedupeKey: keyFor(early) },
          { ...waiting, to: retried.email, dedupeKey: keyFor(retried), attempts: 2, firstTriedAt: new Date(Date.now() - 3_600_000), lastError: "500 made up for this check" },
          { ...waiting, to: cutOff.email, dedupeKey: keyFor(cutOff), status: "sending", attempts: 1, firstTriedAt: new Date(Date.now() - 600_000), leaseUntil: new Date(Date.now() - 300_000) },
          { ...waiting, to: founder.email, subject: "The notice of new terms needs you", dedupeKey: `agreement-notice-problem:late:agreement-notice:payment-terms:2099-01-01:${day(40)}:${founder.id}`, expiresAt: null },
        ] as (typeof schema.emailOutbox.$inferInsert)[]);
        const asked: string[] = [];
        const standIn = async (email: { to: string; subject: string }) => {
          asked.push(`${email.to} ${email.subject}`);
          return { ok: true, providerId: `agreecheck-${randomUUID()}` } as const;
        };
        for (let round = 0; round < 3; round++) await delivery.deliverEmails(new Date(), standIn, { toLike: mine });
        const old = await db.select().from(schema.emailOutbox).where(and(like(schema.emailOutbox.to, mine), like(schema.emailOutbox.dedupeKey, "agreement-notice%")));
        check(
          "the four written before and still waiting are given up as \"not sent by email\" (so the founder's page does not count them as failures), and none is handed to the sending service",
          old.length === 4 && old.every((one) => one.status === "failed" && one.lastError === `no longer wanted: ${delivery.CUT_FROM_EMAIL}`) && asked.length === 0,
          `${old.map((one) => `${one.status} ${one.lastError}`).join("; ")} / ${asked.join("; ")}`,
        );
      } finally {
        for (const version of [inForce, next]) payments.splice(payments.indexOf(version), 1);
        hosting.splice(hosting.indexOf(nextHost), 1);
        for (const [name, version] of madeUp) delete R.TEXTS[name][version.version];
        // Each back at its own place: the last one taken out goes in first.
        for (const { list, at, version } of setAside.reverse()) list.splice(at, 0, version);
      }
      check("(afterwards the list of documents is as it was, and what is coming is what was coming before)", R.registryProblems().length === 0 && coming() === comingBefore);
    }

    if (APP) {
      console.log("\n8. The pages");
      const get = async (path: string) => {
        const response = await fetch(`${APP}${path}`, { redirect: "manual" });
        return { status: response.status, text: response.status === 200 ? await response.text() : "" };
      };
      for (const name of R.DOCUMENT_NAMES) {
        const { title, path } = R.DOCUMENTS[name];
        const page = await get(path);
        // In the page's own source an apostrophe or an ampersand is written differently; the first words are enough.
        const firstWords = title.split(" ").slice(0, 2).join(" ");
        const heading = /<h1[^>]*>([^<]*)<\/h1>/.exec(page.text)?.[1] ?? "";
        check(`${path} shows the ${title} in its heading, says it is a draft, and names its version`, page.status === 200 && heading.startsWith(firstWords) && page.text.includes("Draft. Not in force yet.") && page.text.includes(`data-legal-version="${R.currentVersion(name, new Date()).version}"`), `${page.status} "${heading}"`);
      }
      const pinned = await get("/terms?version=2026-11-20");
      const unknown = await get("/terms?version=1999-01-01");
      const twice = await get("/terms?version=2026-11-20&version=1999-01-01");
      check("a version can be asked for by its name; one that does not exist, or two at once, is not found", pinned.status === 200 && unknown.status === 404 && twice.status === 404, `${pinned.status} ${unknown.status} ${twice.status}`);
      const rules = await get("/rules");
      check("the footer leads to all seven", ["/rules", "/terms", "/payment-terms", "/privacy", "/host-agreement", "/copyright", "/identity-notice"].every((path) => rules.text.includes(`href="${path}"`)));
      const terms = await get("/terms");
      // Once in the footer, and at least once in the text itself.
      check("a link inside the Terms leads to the Payment Terms' page", terms.text.split('href="/payment-terms"').length - 1 >= 2);
    } else {
      console.log("\n(The pages were not asked for: start the app and add --app=http://localhost:3000.)");
    }
  } finally {
    await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, made));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, made));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `agreecheck-${RUN}-%`));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, made));
    await db.delete(schema.user).where(inArray(schema.user.id, made));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
