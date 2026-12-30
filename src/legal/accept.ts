/**
 * Writing down that a person accepted legal documents (plans/46-agreements-live.md, decisions 5 to 7).
 * One place for it: the website's welcome step, applying to host, the box on the Hosting page, the
 * identity step, and the phone app's own address all come here, so an acceptance is always the same
 * thing: the versions the person was SHOWN are the ones due at that moment, and one line is
 * written for each document, once.
 *
 * It never writes anything for a request that does not say which versions it showed.
 */
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { agreementsToAccept, currentVersion, DOCUMENTS, generalStamp, GENERAL_DOCUMENTS, HOST_AGREEMENT_NAMES_NOTICE_FROM, isDocumentName, versionHref, type AgreementToAccept, type DocumentName, type Occasion } from "./versions";
import { Refusal } from "@/lib/home/refusal";
import { zoneAtSignUp } from "@/lib/time-zones";
import { AGREEMENT_REFUSALS } from "./refusal-words";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Refused for a reason a person can read. Nothing was written.
 *
 * A refusal that knows its sentence (plans/171, part 3, piece 3g): whoever catches it can say it in the reader's
 * language (`refusalSaid`, `refuseWith`). Its message is the English sentence, to the letter as before.
 */
export class AgreementError<T extends string = string> extends Refusal<T> {}

/** The one sentence: an entry of the area "agreement-refusals" (./refusal-words.ts). */
export const STALE_AGREEMENTS = AGREEMENT_REFUSALS.changed;

/** What a form sends back: for each document it showed, the version it showed. */
export type Shown = Partial<Record<DocumentName, string>>;

/**
 * Reads what a form sent ("terms-of-service@2026-11-20|payment-terms@2026-11-20"), ignoring anything that is not a
 * document. Read strictly, because on the website this field is all that says what the button accepted (no box is
 * ticked, plans/181, part 2): a part that is not exactly "name@version" says nothing, and a document named with
 * two different versions says nothing about that document. Whoever judges it then finds the document missing and
 * refuses.
 */
export function readShown(sent: unknown): Shown {
  const shown: Shown = {};
  const unclear = new Set<DocumentName>();
  for (const part of String(sent ?? "").split("|")) {
    const pieces = part.split("@");
    const [name, version] = pieces;
    if (pieces.length !== 2 || !name || !version || !isDocumentName(name)) continue;
    if (Object.hasOwn(shown, name) && shown[name] !== version) unclear.add(name);
    shown[name] = version;
  }
  for (const name of unclear) delete shown[name];
  return shown;
}

/** What a form carries so that it can say what it showed. The opposite of readShown. */
export function shownValue(agreements: { name: DocumentName; version: string }[]): string {
  return agreements.map((a) => `${a.name}@${a.version}`).join("|");
}

/** Whether what was shown is exactly what is due now: every document, in its current version. */
export function shownIsCurrent(occasion: Occasion, shown: Shown, now: Date): boolean {
  return agreementsToAccept(occasion, now).every((due) => shown[due.name] === due.version);
}

export type AcceptanceOccasion = "sign_up" | "new_version" | "host_application" | "host_new_version" | "identity_check" | "face_check";

/**
 * Writes one line for each document that has none yet for this person and version. Lines that are
 * there stay as they are (their first moment is the proof), so pressing twice writes nothing.
 * The caller has checked that the versions are the ones due.
 */
async function writeLines(tx: Tx, userId: string, documents: { name: DocumentName; version: string }[], occasion: AcceptanceOccasion, now: Date): Promise<void> {
  for (const document of documents) {
    await tx.insert(schema.agreementAcceptances).values({ userId, document: document.name, version: document.version, occasion, acceptedAt: now }).onConflictDoNothing();
  }
}

/**
 * What accepting the Host Agreement writes down: its own line, and a line for the Identity Check Notice in effect
 * (the founder, 29 December 2026; plans/176-two-steps-to-start.md, "The notice's line leaves the host's buttons").
 * The Host Agreement's section 2.1b names the notice and says that accepting the one accepts the other, so the
 * small line no longer stands under her buttons. Only from the version that has that section: accepting an earlier
 * Host Agreement said nothing about the notice, and writes nothing about it.
 */
