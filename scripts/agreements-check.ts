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
        // While it is coming, someone who finishes the welcome step is written to about it in the same step. So is someone who
        // accepts on the sign-up form (plans/112-sign-up-on-one-page.md): the report on the 30 days counts from her tick.
        const sue = await person("sue", { emailVerified: false });
        const tom = await person("tom");
        await A.acceptGeneralAgreements({ userId: sue.id, adult: true, shown: shownNow("sign_up", now), timeZone: "UTC", now, atSignUp: true });
        await A.acceptGeneralAgreements({ userId: tom.id, adult: true, shown: shownNow("sign_up", now), timeZone: "UTC", now });
        const mailFor = async (name: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, emailOf(name)))).length;
        check("someone who accepts on the sign-up form is written to about a coming version in the same step, like everyone else", (await mailFor("sue")) >= 1 && (await mailFor("sue")) === (await mailFor("tom")) && (await linesOf(sue.id)).length === 3, `${await mailFor("sue")} ${await mailFor("tom")}`);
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
      check("with both, the profile is made with her answer, and the Host Agreement's line is written with it", (await profileOf(cara.id))?.sellerKind === "business" && lines.length === 1 && lines[0].document === "host-agreement" && lines[0].occasion === "host_application" && (await A.holdsHostAgreement(cara.id, new Date())));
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
      check("answering it writes her line and her answer", oldLines.length === 1 && oldLines[0].occasion === "host_new_version" && (await A.holdsHostAgreement(old.id, new Date())) && (await profileOf(old.id))?.sellerKind === "private");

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
          check("nothing of her general documents is touched: the moment she accepted them and her time zone stay", (await userNow(dana.id)).termsAcceptedAt?.getTime() === stampBefore && (await userNow(dana.id)).timeZone === "UTC" && (await linesOf(dana.id)).length === 5);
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

    console.log("\n7. Thirty days' notice of a coming version (part 2)");
    {
      const N = await import("../src/legal/notices");
      const delivery = await import("../src/lib/notifications/delivery");
      const mine = { emailLike: `agreecheck-${RUN}-n-%` };
      const now = new Date();
      const day = (offsetDays: number) => new Date(now.getTime() + offsetDays * DAY).toISOString().slice(0, 10);
      const long = new Date(now.getTime() - 60 * DAY);
      const done = { adultConfirmedAt: long, termsAcceptedAt: long };
      const early = await person("n-early", done);
      const closed = await person("n-closed", { ...done, closedAt: now });
      const unfinished = await person("n-unfinished");
      const applicant = await person("n-applicant", done);
      const host = await person("n-host", done);
      const founder = await person("n-founder");
      await db.insert(schema.hostProfiles).values({ userId: host.id, handle: `ag${RUN}nhost`, handleKey: `ag${RUN}nhost`, displayName: "Notice Host", pricePer15Cents: 2000, usConfirmedAt: long, createdAt: long });
      const noticesTo = async (who: { email: string }) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, who.email), like(schema.emailOutbox.dedupeKey, "agreement-notice:%"))).orderBy(schema.emailOutbox.createdAt, schema.emailOutbox.dedupeKey);
      const asked: string[] = [];
      /** Sends what is waiting for this run's people, with a stand-in for the sending service that refuses some addresses and notes every email it is handed. */
      const send = async (refuse: string[] = [], slowFor: string[] = []) => {
        asked.length = 0;
        const standIn = async (email: { to: string; subject: string }) => {
          asked.push(`${email.to} ${email.subject}`);
          if (slowFor.includes(email.to)) await new Promise((resolve) => setTimeout(resolve, 900));
          return refuse.includes(email.to) ? ({ ok: false, permanent: true, error: "422 made up for this check" } as const) : ({ ok: true, providerId: `agreecheck-${randomUUID()}` } as const);
        };
        for (let round = 0; round < 5; round++) {
          const sent = await delivery.deliverEmails(new Date(), standIn, { toLike: mine.emailLike });
          if (sent === 0 && round > 0) break;
        }
      };
      const madeUpOnly = (list: ReturnType<typeof N.comingVersions>) => list.filter((c) => c.version.version.startsWith("209"));
      const comingBefore = JSON.stringify(N.comingVersions(now).map((c) => [c.name, c.version.version, c.version.effectiveFrom]));
      const lines = async (people = mine) => (await N.noticeProblems(new Date(), people)).map((problem) => `${problem.kind} ${problem.coming.name} ${problem.coming.version.version}`).sort();

      // Made up, only inside this run. The Payment Terms: a published version in effect, and two more coming, one
      // behind the other (30 days are owed for each). The Host Agreement: its first published version coming after
      // the draft (none owed).
      const payments = R.DOCUMENTS["payment-terms"].versions;
      const hosting = R.DOCUMENTS["host-agreement"].versions;
      // In effect from today: the real first version's own day is the day the documents were written, so an earlier day would sort before it.
      const inForce = { version: "2098-01-01", effectiveFrom: day(0), addedOn: day(0), draft: false, summary: "Made up for this check." };
      const coming = { version: "2099-01-01", effectiveFrom: day(40), addedOn: day(0), draft: false, summary: "Refunds are explained in section 4. Made up for this check." };
      const later = { version: "2099-02-01", effectiveFrom: day(80), addedOn: day(0), draft: false, summary: "Made up for this check, the second change." };
      const comingHost = { version: "2099-01-01", effectiveFrom: day(40), addedOn: day(0), draft: false, summary: "Made up for this check." };
      // Real versions that are still to come on the day of this run (a draft named for a later day) are set aside for
      // this section and put back after it: what is counted here is the made-up versions only, on whatever day it runs.
      const setAside: Array<{ list: Array<{ effectiveFrom: string }>; at: number; version: { effectiveFrom: string } }> = [];
      for (const document of Object.values(R.DOCUMENTS)) {
        const list = document.versions as Array<{ effectiveFrom: string }>;
        for (let at = list.length - 1; at >= 0; at--) if (list[at].effectiveFrom > day(0)) setAside.push({ list, at, version: list.splice(at, 1)[0] });
      }
      payments.push(inForce, coming, later);
      hosting.push(comingHost);
      const madeUp = [["payment-terms", inForce], ["payment-terms", coming], ["payment-terms", later], ["host-agreement", comingHost]] as const;
      for (const [name, version] of madeUp) R.TEXTS[name][version.version] = "# Made up\n\nA version made up for this check.";
      try {
        check("every coming version is found, also the second change behind the first; 30 days are owed for those, and not for a first published version", JSON.stringify(madeUpOnly(N.comingVersions(now)).map((c) => [c.name, c.version.version, c.owed])) === JSON.stringify([["payment-terms", "2099-01-01", true], ["payment-terms", "2099-02-01", true], ["host-agreement", "2099-01-01", false]]), JSON.stringify(N.comingVersions(now).map((c) => [c.name, c.version.version, c.owed])));

        // The helper's rounds, one person a round for each version, to see that a backlog drains.
        const rounds: number[] = [];
        for (let i = 0; i < 10; i++) {
          const written = await N.announceComingVersions(now, mine, 1);
          if (written === 0) break;
          rounds.push(written);
        }
        check("the helper writes to everyone concerned, over several rounds: three people twice for the Payment Terms, and the host for the Host Agreement", rounds.reduce((sum, n) => sum + n, 0) === 7 && rounds.length === 3 && (await noticesTo(early)).length === 2 && (await noticesTo(host)).length === 3 && (await noticesTo(applicant)).length === 2, rounds.join("+"));
        check("nobody with a closed account, and nobody who has not finished signing up", (await noticesTo(closed)).length === 0 && (await noticesTo(unfinished)).length === 0);
        check("asked again, nobody is written to twice", (await N.announceComingVersions(now, mine)) === 0 && (await noticesTo(host)).length === 3);
        const mail = (await noticesTo(early)).find((row) => row.dedupeKey === `agreement-notice:payment-terms:2099-01-01:${day(40)}:${early.id}`);
        check("the email says the day, what changes, and where both versions can be read, each by its own name", Boolean(mail) && mail!.subject === `Our Payment Terms will change on ${N.dayInWords(day(40))}` && mail!.body.includes("Refunds are explained in section 4.") && mail!.body.includes("/payment-terms?version=2099-01-01") && mail!.body.includes("/payment-terms?version=2098-01-01"), mail?.subject);
        check("its time runs out at the start of that day in UTC, to the second", mail?.expiresAt?.toISOString() === `${day(40)}T00:00:00.000Z`, mail?.expiresAt?.toISOString());

        // Someone who finishes signing up meanwhile: written to in that same step, with no helper round in between.
        const finished = await A.acceptGeneralAgreements({ userId: unfinished.id, adult: true, shown: shownNow("sign_up"), timeZone: "UTC" });
        const held = (await linesOf(unfinished.id)).find((line) => line.document === "payment-terms")?.version;
        check("someone who finishes signing up meanwhile accepts the version in effect, not a coming one", finished === "done" && held === "2098-01-01", `${finished} ${held}`);
        check("and is written to about both coming versions in that same step", (await noticesTo(unfinished)).length === 2);
        // The same for someone who applies to host.
        await P.createHostProfile(applicant.id, { handle: `ag${RUN}napp`, displayName: "Notice Applicant", about: "", pricePer15Cents: 2000, country: "US", languages: ["en"], sellerKind: "private", agreements: A.hostAgreementShown(new Date()) });
        check("someone who applies to host meanwhile is written to about the coming Host Agreement in that same step", (await noticesTo(applicant)).filter((row) => row.dedupeKey?.startsWith("agreement-notice:host-agreement:")).length === 1);
        check("with more than 30 days to go and nothing gone wrong, nothing is said", (await lines()).length === 0, (await lines()).join("; "));

        // An account closed after its email was written: the email is not sent, and that alone is not a fault of ours.
        const leaving = await person("n-leaving", done);
        // An email whose time runs out WHILE the emails are being sent (as at the midnight its day begins): the
        // stand-in is slow with one person's emails, and another person's run out meanwhile.
        const slow = await person("n-slow", done);
        const latecomer = await person("n-latecomer", done);
        await N.announceComingVersions(new Date(), mine);
        await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, leaving.id));
        await db.update(schema.emailOutbox).set({ nextAttemptAt: new Date(Date.now() - 60_000) }).where(eq(schema.emailOutbox.to, slow.email));
        await db.update(schema.emailOutbox).set({ nextAttemptAt: new Date(Date.now() - 1000), expiresAt: new Date(Date.now() + 700) }).where(eq(schema.emailOutbox.to, latecomer.email));
        await send([], [slow.email]);
        const left = await noticesTo(leaving);
        const lateRows = await noticesTo(latecomer);
        check("the emails go out; the ones to an account closed since do not, and that is not said as a problem", (await noticesTo(host)).every((row) => row.status === "sent") && (await noticesTo(slow)).every((row) => row.status === "sent") && left.length === 2 && left.every((row) => row.status === "failed" && row.lastError === "no longer wanted: the account is closed") && !asked.some((line) => line.startsWith(leaving.email)), `${left.map((row) => row.lastError)}`);
        check("an email whose time runs out while the emails are being sent is never handed to the sending service", lateRows.length === 2 && lateRows.every((row) => row.status === "failed" && row.lastError === "expired before it could be sent") && !asked.some((line) => line.startsWith(latecomer.email)) && asked.some((line) => line.startsWith(slow.email)), `${lateRows.map((row) => `${row.status} ${row.lastError}`)}`);
        check("its failing is ours, and is said", JSON.stringify(await lines()) === JSON.stringify(["failed payment-terms 2099-01-01", "failed payment-terms 2099-02-01"]), (await lines()).join("; "));
        await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, latecomer.id));
        check("with that account closed, nothing is said: everyone open was written to in time", (await lines()).length === 0, (await lines()).join("; "));

        // The sending service refuses two people's emails outright.
        const refusedOne = await person("n-refused", done);
        const refusedHost = await person("n-refused-host", done);
        await db.insert(schema.hostProfiles).values({ userId: refusedHost.id, handle: `ag${RUN}nref`, handleKey: `ag${RUN}nref`, displayName: "Refused Host", pricePer15Cents: 2000, usConfirmedAt: long, createdAt: long });
        await N.announceComingVersions(new Date(), mine);
        await send([refusedOne.email, refusedHost.email]);
        check("an email the sending service refused is said, for each version the 30 days are owed for; the Host Agreement's, for which none are owed, is not", JSON.stringify(await lines()) === JSON.stringify(["failed payment-terms 2099-01-01", "failed payment-terms 2099-02-01"]), (await lines()).join("; "));
        check("the health address, which watches money, says nothing of it even now", !(await (await import("../src/lib/health")).healthProblems(new Date())).some((line) => /notice|new version/.test(line)));
        const report = await N.noticeReport(new Date(), mine);
        const row = (name: string, version: string) => report.find((one) => one.name === name && one.version === version && one.state === "coming");
        // Nine written: five sent in time, one to the closed account (not ours), and three for us to look at: the two
        // refused ones and the one whose time ran out before it was sent.
        check("the founder's page counts them: for the Payment Terms, and for the Host Agreement too", JSON.stringify(row("payment-terms", "2099-01-01")) === JSON.stringify({ name: "payment-terms", title: "Payment Terms", version: "2099-01-01", effectiveFrom: day(40), state: "coming", owed: true, written: 9, sentInTime: 5, sentLate: 0, waiting: 0, failedOurs: 3, notOurs: 1 }) && row("host-agreement", "2099-01-01")?.failedOurs === 1 && row("host-agreement", "2099-01-01")?.owed === false, JSON.stringify(row("payment-terms", "2099-01-01")));
        const told = await N.tellFounderAboutNotices(new Date(), mine, [founder]);
        const founderMail = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, founder.email));
        check("the founder is written to once for each problem, and not again on the next round", told === 2 && founderMail.length === 2 && founderMail.every((one) => one.body.includes("could not be sent") && one.body.includes("/admin/outbox")) && (await N.tellFounderAboutNotices(new Date(), mine, [founder])) === 0, String(told));
        // Two of the five refusals are not proof enough: one was tried twice (an earlier try may have gone through with
        // its answer lost), and one says an earlier request is still under way.
        const [twice] = (await noticesTo(refusedOne)).filter((one) => one.dedupeKey?.includes(":2099-02-01:"));
        const [underWay] = (await noticesTo(refusedHost)).filter((one) => one.dedupeKey?.includes(":payment-terms:2099-01-01:"));
        await db.update(schema.emailOutbox).set({ attempts: 2 }).where(eq(schema.emailOutbox.id, twice.id));
        await db.update(schema.emailOutbox).set({ lastError: "409 concurrent_idempotent_requests made up for this check" }).where(eq(schema.emailOutbox.id, underWay.id));
        const back = await N.sendRefusedNoticesAgain(new Date(), mine);
        const stillFailed = (await db.select().from(schema.emailOutbox).where(inArray(schema.emailOutbox.id, [twice.id, underWay.id]))).every((one) => one.status === "failed");
        check("the founder's button puts back exactly the emails that were asked once and refused outright: not one tried twice, not one still under way, not the ones given up for another reason", back === 3 && stillFailed && (await noticesTo(leaving)).every((one) => one.status === "failed") && (await noticesTo(latecomer)).every((one) => one.status === "failed"), String(back));
        // (A person looks at the sending service for those two, sees they did not go, and puts them back by hand.)
        await db.update(schema.emailOutbox).set({ status: "queued", attempts: 0, firstTriedAt: null, lastError: null, nextAttemptAt: new Date() }).where(inArray(schema.emailOutbox.id, [twice.id, underWay.id]));
        await send();
        check("sent again, they go out, and nothing is said any more", (await noticesTo(refusedHost)).every((one) => one.status === "sent") && (await noticesTo(refusedOne)).every((one) => one.status === "sent") && (await lines()).length === 0, (await lines()).join("; "));

        // A helper still running older code gives a good email up as "not coming on that day". The next round takes it up again.
        const stale = await person("n-stale", done);
        const lost = await person("n-lost", done);
        await N.announceComingVersions(new Date(), mine);
        // One was never handed to the sending service. The other was, two days ago, and the answer never came.
        await db.update(schema.emailOutbox).set({ status: "failed", lastError: `no longer wanted: ${N.NOT_COMING}` }).where(eq(schema.emailOutbox.to, stale.email));
