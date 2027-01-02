import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { accountClosedEmail, accountTakenOffEmail, profileDecisionEmail } from "./decision-email";
import { PROFILE_EMAIL, PROFILE_EMAIL_TERMS, type ProfileEmailSaid } from "./email-words";
import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import { sentencesOf, translated } from "@/lib/home/translated";
import { PAUSED_ACCOUNT_TERMS } from "@/lib/safety/paused-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { AREAS, type Area } from "@/words/areas";

const host = { name: "Hana", handle: "hana_host" };

describe("the email a host gets about their profile", () => {
  it("approved: gives the address of their page and where to finish setting up", () => {
    const { subject, text } = profileDecisionEmail("approved", host, "https://connect.example");
    expect(subject).toBe(`Your ${APP_NAME} page is approved`);
    expect(text).toContain("Hi Hana,");
    expect(text).toContain("https://connect.example/@hana_host");
    expect(text).toContain("https://connect.example/host");
  });
  it("approved while the host has hidden their page: does not say it is public", () => {
    const { text } = profileDecisionEmail("approved", { ...host, hidden: true }, "https://connect.example");
    expect(text).toContain("hidden by you");
    expect(text).not.toContain("public:");
    expect(text).not.toContain("/@hana_host");
  });

  it("approved while unlisted: says so, with her page's address (plans/188-unlisted-page.md)", () => {
    const { text } = profileDecisionEmail("approved", { ...host, unlisted: true }, "https://connect.example");
    expect(text).toContain("Your host page is approved and unlisted: https://connect.example/@" + host.handle);
    // Hidden wins: the two are never written together, and a hidden page's address opens for nobody.
    expect(profileDecisionEmail("approved", { ...host, hidden: true, unlisted: true }, "https://connect.example").text).not.toContain("unlisted");
  });
  it("declined: says the page is not public and where to write, and no longer promises another look after an edit", () => {
    const { subject, text } = profileDecisionEmail("declined", host, "https://connect.example");
    expect(subject).toContain("not approved");
    expect(text).toContain("not public");
    expect(text).toContain("If you think this is a mistake, write to");
    expect(text).not.toContain("look at it again");
    expect(text).not.toContain("https://connect.example/host");
    expect(text).not.toContain("/@hana_host");
  });
  it("suspended: does not claim that every call has already been cancelled", () => {
    const { text } = profileDecisionEmail("suspended", host, "https://connect.example");
    expect(text).toContain("are being ended");
    expect(text).toContain("are being cancelled");
    expect(text).not.toContain("have ended");
    expect(text).not.toContain("were cancelled");
    expect(text).not.toContain("/@hana_host");
  });
});