export function hostingLines(now: Date): { name: DocumentName; version: string }[] {
  const lines: { name: DocumentName; version: string }[] = agreementsToAccept("hosting", now).map(({ name, version }) => ({ name, version }));
  if (currentVersion("host-agreement", now).version >= HOST_AGREEMENT_NAMES_NOTICE_FROM) lines.push({ name: "identity-check-notice", version: currentVersion("identity-check-notice", now).version });
  return lines;
}

/** Whether a person's own line says "18 or older" and holds the three general documents in the versions in effect now. */
export function holdsGeneral(person: { adultConfirmedAt: Date | null; termsAcceptedAt: Date | null; termsVersion: string | null }, now: Date): boolean {
  return Boolean(person.adultConfirmedAt && person.termsAcceptedAt && person.termsVersion === generalStamp(now));
}

/**
 * Whether the person on the `user` line being read is a host who accepted an earlier version of the Host Agreement
 * and not the one in effect now (plans/91): from that version's day she is asked on the welcome step, the next
 * time she opens Connect. Written as a part of a question about the `user` table, so that the reading of who is
 * signed in (src/lib/session.ts) stays one question to the database.
 *
 * Not a host with no line for the Host Agreement at all: she is asked in the box on her Hosting page, as before
 * (plans/46-agreements-live.md, decision 8). Nobody can apply to host without accepting, so only hosts made
 * directly, by a check script, are in that state.
 */
export function owesNewHostAgreement(now: Date) {
  const due = currentVersion("host-agreement", now).version;
  // Every column is written with its table's name: inside a question about one table the query builder leaves the
  // table's name off a column, and a bare "id" in here would be read as the acceptances table's own.
  return sql<boolean>`(
    exists (select 1 from host_profiles hp where hp.user_id = "user"."id")
    and exists (select 1 from agreement_acceptances a where a.user_id = "user"."id" and a.document = 'host-agreement')
    and not exists (select 1 from agreement_acceptances a where a.user_id = "user"."id" and a.document = 'host-agreement' and a.version = ${due})
  )`;
}

/**
 * What the welcome step writes: finishing sign-up, or accepting a new version of the general
 * documents (the tick for "18 or older", the three documents in the versions shown, and the
 * person's time zone), and, for a host who accepted an earlier Host Agreement, the one in effect
 * (plans/91). Whatever of the two she owes, in one database step with one moment. The time zone is
 * the one the browser or the phone sent as its own; it is saved only for someone who has none
 * yet, and only if it is one we accept (`zoneAtSignUp`). Everything is judged with the person's own
 * line locked:
 *
 *   "gone"     the account is closed, or its email address is not confirmed: nothing is written;
 *   "already"  the person holds the versions in effect (another request did the step a moment ago):
 *              nothing is written a second time, so the first moment and time zone stay;
 *   "changed"  the versions shown are not the ones in effect for everything she owes, or none were
 *              named: nothing is written;
 *   "done"     the lines, and the stamp if the general documents were owed, are written, together.
 *
 * `atSignUp` (plans/112-sign-up-on-one-page.md): the sign-up form itself carries the tick and names the documents
 * beside its button, so the acceptance is written the moment the account is made, before its email address is
 * confirmed. Only the step that makes the account says so. Nothing else changes: the same lines and the same stamp.
 */
