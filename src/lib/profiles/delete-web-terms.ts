/**
 * What only the WEBSITE says before a person deletes their account (the area "delete-account-web-terms",
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4i; part 4, rule 5): what happens to their
 * monthly contributions and to a contribution or a tip that is only held, and what becomes of a host's project.
 *
 * The phone apps must never show a word of a tip, a contribution or a project. So these three sentences are an
 * area of their own, which the apps do not carry and no file of the apps' door reads: the website's page reads it
 * itself (src/app/account/delete/page.tsx), beside the sentences it shares with the apps (./delete-words.ts). A
 * test holds both (./delete-words.test.ts).
 *
 * Each says what the press does or what is kept afterwards, like the area "delete-account-terms": the person goes
 * ahead on it, so a round of translating can leave it out until a lawyer has read it. Nothing is recorded about
 * these sentences, and none of them is a recorded wording.
 *
 * Sentences only, and no imports.
 */
export const DELETE_ACCOUNT_WEB_TERMS = {
  /** Among what happens now: for someone who gives or is given anything that has not ended. */
  supportsEnd: "Your monthly contributions end, and a contribution or a tip that is only held is let go.",
  /** Among what happens now: for a host whose project is running. */
  projectDown: "Your project is taken down.",
  /** Among what is removed and kept: for a host who ever had a project (plans/45-phone-apps/19c-wiping-an-account.md). */
  projectRemoved: "Your project's name, posts and pictures are removed. Contributions that were paid are kept as payment records.",
} as const;
export type DeleteAccountWebTerms = typeof DELETE_ACCOUNT_WEB_TERMS;