// (Twenty-three and a half hours: inside the day the sending service remembers a try, but too close to its end to risk another.)
        await db.update(schema.emailOutbox).set({ status: "failed", lastError: `no longer wanted: ${N.NOT_COMING}`, attempts: 1, firstTriedAt: new Date(Date.now() - 23.5 * 3_600_000) }).where(eq(schema.emailOutbox.to, lost.email));
        const tookUp = await N.announceComingVersions(new Date(), mine);
        const lostNow = await noticesTo(lost);
        check("emails wrongly given up while their version is still coming on that day are taken up again, with their tries kept as they were", tookUp === 4 && (await noticesTo(stale)).every((one) => one.status === "queued") && lostNow.every((one) => one.status === "queued" && one.attempts === 1 && one.firstTriedAt !== null), String(tookUp));
        await send();
        check("the one never handed over goes out, once", (await noticesTo(stale)).every((one) => one.status === "sent") && asked.filter((line) => line.startsWith(stale.email)).length === 2);
        const lostAfter = await noticesTo(lost);
        check("the one whose earlier try may have gone through is not sent a second time: it waits for a person, and is said", lostAfter.every((one) => one.status === "failed" && /earlier try is more than a day old/.test(one.lastError ?? "")) && !asked.some((line) => line.startsWith(lost.email)) && (await lines()).length === 2, `${lostAfter.map((one) => one.lastError)}`);
        await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, lost.id));

        // The founder moves the day. Every key holds the day, so everyone is written to again by itself.
        const oldKey = (await noticesTo(unfinished)).find((one) => one.dedupeKey?.includes(":2099-01-01:"))!.dedupeKey!;
        coming.effectiveFrom = day(20);
        check("an email for the day that was given up is no longer true", (await N.noticeEmailProblem(oldKey, new Date())) === N.NOT_COMING && (await N.noticeEmailProblem("reminder:1:2:3", new Date())) === undefined);
        // Two helpers at the same moment.
        const [one, two] = await Promise.all([N.announceComingVersions(new Date(), mine), N.announceComingVersions(new Date(), mine)]);
        const replacementsNow = () => db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `agreement-notice:payment-terms:2099-01-01:${day(20)}:ag-${RUN}-n-%`));
        const replacements = await replacementsNow();
        // Everyone open: early, host, applicant, unfinished, slow, the two who were refused, and the one given up by an old helper.
        check("a moved day is announced again to everyone it concerns, once each, also when two helpers run at the same moment", one + two === 8 && replacements.length === 8 && replacements.every((mail) => mail.status === "queued"), `${one}+${two} ${replacements.length}`);
        // Now the day is 20 days off: fewer than 30 are left.
        check("fewer than 30 days before the day, an email that is still not out is said", JSON.stringify(await lines()) === JSON.stringify(["not_out payment-terms 2099-01-01"]), (await lines()).join("; "));
        check("someone who only finished signing up today is not counted: a shorter time is in the nature of it", (await lines({ emailLike: unfinished.email })).length === 0);
        // Moved straight back before any of the new emails went out: nobody was told the other day, so nothing is said about that.
        coming.effectiveFrom = day(40);
        check("a day that was written about and never sent is not what people were last told", (await lines()).length === 0, (await lines()).join("; "));
        coming.effectiveFrom = day(20);
        await N.announceComingVersions(new Date(), mine);
        await send();
        check("and one that went out with fewer than 30 days left is said too, until the day is moved", (await replacementsNow()).every((mail) => mail.status === "sent") && JSON.stringify(await lines()) === JSON.stringify(["late payment-terms 2099-01-01"]), (await lines()).join("; "));
        // Moved back to a day that was announced before: those emails went out earlier, and people were last told another day.
        coming.effectiveFrom = day(40);
        check("a day moved back to one that was sent before is said, also for someone who joined late: people were last told another day", (await N.announceComingVersions(new Date(), mine)) === 0 && JSON.stringify(await lines()) === JSON.stringify(["other_day payment-terms 2099-01-01"]) && JSON.stringify(await lines({ emailLike: unfinished.email })) === JSON.stringify(["other_day payment-terms 2099-01-01"]), (await lines()).join("; "));
        // The same when the order cannot be known. For one person, this day's email was first tried BEFORE the other
        // day's went out, and written down as sent only afterwards (the service confirmed an earlier try whose answer
        // had been lost). The other day's email may be the last one that really reached her.
        const [hers] = (await noticesTo(applicant)).filter((mail) => mail.dedupeKey === `agreement-notice:payment-terms:2099-01-01:${day(40)}:${applicant.id}`);
        const [theOther] = (await noticesTo(applicant)).filter((mail) => mail.dedupeKey === `agreement-notice:payment-terms:2099-01-01:${day(20)}:${applicant.id}`);
