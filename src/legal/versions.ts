/**
 * The legal documents of the site and their versions (plans/46-agreements-live.md).
 *
 * Every version is a file of its own under ./documents and is named here with the day it takes
 * effect. A version that people have been shown is never edited and never taken out: a change is
 * a new version. So the text someone accepted last year can always be shown again.
 *
 * Two kinds of version:
 *   - a DRAFT may still hold blanks ("[COMPANY NAME]"). Every page that shows one says "Draft. Not
 *     in force yet." Accepting a draft proves only that the draft was accepted.
 *   - a PUBLISHED version holds no blank (a test refuses one that does): names and addresses are
 *     written into its text. Its text is frozen, so nothing set later can change what an earlier
 *     acceptance was an acceptance of.
 *
 * A version whose day has not come is "coming": it can be read at its own address, the page of
 * the current version announces it, and people are emailed (part 2 of the plan). A published
 * version that follows a published one must be added here at least 30 days before its day,
 * unless it says why it is urgent; registry.test.ts keeps watch over that.
 *
 * This file holds the list without the texts, so that code which only needs to know WHICH version
 * is in effect (the gate of every page, the app's door) does not carry seven long documents with
 * it. The texts are in registry.ts.
 *
 * No database and no network here.
 */
export const DOCUMENT_NAMES = ["terms-of-service", "payment-terms", "community-rules", "host-agreement", "privacy-policy", "copyright-policy", "identity-check-notice", "face-check-notice"] as const;
export type DocumentName = (typeof DOCUMENT_NAMES)[number];

export type DocumentVersion = {
  /** The version's name: the day it was written, as "2026-11-20". Never reused. */
  version: string;
  /** The day it takes effect, at the start of that day in UTC. */
  effectiveFrom: string;
  /** The day it was added to this list, which is the day people could first read it. */
  addedOn: string;
  /** A draft may hold blanks and is not in force. */
  draft: boolean;
  /** What changed against the version before, in a sentence or two, for the notice and the email. Empty for a first version. */
  summary: string;
  /** Why a published version takes effect less than 30 days after it was added: the law, or an urgent risk. */
  urgent?: string;
};

/** How long before its day a new published version has to be readable (the Terms, section 23.2; the Host Agreement, 19.2). */
export const NOTICE_DAYS = 30;

const first = (): DocumentVersion[] => [{ version: "2026-11-20", effectiveFrom: "2026-11-20", addedOn: "2026-11-20", draft: true, summary: "" }];
/**
 * The second draft of five documents (plans/62-stand-in-hosts.md, part 2, decision 18): one still picture of a call
 * may be sent to Connect with a report, and staff may look at a host's ID picture at Stripe after a report that
 * someone else took a call. A draft follows a draft, so it takes effect on the day it is added: nothing was in force.
 */
const second = (summary: string): DocumentVersion[] => [...first(), { version: "2026-11-30", effectiveFrom: "2026-11-30", addedOn: "2026-11-30", draft: true, summary }];
/**
 * The third draft of two documents (plans/62-stand-in-hosts.md, part 4, decision 34): the face check before a call.
 * A document cannot have two versions that take effect on one day, so these take effect the day after the second.
 */
const third = (before: string, summary: string): DocumentVersion[] => [...second(before), { version: "2026-12-01", effectiveFrom: "2026-12-01", addedOn: "2026-11-30", draft: true, summary }];
/**
 * The fourth draft of the Privacy Policy (plans/72-page-visits.md, choice B): it takes back "We do not use advertising
 * or analytics trackers" and says how visits to host pages are counted, so the privacy page never hides counting
 * that is on. The third draft took 1 December, and a document cannot have two versions that take effect on one day,
 * so this one is named for, and takes effect on, the day after. A draft follows a draft: nothing was in force.
 */
const VISITS_DRAFT: DocumentVersion = {
  version: "2026-12-02",
  effectiveFrom: "2026-12-02",
  addedOn: "2026-12-02",
  draft: true,
  summary:
    "We count visits to host pages ourselves, without cookies and without any other company's tool, so that a host can see how many visits their page had (sections 2.2, 2.4, 3, 4.1, 7 and 12). A scrambled mark made from your internet address and your browser's name is kept until the next day; after that only a number for each host and each day. The count keeps no record of who opened which page.",
};
const ONE_PICTURE = "You may now take one still picture of a call and send it only to Connect with a report.";

