/**
 * Testing tool: what counts as a try of the identity check, starting a check, and a check Stripe will not run
 * because of the person's age (plans/200-confirm-id-where-you-book.md, rules 1 to 4), played out against the
 * local database with made-up people. Stripe is not asked: the script gives the answers Stripe would give (the
 * `StartOutside` of src/lib/safety/identity.ts), so it can show a check that was opened and left, one sent in at
 * the very moment it is cancelled, an answer that arrives late, and Stripe's "under age", which its test version
 * cannot be made to give.
 *
 * It makes its own people and removes everything it made.
 *
 * Usage: npx tsx scripts/confirm-id-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  // A test key for the sensitive results, so that a birth date "can be read".
  if (!process.env.STRIPE_IDENTITY_KEY?.startsWith("rk_test_")) process.env.STRIPE_IDENTITY_KEY = "rk_test_confirm_id_check";

  const { db, schema } = await import("../src/db");
  const I = await import("../src/lib/safety/identity");
  const { AGE_CODE, IDENTITY_TRIES, ID_MARK_NOTICE } = await import("../src/lib/safety/identity-rules");
  type Looked = import("../src/lib/safety/identity").Looked;

  const now = new Date();
  const made: string[] = [];

  async function person(name: string) {
    const id = `confid-${RUN}-${name}`;
    const email = `confid-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  type Person = Awaited<ReturnType<typeof person>>;

  // "Stripe": what it says about each check, what it does when asked to cancel one, and how often it was asked.
  type Born = { year: number | null; month: number | null; day: number | null } | null;
  type Session = { userId: string; status: string; errorCode: string | null; ran: boolean; processedHoursAgo: number; born: Born; refuse: boolean; onCancel: "cancel" | "refuse" | "unreachable"; onLook: null | (() => Promise<void>) };
  const sessions = new Map<string, Session>();
  const byKey = new Map<string, { id: string; returnUrl: string }>();
  const asked = { look: [] as string[], cancel: [] as string[], create: [] as string[], sensitive: [] as string[] };
  let stripeDown = false;
  const lookedOf = (s: Session): Looked => ({ status: s.status, userId: s.userId, errorCode: s.errorCode, ran: s.ran, processedAt: s.ran ? new Date(Date.now() - s.processedHoursAgo * HOUR) : null, kind: null, country: null, region: null, firstName: null, lastName: null });
  const outside: import("../src/lib/safety/identity").StartOutside = {
    async look(sessionId) {
      asked.look.push(sessionId);
      if (stripeDown) throw new Error("Stripe cannot be reached");
      const s = sessions.get(sessionId)!;
      const answer = lookedOf(s);
      // What happens while the answer is on its way.
      if (s.onLook) await s.onLook();
      return answer;
    },
    async cancel(sessionId) {
      asked.cancel.push(sessionId);
      const s = sessions.get(sessionId)!;
      if (stripeDown || s.onCancel === "unreachable") throw new Error("Stripe cannot be reached");
      // As Stripe does: a check it is looking at, or one that is cancelled already, cannot be cancelled.
      if (s.onCancel === "refuse" || s.status === "processing" || s.status === "canceled" || s.status === "verified") throw new Error("This check cannot be cancelled");
      s.status = "canceled";
      return lookedOf(s);
    },
    async create({ userId, returnUrl, idempotencyKey }) {
      asked.create.push(idempotencyKey);
      if (stripeDown) throw new Error("Stripe cannot be reached");
      // As Stripe does: the same label with the same request gives the same check, and the same label with another
      // request is refused. (The real Stripe may also refuse the second of two requests that arrive in the same
      // instant under one label. Either way there are never two checks; that refusal is not played here.)
      const known = byKey.get(idempotencyKey);
      if (known && known.returnUrl !== returnUrl) throw new Error("This label was used for another request");
      const id = known?.id ?? `vs_confid_${randomUUID()}`;
      if (!known) {
        byKey.set(idempotencyKey, { id, returnUrl });
        sessions.set(id, { userId, status: "requires_input", errorCode: null, ran: false, processedHoursAgo: 0.01, born: null, refuse: false, onCancel: "cancel", onLook: null });
      }
      return { id, status: sessions.get(id)!.status, url: `https://verify.stripe.test/${id}` };
    },
    async sensitive(sessionId, _withNumber, refused) {
      asked.sensitive.push(`${sessionId}:${refused ? "refused" : "passed"}`);
      const s = sessions.get(sessionId)!;
      if (s.refuse) throw new I.SensitiveRefused("refused");
      return { dob: s.born, number: null };
    },
  };

  /** A check of this person's as it is written down, and what "Stripe" will say about it. */
  async function written(p: Person, recorded: string, stripe: Partial<Session> = {}, minutesAgo = 5) {
    const sessionId = `vs_confid_${randomUUID()}`;
    const [row] = await db
      .insert(schema.identityChecks)
      .values({ userId: p.id, stripeSessionId: sessionId, status: recorded, noticeVersion: ID_MARK_NOTICE, createdAt: new Date(Date.now() - minutesAgo * 60_000) })
      .returning();
    sessions.set(sessionId, { userId: p.id, status: "requires_input", errorCode: null, ran: false, processedHoursAgo: 0.01, born: null, refuse: false, onCancel: "cancel", onLook: null, ...stripe });
    return { id: row.id, sessionId };
  }
  const look = (p: Person) => I.refreshIdentity(p.id, outside);
  const start = (p: Person) => I.startNumberedCheck(p, (checkId) => `https://example.test/return?check=${checkId}`, ID_MARK_NOTICE, outside);
  /** What a start ended as: the check it gave, or what it was refused with. */
  const tried = (p: Person) =>
    start(p).then(
      (given) => `started ${given.checkId}`,
      (error: unknown) => (error instanceof I.IdentityHeld ? `held: ${error.why}` : error instanceof I.IdentityError ? `refused: ${error.message}` : `failed: ${error instanceof Error ? error.message : "?"}`),
    );
  const rowOf = async (id: string) => (await db.select().from(schema.identityChecks).where(eq(schema.identityChecks.id, id)))[0];
  const rowsOf = (p: Person) => db.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, p.id));
  const statuses = async (p: Person) => (await rowsOf(p)).map((row) => row.status).sort().join();
  const pausedAt = async (p: Person) => (await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, p.id)))[0].pausedAt;
  const yearsAgo = (years: number): Born => ({ year: now.getUTCFullYear() - years, month: 1, day: 1 });
  const askedSince = (list: string[], from: number) => list.slice(from);

  try {
    console.log("\n1. A try is a check Stripe really ran");
    {
      const ann = await person("ann");
      const a1 = await written(ann, "started");
      let state = await look(ann);
      check("opened and not sent in: not a used try, nothing is being looked at, and it can still change", state.triesLeft === IDENTITY_TRIES && !state.checking && state.open && state.failedId === null && (await rowOf(a1.id)).status === "started", JSON.stringify(state));
      check("a host who opened Stripe and left stands at \"to do\" again, not at \"not finished yet\"", I.hostIdStand(state) === "to_do");

      // "I do not agree" on Stripe's first page: an error, and no report.
      sessions.get(a1.sessionId)!.errorCode = "consent_declined";
      state = await look(ann);
      check("\"I do not agree\" on Stripe's first page: Stripe ran nothing, so no try is used", state.triesLeft === IDENTITY_TRIES && (await rowOf(a1.id)).status === "started");

      const a2 = await written(ann, "started", { status: "processing" });
      state = await look(ann);
      check("Stripe is looking at a check: the person waits", state.checking && state.open && I.hostIdStand(state) === "pending" && (await rowOf(a2.id)).status === "processing");

      Object.assign(sessions.get(a2.sessionId)!, { status: "requires_input", errorCode: "document_expired", ran: true });
      state = await look(ann);
      check("Stripe ran it and it did not go through: failed, one try used, and the page is told why", state.triesLeft === IDENTITY_TRIES - 1 && !state.checking && state.failedId === a2.id && state.why === "expired" && (await rowOf(a2.id)).status === "failed", JSON.stringify(state));
      check("asked without Stripe, the same stand says nothing about why: the reason is kept nowhere", (await I.identityState(ann.id)).why === undefined && !JSON.stringify(await rowOf(a2.id)).includes("expired"));

      // One that was written down as failed before this rule, and that Stripe never ran.
      const bea = await person("bea");
      const b1 = await written(bea, "failed", { errorCode: "consent_declined" });
      const before = await I.identityState(bea.id);
      const after = await look(bea);
      check("a check written down as failed before this rule, which Stripe never ran, gives its try back at the next look", before.triesLeft === IDENTITY_TRIES - 1 && after.triesLeft === IDENTITY_TRIES && (await rowOf(b1.id)).status === "started");

      const cal = await person("cal");
      const c1 = await written(cal, "failed", { errorCode: "selfie_manipulated", ran: true }, 30);
      await written(cal, "started", {}, 1);
      const calState = await look(cal);
      check("a newer check that was not sent in hides nothing: the failed one is still the newest that says something", calState.failedId === c1.id && calState.triesLeft === IDENTITY_TRIES - 1);
      check("a reason that would only help a cheat is not said", calState.why === null);
    }

    console.log("\n2. An answer that arrives late writes over nothing newer");
    {
      const dan = await person("dan");
      const d1 = await written(dan, "processing");
      await look(dan);
      check("Stripe says \"nothing sent in, no error\" of a check written down as being looked at: it stays so", (await rowOf(d1.id)).status === "processing");

      const eve = await person("eve");
      const e1 = await written(eve, "started");
      // While this look is on its way, a quicker one writes "failed".
      sessions.get(e1.sessionId)!.onLook = async () => void (await db.update(schema.identityChecks).set({ status: "failed" }).where(eq(schema.identityChecks.id, e1.id)));
      await look(eve);
      check("an older \"not sent in\" that comes back after a quicker look wrote \"failed\" is dropped", (await rowOf(e1.id)).status === "failed");
    }

    console.log("\n3. Starting a check");
    {
      const fay = await person("fay");
      const first = await start(fay);
      check("a first press: one check, opened and not sent in", (await statuses(fay)) === "started" && first.url.includes(sessions.has(first.url.split("/").pop()!) ? "verify.stripe.test" : "nothing"));
      const created = asked.create.length;
      const second = await start(fay);
      check("the same press arriving again a moment later is given the same check, and nothing is cancelled", second.checkId === first.checkId && second.url === first.url && (await statuses(fay)) === "started" && asked.cancel.length === 0 && asked.create[created] === asked.create[created - 1]);

      // Ten seconds later it is a new press.
      await db.update(schema.identityChecks).set({ createdAt: new Date(Date.now() - 60_000) }).where(eq(schema.identityChecks.id, first.checkId));
      const third = await start(fay);
      check("a later press cancels the check that was not sent in, at Stripe and here, and makes a new one", third.checkId !== first.checkId && (await rowOf(first.checkId)).status === "canceled" && sessions.get((await rowOf(first.checkId)).stripeSessionId)!.status === "canceled" && (await statuses(fay)) === "canceled,started");
      check("none of it used a try", (await I.identityState(fay.id)).triesLeft === IDENTITY_TRIES);

      const gus = await person("gus");
      const both = await Promise.all([start(gus), start(gus)]);
      check("two presses at the same moment ask Stripe under one label, so there is one check and never two", both[0].checkId === both[1].checkId && (await rowsOf(gus)).length === 1 && new Set(asked.create.slice(-2)).size === 1);

      const hal = await person("hal");
      const h1 = await written(hal, "processing", { status: "processing" });
      const creates = asked.create.length;
      const looks = asked.look.length;
      check("while Stripe is looking at a check, none is started, and Stripe is not even asked", (await tried(hal)) === "held: checking" && asked.create.length === creates && asked.look.length === looks && (await rowOf(h1.id)).status === "processing");

      // He sends his check in at the very moment he presses again in another tab.
      const ian = await person("ian");
      const i1 = await written(ian, "started");
      sessions.get(i1.sessionId)!.onLook = async () => {
        const s = sessions.get(i1.sessionId)!;
        s.onLook = null;
        s.status = "processing";
      };
      check("a check sent in at that very moment cannot be cancelled: nothing is started, and it is written down as being looked at", (await tried(ian)) === "held: checking" && (await rowOf(i1.id)).status === "processing" && (await rowsOf(ian)).length === 1);

      // Stripe ran the check between the look and the cancel, and it did not go through: the cancel goes through.
      const jon = await person("jon");
      const j1 = await written(jon, "started");
      sessions.get(j1.sessionId)!.onLook = async () => {
        const s = sessions.get(j1.sessionId)!;
        s.onLook = null;
        Object.assign(s, { errorCode: "selfie_face_mismatch", ran: true });
      };
      const jonTried = await tried(jon);
      check("a check Stripe ran is never wiped out by cancelling it: it is written down as failed, a used try", (await rowOf(j1.id)).status === "failed" && (await I.identityState(jon.id)).triesLeft === IDENTITY_TRIES - 1, jonTried);
      check("and the new check is started, since he has tries left", jonTried.startsWith("started ") && (await statuses(jon)) === "failed,started");

      const kim = await person("kim");
      const k1 = await written(kim, "started", { onCancel: "unreachable" });
      check("Stripe cannot cancel it and still says \"not sent in\": nothing is started", (await tried(kim)).startsWith("failed: ") && (await statuses(kim)) === "started" && (await rowOf(k1.id)).status === "started");
      stripeDown = true;
      const lee = await person("lee");
      await written(lee, "started");
      check("Stripe cannot be reached at all: nothing is started", (await tried(lee)).startsWith("failed: ") && (await statuses(lee)) === "started");
      stripeDown = false;

      // The helper writes down his third failure between the look and the one reading (Astra's read of the code, point 1).
      const zed = await person("zed");
      for (let n = 0; n < IDENTITY_TRIES - 1; n++) await written(zed, "failed", { errorCode: "document_unverified_other", ran: true }, 60 - n);
      const z3 = await written(zed, "started");
      sessions.get(z3.sessionId)!.onLook = async () => {
        const s = sessions.get(z3.sessionId)!;
        s.onLook = null;
        // Right after this look, Stripe finishes the check and the helper writes it down.
        Object.assign(s, { errorCode: "document_unverified_other", ran: true });
        setTimeout(() => void db.update(schema.identityChecks).set({ status: "failed" }).where(eq(schema.identityChecks.id, z3.id)), 0);
      };
      const zedCreates = asked.create.length;
      const zedTried = await tried(zed);
      check("a third failure written down while the press is on its way: no fourth check is asked for", asked.create.length === zedCreates && (await rowsOf(zed)).length === IDENTITY_TRIES && !zedTried.startsWith("started"), zedTried);

      // The check he is about to cancel has passed at Stripe in that very moment.
      const abe = await person("abe");
      const ab1 = await written(abe, "started");
      // (Started under the notice from before the ID's number was named: it passes without a mark, so this script needs no number.)
      await db.update(schema.identityChecks).set({ noticeVersion: "2026-12-04" }).where(eq(schema.identityChecks.id, ab1.id));
      sessions.get(ab1.sessionId)!.onLook = async () => {
        const s = sessions.get(ab1.sessionId)!;
        s.onLook = null;
        Object.assign(s, { status: "verified", ran: true, born: yearsAgo(30) });
      };
      const abeTried = await tried(abe);
      const abeState = await I.identityState(abe.id);
      check("a check that passed at that very moment is read as passed, and no second one is started", abeState.passed && (await rowsOf(abe)).length === 1 && abeTried === "refused: You have already passed the identity check.", abeTried);

      // An old failed check that Stripe cannot show any more does not stop a start.
      const cy = await person("cy");
      const cy1 = await written(cy, "failed", { errorCode: "document_unverified_other", ran: true }, 600);
      sessions.delete(cy1.sessionId);
      const cyTried = await tried(cy);
      check("one old failed check that cannot be read keeps its try used, and does not stop a new check", cyTried.startsWith("started ") && (await I.identityState(cy.id)).triesLeft === IDENTITY_TRIES - 1, cyTried);
      // Nor does it keep the look from reaching a newer check of the same person.
      const cy2 = (await rowsOf(cy)).find((row) => row.status === "started")!;
      Object.assign(sessions.get(cy2.stripeSessionId)!, { errorCode: AGE_CODE, ran: true, born: yearsAgo(16) });
      await look(cy).catch(() => undefined);
      check("and the look still reaches his newer check: an age under 18 found there pauses the account", (await pausedAt(cy)) !== null && (await rowOf(cy2.id)).status === I.AGE_REFUSED);

      const mia = await person("mia");
      for (let n = 0; n < IDENTITY_TRIES; n++) await written(mia, "failed", { errorCode: "document_unverified_other", ran: true }, 60 - n);
      const asks = asked.look.length;
      check("three checks that Stripe ran and that did not go through: no try left, and Stripe is not asked", (await tried(mia)) === "refused: You have used all your tries. Please write to us." && asked.look.length === asks);

      const ned = await person("ned");
      await db.insert(schema.identityChecks).values({ userId: ned.id, stripeSessionId: `vs_confid_${randomUUID()}`, status: "verified", adult: true, verifiedName: "Legal Ned", checkedAt: now });
      check("someone who has passed starts none", (await tried(ned)) === "refused: You have already passed the identity check.");

      // Her third check is running.
      const ora = await person("ora");
      for (let n = 0; n < IDENTITY_TRIES - 1; n++) await written(ora, "failed", { errorCode: "document_unverified_other", ran: true }, 60 - n);
      await written(ora, "processing", { status: "processing" }, 1);
      const oraState = await I.identityState(ora.id);
      check("a third check that is running: she waits, and is not told that she has no tries", oraState.triesLeft === 0 && oraState.checking && I.hostIdStand(oraState) === "pending" && (await tried(ora)) === "held: checking");
    }

    console.log("\n4. Stripe will not run a check because of the person's age");
    {
      const pam = await person("pam");
      const p1 = await written(pam, "started", { errorCode: AGE_CODE, ran: true, born: yearsAgo(16) });
      const pamState = await look(pam);
      const pRow = await rowOf(p1.id);
      check("a birth date that gives an age under 18: the account is paused, in the same step as the result", (await pausedAt(pam)) !== null && pRow.status === I.AGE_REFUSED && pRow.adult === false);
      check("she counts as under 18 for her page, has no try left, and the birth date is kept nowhere", pamState.underage && pamState.ageRefused && pamState.triesLeft === 0 && !JSON.stringify(pRow).includes(String(yearsAgo(16)!.year)));
      check("the birth date was asked for in the refused check's own place", asked.sensitive.includes(`${p1.sessionId}:refused`));

      // 19 in a place where adulthood begins at 21.
      const quin = await person("quin");
      const q1 = await written(quin, "started", { errorCode: AGE_CODE, ran: true, born: yearsAgo(19) });
      const quinState = await look(quin);
      const qRow = await rowOf(q1.id);
      check("a birth date that gives 18 or older: nobody is paused on Stripe's answer alone", (await pausedAt(quin)) === null && qRow.status === I.AGE_REFUSED && qRow.adult === null && !quinState.underage);
      check("but no more tries, for a host it reads \"age refused\", and a press starts nothing", quinState.ageRefused && quinState.triesLeft === 0 && I.hostIdStand(quinState) === "age_refused" && (await tried(quin)) === "held: age");
      const looks = asked.look.length;
      await look(quin);
      check("the answer is final: the check is never read from Stripe again", asked.look.length === looks);

      const rex = await person("rex");
      const r1 = await written(rex, "started", { errorCode: AGE_CODE, ran: false });
      const sensitive = asked.sensitive.length;
      const rexState = await look(rex);
      check("refused for the age with no report at all: no pause, no more tries, and no birth date is asked for", (await pausedAt(rex)) === null && (await rowOf(r1.id)).status === I.AGE_REFUSED && rexState.triesLeft === 0 && asked.sensitive.length === sensitive);

      const sid = await person("sid");
      const s1 = await written(sid, "started", { errorCode: AGE_CODE, ran: true, born: { year: now.getUTCFullYear() - 16, month: null, day: null } });
      await look(sid);
      check("part of a birth date pauses nobody", (await pausedAt(sid)) === null && (await rowOf(s1.id)).status === I.AGE_REFUSED && (await rowOf(s1.id)).adult === null);

      const tia = await person("tia");
      const t1 = await written(tia, "started", { errorCode: AGE_CODE, ran: true, born: null });
      await look(tia);
      check("no birth date pauses nobody", (await pausedAt(tia)) === null && (await rowOf(t1.id)).status === I.AGE_REFUSED);

      // The 18th birthday is today: it has begun in some places and not in others.
      const uli = await person("uli");
      const u1 = await written(uli, "started", { errorCode: AGE_CODE, ran: true, born: { year: now.getUTCFullYear() - 18, month: now.getUTCMonth() + 1, day: now.getUTCDate() } });
      await look(uli);
      check("the hours around the 18th birthday pause nobody", (await pausedAt(uli)) === null && (await rowOf(u1.id)).status === I.AGE_REFUSED && (await rowOf(u1.id)).adult === null);

      const val = await person("val");
      const v1 = await written(val, "started", { errorCode: AGE_CODE, ran: true, born: yearsAgo(16), refuse: true, processedHoursAgo: 49 });
      await look(val);
      check("Stripe's 48 hours for reading the birth date are over: no birth date, so no pause", (await pausedAt(val)) === null && (await rowOf(v1.id)).status === I.AGE_REFUSED);

      const wes = await person("wes");
      const w1 = await written(wes, "started", { errorCode: AGE_CODE, ran: true, born: yearsAgo(16), refuse: true, processedHoursAgo: 1 });
      const threw = await look(wes).then(() => false, (error) => error instanceof I.SensitiveRefused);
      check("a fresh check whose birth date Stripe refuses to hand out is a fault, not the person's: nothing is written", threw && (await rowOf(w1.id)).status === "started" && (await pausedAt(wes)) === null);
      check("and meanwhile no new check is started for them", (await tried(wes)).startsWith("failed: ") && (await rowsOf(wes)).length === 1);
      sessions.get(w1.sessionId)!.refuse = false;
      await look(wes);
      check("once it can be read, the age under 18 pauses the account", (await pausedAt(wes)) !== null && (await rowOf(w1.id)).adult === false);

      // Found by the press itself: the look that comes before a start.
      const xan = await person("xan");
      const x1 = await written(xan, "started", { errorCode: AGE_CODE, ran: true, born: yearsAgo(15) });
      check("a press that finds an age under 18 starts nothing: the account is paused", (await tried(xan)) === "held: paused" && (await rowOf(x1.id)).status === I.AGE_REFUSED && (await rowsOf(xan)).length === 1);

      // Stripe says so only when it is asked to cancel the check.
      const yul = await person("yul");
      const y1 = await written(yul, "started");
      sessions.get(y1.sessionId)!.onLook = async () => {
        const s = sessions.get(y1.sessionId)!;
        s.onLook = null;
        Object.assign(s, { errorCode: AGE_CODE, ran: true, born: yearsAgo(20) });
      };
      check("refused for the age between the look and the cancel: written down as that, and nothing is started", (await tried(yul)) === "held: age" && (await rowOf(y1.id)).status === I.AGE_REFUSED && (await rowsOf(yul)).length === 1);
    }

    console.log(`\n   (Stripe was asked to make a check ${askedSince(asked.create, 0).length} times and to cancel one ${asked.cancel.length} times.)`);
  } finally {
    const ids = made.length ? made : ["-"];
    await db.delete(schema.emailOutbox).where(or(like(schema.emailOutbox.to, `confid-${RUN}-%`), like(schema.emailOutbox.dedupeKey, `%confid-${RUN}-%`)));
    await db.delete(schema.adminActions).where(or(inArray(schema.adminActions.targetUserId, ids), inArray(schema.adminActions.adminId, ids)));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