// (All three moments are put in the past, so that nothing here lies ahead of the emails written further down.)
        const otherSent = new Date(Date.now() - 120_000);
        await db.update(schema.emailOutbox).set({ sentAt: otherSent }).where(eq(schema.emailOutbox.id, theOther.id));
        await db.update(schema.emailOutbox).set({ firstTriedAt: new Date(otherSent.getTime() - 60_000), sentAt: new Date(otherSent.getTime() + 60_000) }).where(eq(schema.emailOutbox.id, hers.id));
        check("it is said too when this day's email was written down as sent later, but first tried before the other day's went out", JSON.stringify(await lines({ emailLike: applicant.email })) === JSON.stringify(["other_day payment-terms 2099-01-01"]), (await lines({ emailLike: applicant.email })).join("; "));
        // And not when this day's email was first tried, and sent, after the other day's.
        await db.update(schema.emailOutbox).set({ firstTriedAt: new Date(otherSent.getTime() + 30_000), sentAt: new Date(otherSent.getTime() + 60_000) }).where(eq(schema.emailOutbox.id, hers.id));
        check("and not when this day's email was first tried after the other day's went out: then it is the last she was told", (await lines({ emailLike: applicant.email })).length === 0, (await lines({ emailLike: applicant.email })).join("; "));
        coming.effectiveFrom = day(45);
        await N.announceComingVersions(new Date(), mine);
        await send();
        check("after the day is moved to a new one, far enough off, and the emails are out, nothing is said again", (await lines()).length === 0, (await lines()).join("; "));
        const after = await N.noticeReport(new Date(), mine);
        check("the founder's page keeps a line for each day that was announced and then given up", after.filter((one) => one.name === "payment-terms" && one.version === "2099-01-01" && one.state === "day_given_up").map((one) => one.effectiveFrom).sort().join() === [day(20), day(40)].sort().join() && after.some((one) => one.name === "payment-terms" && one.version === "2099-01-01" && one.state === "coming" && one.effectiveFrom === day(45)), JSON.stringify(after.map((one) => [one.version, one.effectiveFrom, one.state])));
      } finally {
        for (const version of [inForce, coming, later]) payments.splice(payments.indexOf(version), 1);
        hosting.splice(hosting.indexOf(comingHost), 1);
        for (const [name, version] of madeUp) delete R.TEXTS[name][version.version];
        // Each back at its own place: the last one taken out goes in first.
        for (const { list, at, version } of setAside.reverse()) list.splice(at, 0, version);
      }
      check("(afterwards the list of documents is as it was, and what is coming is what was coming before)", R.registryProblems().length === 0 && JSON.stringify(N.comingVersions(now).map((c) => [c.name, c.version.version, c.version.effectiveFrom])) === comingBefore);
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