export const DOCUMENTS: Record<DocumentName, { title: string; path: string; versions: DocumentVersion[] }> = {
  "terms-of-service": { title: "Terms of Service", path: "/terms", versions: second(`Section 7.2: ${ONE_PICTURE} Not for a report about someone under 18 or about nudity or sexual content. Only our staff see it, and it is deleted 30 days after the report is closed.`) },
  "payment-terms": { title: "Payment Terms", path: "/payment-terms", versions: first() },
  "community-rules": { title: "Community Rules", path: "/rules", versions: second(`Rule 7: ${ONE_PICTURE}`) },
  "host-agreement": { title: "Host Agreement", path: "/host-agreement", versions: second(`Section 4.8: ${ONE_PICTURE} A customer may send us such a picture of a call with you.`) },
  "privacy-policy": { title: "Privacy Policy", path: "/privacy", versions: [...third("A picture you add to a report: what it is, that only our staff see it, and that it is deleted 30 days after the report is closed. And that our staff may look at a host's ID picture at Stripe when a customer reports that someone else took that host's call.", "Section 4.2 and \"Face data\": a host about whom a report that someone else took a call is open is asked for a face check before each call. Amazon Web Services does it for us, with the host's consent, and nothing of it is kept but one line for each check. Section 4.3 names Amazon Web Services."), VISITS_DRAFT] },
  "copyright-policy": { title: "Copyright and Content Complaints Policy", path: "/copyright", versions: first() },
  "identity-check-notice": { title: "Identity Check Notice", path: "/identity-notice", versions: third("Section 3: our staff may look at a host's ID pictures at Stripe when a customer reports that someone else took a call of that host. Section 6: before the check you tick a box that you are doing it yourself, with your own ID.", "New section 3a: the face check before a call, for a host about whom a report that someone else took a call is open. Amazon Web Services does it for us; nothing of it is kept but one line for each check. Section 5: our rule for destroying face data.") },
  /** The short notice beside the box that is ticked before a face check (plans/62-stand-in-hosts.md, part 4, decision 34). The consent is a line for this document. */
  "face-check-notice": { title: "Face Check Notice", path: "/face-check-notice", versions: [{ version: "2026-11-30", effectiveFrom: "2026-11-30", addedOn: "2026-11-30", draft: true, summary: "" }] },
};

export function isDocumentName(name: string): name is DocumentName {
  return (DOCUMENT_NAMES as readonly string[]).includes(name);
}

/** The start of a version's day, as a moment. */
export const dayOf = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

/** The versions of a document, oldest first. */
export function versionsOf(name: DocumentName): DocumentVersion[] {
  return [...DOCUMENTS[name].versions].sort((a, b) => dayOf(a.effectiveFrom).getTime() - dayOf(b.effectiveFrom).getTime());
}

export function findVersion(name: DocumentName, version: string): DocumentVersion | null {
  return DOCUMENTS[name].versions.find((v) => v.version === version) ?? null;
}

/** The version in effect at this moment: the newest whose day has come. */
export function currentVersion(name: DocumentName, now: Date): DocumentVersion {
  const due = versionsOf(name).filter((v) => dayOf(v.effectiveFrom).getTime() <= now.getTime());
  // Every document's first version is in effect from the day the document exists.
  return due[due.length - 1] ?? versionsOf(name)[0];
}

/** The next version whose day has not come, or null. */
export function comingVersion(name: DocumentName, now: Date): DocumentVersion | null {
  return versionsOf(name).find((v) => dayOf(v.effectiveFrom).getTime() > now.getTime()) ?? null;
}

/** The three documents everyone accepts when finishing sign-up. Their versions make up the stamp on a person's line. */
export const GENERAL_DOCUMENTS = ["terms-of-service", "payment-terms", "community-rules"] as const satisfies readonly DocumentName[];
/** What a host accepts on top. */
export const HOSTING_DOCUMENTS = ["host-agreement"] as const satisfies readonly DocumentName[];

export type Occasion = "sign_up" | "hosting";
export type AgreementToAccept = { name: DocumentName; title: string; version: string; draft: boolean; /** The address of exactly this version. */ href: string };

/** The address of one version of a document, so that a link beside a button leads to the text that button accepts. */
export function versionHref(name: DocumentName, version: string): string {
  return `${DOCUMENTS[name].path}?version=${encodeURIComponent(version)}`;
}

/**
 * Which documents, in which versions, a person is asked to accept at this moment. The website
 * and the phone app both ask this one function, so they can never ask for different things.
 */
export function agreementsToAccept(occasion: Occasion, now: Date): AgreementToAccept[] {
  const names: readonly DocumentName[] = occasion === "sign_up" ? GENERAL_DOCUMENTS : HOSTING_DOCUMENTS;
  return names.map((name) => {
    const v = currentVersion(name, now);
    return { name, title: DOCUMENTS[name].title, version: v.version, draft: v.draft, href: versionHref(name, v.version) };
  });
}

/**
 * The short stamp kept on a person's own line (`user.termsVersion`): the versions of the three
 * general documents they hold. The gate compares it with this, as it compared a constant before.
 * Only these three are in it: a new Host Agreement or privacy policy sends nobody back to the
 * welcome step.
 */
export function generalStamp(now: Date): string {
  return GENERAL_DOCUMENTS.map((name) => `${name}@${currentVersion(name, now).version}`).join("|");
}