export async function acceptGeneralAgreements(input: { userId: string; adult: boolean; shown: Shown; timeZone: string; now?: Date; atSignUp?: boolean }): Promise<"done" | "already" | "boxes" | "changed" | "gone"> {
  const { userId } = input;
  return db.transaction(async (tx) => {
    const [person] = await tx.select().from(schema.user).where(eq(schema.user.id, userId)).for("update");
    // The clock is read after the lock is held, not before: a request that waited for the lock across the midnight a
    // new version takes effect is judged, and stamped, by the moment it writes. (A check script gives its own moment.)
    const now = input.now ?? new Date();
    if (!person || person.closedAt || (!person.emailVerified && !input.atSignUp)) return "gone";
    const owesGeneral = !holdsGeneral(person, now);
    const [{ owesHost }] = await tx.select({ owesHost: owesNewHostAgreement(now) }).from(schema.user).where(eq(schema.user.id, userId));
    if (!owesGeneral && !owesHost) return "already";
    // The tick "18 or older" belongs to the general documents, and is judged here, with the line locked: what she
    // owes is what this moment says, not what was read before. A host who only owes a new Host Agreement is not asked.
    if (owesGeneral && !input.adult) return "boxes";
    if (owesGeneral && !shownIsCurrent("sign_up", input.shown, now)) return "changed";
    if (owesHost && !shownIsCurrent("hosting", input.shown, now)) return "changed";
    if (owesGeneral) {
      // A person who has accepted general documents before is accepting a new version now.
      const occasion: AcceptanceOccasion = person.termsAcceptedAt ? "new_version" : "sign_up";
      await writeLines(tx, userId, agreementsToAccept("sign_up", now), occasion, now);
      await tx
        .update(schema.user)
        // The day they first said "18 or older" stays; it is said again with every acceptance, and the first one is the proof.
        .set({ adultConfirmedAt: person.adultConfirmedAt ?? now, termsAcceptedAt: now, termsVersion: generalStamp(now), timeZone: zoneAtSignUp(person.timeZone, input.timeZone), updatedAt: now })
        .where(eq(schema.user.id, userId));
    }
    if (owesHost) await writeLines(tx, userId, hostingLines(now), "host_new_version", now);
    return "done";
  });
}

/** The Host Agreement, accepted inside the step that makes a host profile or answers the box on the Hosting page. */
export async function acceptHostAgreementIn(tx: Tx, input: { userId: string; shown: Shown; occasion: "host_application" | "host_new_version"; now: Date }): Promise<void> {
  if (!shownIsCurrent("hosting", input.shown, input.now)) throw new AgreementError(STALE_AGREEMENTS);
  // She holds it already (a box answered again): nothing is written. The notice's line belongs to the moment she
  // accepts the agreement; a notice that changed since is asked for by itself, and must have been shown
  // (`acceptOwedIdentityNoticeIn`, or the small line under her button).
  if (await holdsHostAgreement(input.userId, input.now, tx)) return;
  await writeLines(tx, input.userId, hostingLines(input.now), input.occasion, input.now);
}

/** What a form that shows the Host Agreement in effect now sends back. Also for check scripts that apply to host. */
export function hostAgreementShown(now: Date): Shown {
  return Object.fromEntries(agreementsToAccept("hosting", now).map((a) => [a.name, a.version]));
}

/** Whether this host holds the Host Agreement in the version in effect now. */
export async function holdsHostAgreement(userId: string, now: Date, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  const due = currentVersion("host-agreement", now).version;
  const [line] = await reader
    .select({ id: schema.agreementAcceptances.id })
    .from(schema.agreementAcceptances)
    .where(and(eq(schema.agreementAcceptances.userId, userId), eq(schema.agreementAcceptances.document, "host-agreement"), eq(schema.agreementAcceptances.version, due)));
  return Boolean(line);
}

/** Whether this host has accepted any version of the Host Agreement: then a version she does not hold is "a new version" to her. */
export async function acceptedHostAgreementBefore(userId: string, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  const [line] = await reader
    .select({ id: schema.agreementAcceptances.id })
    .from(schema.agreementAcceptances)
    .where(and(eq(schema.agreementAcceptances.userId, userId), eq(schema.agreementAcceptances.document, "host-agreement")))
    .limit(1);
  return Boolean(line);
}

/**
 * Agreeing to the Identity Check Notice, before an identity check is asked of Stripe. Returns the
 * version agreed to, which the check's own line keeps. Throws when the notice shown is not the
 * current one.
 *
 * Someone who has agreed to the notice in effect is not asked again, and no line stands under their button: a host
 * agreed to it with the Host Agreement (`hostingLines`), and anyone else at an earlier press. Nothing is written
 * for them, and what their page sent is not judged.
 */
export async function acceptIdentityNotice(input: { userId: string; shown: Shown; now: Date }): Promise<string> {
  const due = currentVersion("identity-check-notice", input.now).version;
  if (await holdsIdentityNotice(input.userId, input.now)) return due;
  if (input.shown["identity-check-notice"] !== due) throw new AgreementError(STALE_AGREEMENTS);
  await db.transaction((tx) => writeLines(tx, input.userId, [{ name: "identity-check-notice", version: due }], "identity_check", input.now));
  return due;
}