// plans/171, part 5, piece 5j: these emails are written for the person who receives them. English is to the letter
// what it was; German is a made-up translation (no language has one yet), with sentences and blanks moved.
const URL = "https://connect.example";
const FOOTER = `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`;
const MISTAKE = `If you think this is a mistake, write to ${SUPPORT_EMAIL} and say what you want looked at again. A person reads it.`;
const P = PROFILE_EMAIL;
const PT = PROFILE_EMAIL_TERMS;
const GERMAN: ProfileEmailSaid = {
  own: translated(PROFILE_EMAIL, {
    approvedSubject: [P.approvedSubject, "Freigegeben: deine Seite bei {app}"],
    approvedPublic: [P.approvedPublic, "{url} ist deine Seite: sie ist freigegeben und öffentlich."],
    approvedNext: [P.approvedNext, "Was noch fehlt, zeigt deine Seite „Hosting“:"],
    takenOffAccountSubject: [P.takenOffAccountSubject, "Ein Konto wurde von deinem {app}-Konto genommen"],
    takenOffAccount: [P.takenOffAccount, "Wir konnten nicht sicher sein, dass es deins ist: darum haben wir bei {app} {account} entfernt."],
    takenOffProfileSubject: [P.takenOffProfileSubject, "Ein Konto wurde von deinem {app}-Profil genommen"],
    takenOffProfile: [P.takenOffProfile, "Wir haben {account} von deinem Profil bei {app} genommen."],
    confirmAgain: [P.confirmAgain, "Auf deiner Seite „Hosting“ kannst du es wieder bestätigen:"],
    mistakeAnswer: [P.mistakeAnswer, "Antworte auf diese E-Mail, wenn das ein Irrtum ist."],
  }),
  terms: translated(PROFILE_EMAIL_TERMS, {
    declinedSubject: [PT.declinedSubject, "Nicht freigegeben: dein Gastgeberprofil bei {app}"],
    declined: [PT.declined, "Deine Seite ist nicht öffentlich. Dein Gastgeberprofil wurde nicht freigegeben."],
    theReason: [PT.theReason, "Der Grund:"],
    mistakeWrite: [PT.mistakeWrite, "Ein Mensch liest es: schreib an {supportEmail}, wenn das ein Irrtum ist."],
    pageNeedsAccount: [PT.pageNeedsAccount, "Deine Seite wird nicht gezeigt, bis wieder ein Konto bestätigt ist."],
    closedSubject: [PT.closedSubject, "Geschlossen: dein Konto bei {app}"],
    closed: [PT.closed, "Du kannst dich nicht mehr anmelden. Dein Konto bei {app} wurde geschlossen."],
    closedOwnRequest: [PT.closedOwnRequest, "Du hast uns gebeten, dein Konto zu schließen."],
  }),
  paused: translated(PAUSED_ACCOUNT_TERMS, { "reasons.rules.scam": [PAUSED_ACCOUNT_TERMS.reasons.rules.scam, "Kein Betrug."] }),
  frame: emailFrameIn(translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"], footer: [EMAIL_FRAME.footer, "Fragen: {supportEmail} · {app}"] }), "de"),
  language: "de",
};
const GERMAN_FOOTER = `—\nFragen: ${SUPPORT_EMAIL} · ${APP_NAME}`;

describe("the two areas of these emails", () => {
  it("are listed, and say each sentence once", () => {
    expect(AREAS["profile-email"]).toBe(PROFILE_EMAIL);
    expect(AREAS["profile-email-terms"]).toBe(PROFILE_EMAIL_TERMS);
    const mine = [...sentencesOf(PROFILE_EMAIL), ...sentencesOf(PROFILE_EMAIL_TERMS)].map((one) => one.english);
    expect(new Set(mine).size).toBe(mine.length);
    const others = (Object.keys(AREAS) as Area[]).filter((area) => !area.startsWith("profile-email") && !area.endsWith("-refusals"));
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(mine.filter((english) => elsewhere.has(english))).toEqual([]);
  });
});

describe("a page's decision, for the host who receives it", () => {
  it("English, to the letter: approved (shown and hidden), declined and suspended, with a reason and without", () => {
    const next = `People can ask you for a call once your hours are set on your calendar. To accept a call you need your ID check and your payouts. Your Hosting page shows what is left to do:\n${URL}/host`;
    expect(profileDecisionEmail("approved", host, URL)).toEqual({ subject: `Your ${APP_NAME} page is approved`, text: `Hi Hana,\n\nYour host page is approved and public: ${URL}/@hana_host\n\n${next}\n\n${FOOTER}` });
    expect(profileDecisionEmail("approved", { ...host, hidden: true }, URL).text).toBe(`Hi Hana,\n\nYour host profile is approved. Your page is hidden by you at the moment; you can show it again on your Hosting page.\n\n${next}\n\n${FOOTER}`);
    expect(profileDecisionEmail("declined", host, URL)).toEqual({ subject: `Your ${APP_NAME} host profile was not approved`, text: `Hi Hana,\n\nYour host profile was not approved. Your page is not public.\n\n${MISTAKE}\n\n${FOOTER}` });
    expect(profileDecisionEmail("suspended", host, URL, "No scams. She asked for gift cards.")).toEqual({
      subject: `Your ${APP_NAME} host page has been suspended`,
      text: `Hi Hana,\n\nYour host page has been suspended and is no longer public. Requests that are waiting for your answer are being ended, and your upcoming calls are being cancelled at no charge to your customers.\n\nThe reason:\n\nNo scams. She asked for gift cards.\n\n${MISTAKE}\n\n${FOOTER}`,
    });
  });

  it("a German host, decided by an English staff member: her words, the link where the translator put it, the rule's title in German and the typed words as typed", () => {
    expect(profileDecisionEmail("approved", host, URL, null, GERMAN)).toEqual({
      subject: `Freigegeben: deine Seite bei ${APP_NAME}`,
      text: `Hallo Hana,\n\n${URL}/@hana_host ist deine Seite: sie ist freigegeben und öffentlich.\n\nWas noch fehlt, zeigt deine Seite „Hosting“:\n${URL}/host\n\n${GERMAN_FOOTER}`,
    });
    expect(profileDecisionEmail("declined", host, URL, "No scams. She asked for gift cards.", GERMAN)).toEqual({
      subject: `Nicht freigegeben: dein Gastgeberprofil bei ${APP_NAME}`,
      text: `Hallo Hana,\n\nDeine Seite ist nicht öffentlich. Dein Gastgeberprofil wurde nicht freigegeben.\n\nDer Grund:\n\nKein Betrug. She asked for gift cards.\n\nEin Mensch liest es: schreib an ${SUPPORT_EMAIL}, wenn das ein Irrtum ist.\n\n${GERMAN_FOOTER}`,
    });
    // A sentence that waits for its translation is English, between German ones; a reason that names no rule is as typed.
    const suspended = profileDecisionEmail("suspended", host, URL, "Typed, with no rule.", GERMAN).text.split("\n\n");
    expect(suspended.slice(1, 4)).toEqual([PT.suspended, "Der Grund:", "Typed, with no rule."]);
  });
});

describe("a confirmed account taken off by the app's people", () => {
  it("English, to the letter: for someone with no host profile, for a host, and for a host whose page is no longer shown", () => {
    expect(accountTakenOffEmail({ name: "Sam", account: "Instagram @sam", hidden: false, hosting: false, url: URL })).toEqual({
      subject: `An account was taken off your ${APP_NAME} account`,
      text: `Hi Sam,\n\nWe removed Instagram @sam from your ${APP_NAME} account, because we could not be sure that it is yours. If your photo came from it, the photo was removed too.\n\nIf the account is yours, you can connect it again on your Account page:\n${URL}/account\n\nIf you think this is a mistake, answer this email.`,
    });
    const taken = `We took the account Instagram @maya off your ${APP_NAME} profile, because we could not be sure that it is yours to show there.`;
    const again = `If the account is yours, you can confirm it again on your Account page:\n${URL}/account#social\n\nIf you think this is a mistake, answer this email.`;
    expect(accountTakenOffEmail({ name: "Maya", account: "Instagram @maya", hidden: false, url: URL })).toEqual({ subject: `An account was taken off your ${APP_NAME} profile`, text: `Hi Maya,\n\n${taken}\n\n${again}` });
    expect(accountTakenOffEmail({ name: "Maya", account: "Instagram @maya", hidden: true, url: URL }).text).toBe(
      `Hi Maya,\n\n${taken}\n\nYour page needs one Instagram, TikTok or YouTube account that is confirmed automatically, and it has none now, so your page is not shown until such an account is confirmed again.\n\n${again}`,
    );
  });

  it("a German person: their words, the account's name where the translator put it", () => {
    expect(accountTakenOffEmail({ name: "Hana", account: "Instagram @hana", hidden: true, url: URL }, GERMAN)).toEqual({
      subject: `Ein Konto wurde von deinem ${APP_NAME}-Profil genommen`,
      text: `Hallo Hana,\n\nWir haben Instagram @hana von deinem Profil bei ${APP_NAME} genommen.\n\nDeine Seite wird nicht gezeigt, bis wieder ein Konto bestätigt ist.\n\nAuf deiner Seite „Hosting“ kannst du es wieder bestätigen:\n${URL}/account#social\n\nAntworte auf diese E-Mail, wenn das ein Irrtum ist.`,
    });
    expect(accountTakenOffEmail({ name: "Hana", account: "Instagram @hana", hidden: false, hosting: false, url: URL }, GERMAN)).toEqual({
      subject: `Ein Konto wurde von deinem ${APP_NAME}-Konto genommen`,
      // (The sentence that leads to the Account page waits for its translation: English.)
      text: `Hallo Hana,\n\nWir konnten nicht sicher sein, dass es deins ist: darum haben wir bei ${APP_NAME} Instagram @hana entfernt.\n\n${P.connectAgain}\n${URL}/account\n\nAntworte auf diese E-Mail, wenn das ein Irrtum ist.`,
    });
  });
});

describe("an account closed by the app's people", () => {
  const closed = `Your ${APP_NAME} account has been closed. You can no longer sign in. Requests that were waiting are ended, and calls that had not started are cancelled at no charge to anyone. Memberships and monthly contributions you were part of have ended.`;

  it("English, to the letter, whatever the reason is", () => {
    for (const reason of ["No scams. He asked two customers for gift cards.", "You asked us to close your account.", "You asked us to close your account. By email on 3 May.", "Typed."]) {
      expect(accountClosedEmail({ name: "Sam", reason })).toEqual({ subject: `Your ${APP_NAME} account has been closed`, text: `Hi Sam,\n\n${closed}\n\nThe reason:\n\n${reason}\n\n${MISTAKE}\n\n${FOOTER}` });
    }
  });

  it("the sentence the founder's form writes for a closing at the person's own wish is the one that is looked up", () => {
    expect(readFileSync("src/app/admin/people/actions.ts", "utf8")).toContain(`\`${PT.closedOwnRequest}\${note ? `);
  });

  it("a German person: their words; a rule's title and the form's own sentence are looked up, what was typed stays as typed", () => {
    const german = (reason: string) => accountClosedEmail({ name: "Hana", reason }, GERMAN);
    expect(german("No scams. He asked two customers for gift cards.")).toEqual({
      subject: `Geschlossen: dein Konto bei ${APP_NAME}`,
      text: `Hallo Hana,\n\nDu kannst dich nicht mehr anmelden. Dein Konto bei ${APP_NAME} wurde geschlossen.\n\nDer Grund:\n\nKein Betrug. He asked two customers for gift cards.\n\nEin Mensch liest es: schreib an ${SUPPORT_EMAIL}, wenn das ein Irrtum ist.\n\n${GERMAN_FOOTER}`,
    });
    const reasonOf = (reason: string) => german(reason).text.split("\n\n")[3];
    expect(reasonOf("You asked us to close your account.")).toBe("Du hast uns gebeten, dein Konto zu schließen.");
    expect(reasonOf("You asked us to close your account. By email on 3 May.")).toBe("Du hast uns gebeten, dein Konto zu schließen. By email on 3 May.");
    expect(reasonOf("You asked us to close your account, they said.")).toBe("You asked us to close your account, they said.");
    expect(reasonOf("Typed.")).toBe("Typed.");
  });
});