/** Whether this person has agreed to the Identity Check Notice in the version in effect now. Staff's card says so before staff open a host's ID picture at Stripe (plans/62-stand-in-hosts.md, decision 19). */
export async function holdsIdentityNotice(userId: string, now: Date, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  const due = currentVersion("identity-check-notice", now).version;
  const [line] = await reader
    .select({ id: schema.agreementAcceptances.id })
    .from(schema.agreementAcceptances)
    .where(and(eq(schema.agreementAcceptances.userId, userId), eq(schema.agreementAcceptances.document, "identity-check-notice"), eq(schema.agreementAcceptances.version, due)));
  return Boolean(line);
}

/**
 * Whether this person passed the identity check under an earlier Identity Check Notice and has not agreed to the
 * one in effect (plans/62-stand-in-hosts.md, decision 19). A host who does is asked in the box on her Hosting page,
 * with the Host Agreement: one tick for both. Someone who never passed the check owes nothing: the notice is
 * shown to them right before their check.
 */
export async function owesIdentityNotice(userId: string, now: Date, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  if (await holdsIdentityNotice(userId, now, reader)) return false;
  const [passed] = await reader
    .select({ id: schema.identityChecks.id })
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
    .limit(1);
  return Boolean(passed);
}

/** What the box on the Hosting page asks this host to accept with its one tick: the Host Agreement, and the Identity Check Notice if she owes it. */
export async function hostBoxAgreements(userId: string, now: Date): Promise<AgreementToAccept[]> {
  const due = agreementsToAccept("hosting", now);
  if (!(await owesIdentityNotice(userId, now))) return due;
  const notice = currentVersion("identity-check-notice", now);
  return [...due, { name: "identity-check-notice", title: DOCUMENTS["identity-check-notice"].title, version: notice.version, draft: notice.draft, href: versionHref("identity-check-notice", notice.version) }];
}

/**
 * The Identity Check Notice, accepted in the box on the Hosting page by a host who owes it (see `owesIdentityNotice`),
 * inside the step that accepts the Host Agreement. Writes nothing for a host who owes none. Throws when the box
 * did not show the notice in effect.
 */
export async function acceptOwedIdentityNoticeIn(tx: Tx, input: { userId: string; shown: Shown; now: Date }): Promise<void> {
  if (!(await owesIdentityNotice(input.userId, input.now, tx))) return;
  const due = currentVersion("identity-check-notice", input.now).version;
  if (input.shown["identity-check-notice"] !== due) throw new AgreementError(STALE_AGREEMENTS);
  await writeLines(tx, input.userId, [{ name: "identity-check-notice", version: due }], "host_new_version", input.now);
}

/**
 * The consent to the face check before a call (plans/62-stand-in-hosts.md, part 4, decision 34): the host ticked the
 * box beside the Face Check Notice. One line for the notice's version, like every other agreement; asked once for
 * each version. `shown` is the version the page showed; throws when that is not the one in effect.
 */
export async function acceptFaceCheckNotice(input: { userId: string; shown: string | null; now: Date }): Promise<void> {
  const due = currentVersion("face-check-notice", input.now).version;
  if (input.shown !== due) throw new AgreementError(STALE_AGREEMENTS);
  await db.transaction((tx) => writeLines(tx, input.userId, [{ name: "face-check-notice", version: due }], "face_check", input.now));
}

/** Whether this host has agreed to the Face Check Notice in the version in effect now. */
export async function holdsFaceCheckNotice(userId: string, now: Date, reader: Pick<typeof db, "select"> = db): Promise<boolean> {
  const due = currentVersion("face-check-notice", now).version;
  const [line] = await reader
    .select({ id: schema.agreementAcceptances.id })
    .from(schema.agreementAcceptances)
    .where(and(eq(schema.agreementAcceptances.userId, userId), eq(schema.agreementAcceptances.document, "face-check-notice"), eq(schema.agreementAcceptances.version, due)));
  return Boolean(line);
}

/** For a page: the three general documents are the ones in the stamp. */
export const GENERAL = GENERAL_DOCUMENTS;
