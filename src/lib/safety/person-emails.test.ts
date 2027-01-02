/**
 * The emails about safety that a person receives, sentence by sentence (plans/171, part 5, piece 5j): for an
 * English receiver each is to the letter what it was before there were languages; for a German receiver each is
 * written from that receiver's words, wherever a translator put the sentences and their blanks. German is made up:
 * no language has a translation yet.
 */
import { describe, expect, it } from "vitest";
import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import { sentencesOf, translated } from "@/lib/home/translated";
import { RULES } from "@/lib/terms";
import { AREAS, type Area } from "@/words/areas";
import { AUTO_PAUSE_WORDS, ratingsWarning } from "./auto-pause-rules";
import { ENGLISH_SAFETY_EMAIL, SAFETY_EMAIL, SAFETY_EMAIL_TERMS } from "./email-words";
import { FACE_WORDS, faceHostEmail, holdHostEmail } from "./face-words";
import { ID_CHECK_EMAILS, idHolderEmail } from "./identity-words";
import { PAUSED_ACCOUNT_TERMS } from "./paused-words";
import { ENGLISH_SAFETY_SAID, isRuleKey, pausedEmail, reportClosedEmail, reportMoneyEmail, warningEmail, type SafetyEmailSaid } from "./person-emails";

const SUPPORT = "help@connect.example";
const E = ENGLISH_SAFETY_SAID;

// ---- A German receiver's words, made up. Sentences change places, blanks move, and one stays English (it waits).
const T = SAFETY_EMAIL_TERMS;
const GERMAN: SafetyEmailSaid = {
  own: translated(SAFETY_EMAIL, {
    reportClosedSubject: [SAFETY_EMAIL.reportClosedSubject, "Geprüft: deine Meldung R-{reference}"],
    reportClosed: [SAFETY_EMAIL.reportClosed, "Wir haben getan, was wir für richtig hielten. Danke für deine Meldung R-{reference}."],
    reportAgain: [SAFETY_EMAIL.reportAgain, "Melde es bitte wieder, wenn noch etwas geschieht."],
    warningSubject: [SAFETY_EMAIL.warningSubject, "Die Regeln von {app}: eine Erinnerung"],
    warningLead: [SAFETY_EMAIL.warningLead, "Bei {app} gilt diese Regel:"],
  }),
  mistake: "Schreib an {supportEmail}, wenn das ein Irrtum ist.",
  terms: translated(SAFETY_EMAIL_TERMS, {
    reportClosedNotCharged: [T.reportClosedNotCharged, "Für diesen Anruf zahlst du nichts. Danke für deine Meldung R-{reference}."],
    "rules.scam": [T.rules.scam, "Keine Tricks, um an Geld zu kommen. ({title})"],
    warningKeep: [T.warningKeep, "Schreib an {supportEmail}, wenn das ein Irrtum ist. Alle Regeln: {url}. Bitte halte dich daran."],
    pausedSubject: [T.pausedSubject, "Pausiert: dein Konto bei {app}"],
    pausedRule: [T.pausedRule, "Dein Konto ist wegen dieser Regel pausiert:"],
    pausedUnderage: [T.pausedUnderage, "{app} ist nur für Erwachsene, und die Prüfung ergab ein Alter unter 18. Dein Konto ist pausiert."],
    pausedRatingsHost: [T.pausedRatingsHost, "Von {raters} oder mehr Leuten hast du als Gastgeber im Schnitt {average} oder weniger. {app} hat dein Konto deshalb von selbst pausiert."],
    pausedMeans: [T.pausedMeans, "Bei einem Irrtum: {supportEmail}. Du kannst dich noch anmelden, aber keine Anrufe buchen oder führen."],
    ratingsSubject: [T.ratingsSubject, "Niedrige Bewertungen bei {app}"],
    ratingsHost: [T.ratingsHost, "{warnAverage} oder weniger: das ist dein Schnitt als Gastgeber bei {app}."],
    ratingsLine: [T.ratingsLine, "Frühestens in {days, plural, one {# Tag} other {# Tagen}} wird ein Konto pausiert, das von {raters} oder mehr Leuten {lowAverage} oder weniger hat."],
    ratingsCounted: [T.ratingsCounted, "Fragen an {supportEmail}. Jede Person zählt einmal."],
    faceSubject: [T.faceSubject, "Ein Gesichtscheck vor deinen Anrufen"],
    faceReported: [T.faceReported, "Wir sehen es uns an: jemand hat {app} gesagt, dass eine andere Person einen deiner Anrufe geführt hat."],
    faceNotice: [T.faceNotice, "{url} sagt, was geschieht, wenn du nicht zustimmst."],
    idSubject: [T.idSubject, "Deine ID bei {app}: jemand wollte sie für ein weiteres Konto benutzen"],
    idRefused: [T.idRefused, "Eine ID gehört zu einem Konto. Jemand wollte die ID deines {app}-Kontos für ein neues benutzen; das wurde abgelehnt."],
    idNotYou: [T.idNotYou, "Schreib uns, wenn du es nicht warst."],
  }),
  frame: emailFrameIn(translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"], footer: [EMAIL_FRAME.footer, "Fragen: {supportEmail} · {app}"] }), "de"),
  language: "de",
  rules: translated(PAUSED_ACCOUNT_TERMS, { "reasons.rules.scam": [PAUSED_ACCOUNT_TERMS.reasons.rules.scam, "Kein Betrug."], "reasons.rules.offsite": [PAUSED_ACCOUNT_TERMS.reasons.rules.offsite, "Nichts an {app} vorbei bezahlen."] }).reasons.rules,
};

describe("the two areas", () => {
  it("are listed, hold sentences only, and say each sentence once", () => {
    expect(AREAS["safety-email"]).toBe(SAFETY_EMAIL);
    expect(AREAS["safety-email-terms"]).toBe(SAFETY_EMAIL_TERMS);
    const mine = [...sentencesOf(SAFETY_EMAIL), ...sentencesOf(SAFETY_EMAIL_TERMS)].map((one) => one.english);
    expect(new Set(mine).size).toBe(mine.length);
    const others = (Object.keys(AREAS) as Area[]).filter((area) => !area.startsWith("safety-email") && !area.endsWith("-refusals"));
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(mine.filter((english) => elsewhere.has(english))).toEqual([]);
  });

  it("every rule that says more than its title has its line, and that line is the title and the rule's own words", () => {
    for (const rule of RULES) {
      expect(isRuleKey(rule.key), rule.key).toBe(true);
      const line = (T.rules as Record<string, string>)[rule.key];
      if (rule.text === "") expect(line, rule.key).toBeUndefined();
      else expect(line, rule.key).toBe(`{title} ${rule.text.replaceAll(APP_NAME, "{app}")}`);
    }
    expect(Object.keys(T.rules).length).toBe(RULES.filter((rule) => rule.text !== "").length);
  });
});

describe("a report that staff have looked at, to the person who made it", () => {
  it("English, to the letter: closed with a note, and what became of the money of a call reported with \"Someone else took my call\"", () => {
    expect(reportClosedEmail(E, { name: "Sam", reference: 1042 })).toEqual({
      subject: "Your report R-1042 has been looked at",
      text: "Hi Sam,\n\nThank you for your report R-1042. We have looked at it and taken the action we thought right. For privacy we cannot say what that was.\n\nIf anything else happens, please report it again.",
    });
    // The app decided it, by the call's record (plans/179): nobody "looked into it", and nothing follows the one sentence.
    expect(reportMoneyEmail(E, { name: "Sam", reference: 7, found: "notCharged" })).toEqual({
      subject: "Your report R-7: the charge for the call",
      text: "Hi Sam,\n\nThank you for your report R-7. You are not charged for this call. If it was already charged, the money is on its way back to you.",
    });
    const second = (found: "notCharged" | "charged" | "nothingLeft") => reportMoneyEmail(E, { name: "Sam", reference: 7, found }).text.split("\n\n")[1];
    expect(second("charged")).toBe("Thank you for your report R-7. This call is charged as usual.");
    expect(second("nothingLeft")).toBe("Thank you for your report R-7. Nothing is charged for this call.");
    for (const found of ["notCharged", "charged", "nothingLeft"] as const) expect(reportMoneyEmail(E, { name: "Sam", reference: 7, found }).text).not.toMatch(/looked/i);
  });

  it("a German reporter, whoever closed it: their words, the number where the translator put it; a sentence that waits stays English", () => {
    expect(reportClosedEmail(GERMAN, { name: "Hana", reference: 1042 })).toEqual({
      subject: "Geprüft: deine Meldung R-1042",
      text: "Hallo Hana,\n\nWir haben getan, was wir für richtig hielten. Danke für deine Meldung R-1042.\n\nMelde es bitte wieder, wenn noch etwas geschieht.",
    });
    expect(reportMoneyEmail(GERMAN, { name: "Hana", reference: 7, found: "notCharged" }).text).toBe("Hallo Hana,\n\nFür diesen Anruf zahlst du nichts. Danke für deine Meldung R-7.");
    expect(reportMoneyEmail(GERMAN, { name: "Hana", reference: 7, found: "charged" }).text).toBe("Hallo Hana,\n\nThank you for your report R-7. This call is charged as usual.");
  });
});

describe("a reminder of the rules", () => {
  const input = { name: "Sam", rulesUrl: "https://app.example.test/rules", supportEmail: SUPPORT };
  const keep = `Please keep to the rules. Breaking them again can mean a paused or closed account. The full rules are at https://app.example.test/rules. If you think this is a mistake, write to ${SUPPORT}.`;

  it("English, to the letter: with a note and without, and the rule that is its title alone", () => {
    expect(warningEmail(E, { ...input, rule: "scam", note: "She asked for gift cards." })).toEqual({
      subject: `A reminder of the ${APP_NAME} rules`,
      text: `Hi Sam,\n\nThis is a reminder of one of the rules of ${APP_NAME}:\n\nNo scams. No tricks to get money or information out of the other person.\n\nShe asked for gift cards.\n\n${keep}`,
    });
    expect(warningEmail(E, { ...input, rule: "offsite", note: "" }).text).toBe(`Hi Sam,\n\nThis is a reminder of one of the rules of ${APP_NAME}:\n\nNo paying for a ${APP_NAME} call outside ${APP_NAME}. That is what keeps both people protected.\n\n${keep}`);
    // (The space after the title is what the email always wrote.)
    expect(warningEmail(E, { ...input, rule: "illegal", note: "" }).text).toBe(`Hi Sam,\n\nThis is a reminder of one of the rules of ${APP_NAME}:\n\nNothing illegal. \n\n${keep}`);
  });

  it("a German person, warned by an English admin: the rule in their words with its title where the translator put it, the admin's note as typed", () => {
    expect(warningEmail(GERMAN, { ...input, name: "Hana", rule: "scam", note: "She asked for {app} gift cards." })).toEqual({
      subject: `Die Regeln von ${APP_NAME}: eine Erinnerung`,
      text: `Hallo Hana,\n\nBei ${APP_NAME} gilt diese Regel:\n\nKeine Tricks, um an Geld zu kommen. (Kein Betrug.)\n\nShe asked for {app} gift cards.\n\nSchreib an ${SUPPORT}, wenn das ein Irrtum ist. Alle Regeln: https://app.example.test/rules. Bitte halte dich daran.`,
    });
    // A rule's line that waits for its translation is English whole: its title too, although the title has a German.
    expect(warningEmail(GERMAN, { ...input, rule: "offsite", note: "" }).text).toContain(`\n\nNo paying for a ${APP_NAME} call outside ${APP_NAME}. That is what keeps both people protected.\n\n`);
    // A rule that is its title alone is said in the receiver's words.
    expect(warningEmail({ ...GERMAN, rules: translated(PAUSED_ACCOUNT_TERMS, { "reasons.rules.illegal": [PAUSED_ACCOUNT_TERMS.reasons.rules.illegal, "Nichts Verbotenes."] }).reasons.rules }, { ...input, rule: "illegal", note: "" }).text).toContain("\n\nNichts Verbotenes. \n\n");
  });
});

describe("a paused account", () => {
  const means = `You can still sign in and see your past calls and receipts, but you cannot book, host or join calls until the pause is lifted. We are ending your requests that were waiting and cancelling your calls that have not started, at no charge to anyone. If you think this is a mistake, write to ${SUPPORT}.`;
  const english = (why: Parameters<typeof pausedEmail>[1]["why"]) => pausedEmail(E, { name: "Sam", why, supportEmail: SUPPORT });
  const itself = `The app made this pause by itself, without a person at ${APP_NAME} deciding it; a person will look at it if you write to us.`;

  it("English, to the letter: for a rule, with what the admin typed and without", () => {
    expect(english({ kind: "rule", rule: "scam", note: "She asked for gift cards." })).toEqual({ subject: `Your ${APP_NAME} account is paused`, text: `Hi Sam,\n\nYour account has been paused because of this rule:\n\nNo scams. She asked for gift cards.\n\n${means}` });
    expect(english({ kind: "rule", rule: "illegal", note: "" }).text).toBe(`Hi Sam,\n\nYour account has been paused because of this rule:\n\nNothing illegal.\n\n${means}`);
  });

  it("English, to the letter: the check under 18 and the app's own three pauses", () => {
    expect(english({ kind: "underage" }).text).toBe(`Hi Sam,\n\nYour account has been paused because the identity check you took gave an age under 18, and ${APP_NAME} is for adults only.\n\n${means}`);
    expect(english(AUTO_PAUSE_WORDS.reports.because).text).toBe(`Hi Sam,\n\nYour account has been paused automatically, because several different people who had paid calls with you reported you to us within a short time. ${itself}\n\n${means}`);
    for (const as of ["host", "customer"] as const) {
      expect(english(AUTO_PAUSE_WORDS.ratings.because(as)).text).toBe(
        `Hi Sam,\n\nYour account has been paused automatically, because your average rating as a ${as === "customer" ? "guest" : as}, counting paid calls only, is 2.0 or lower from 11 or more people. We wrote to you about your ratings before. ${itself}\n\n${means}`,
      );
    }
    expect(english(AUTO_PAUSE_WORDS.standIn.because).text).toBe(`Hi Sam,\n\nYour account has been paused automatically, because guests told us that someone other than you took their calls. ${itself}\n\n${means}`);
  });

  it("a German person, paused by an English admin or by the app: the rule's title as their paused page names it, the note as typed, the numbers where the translator put them", () => {
    const german = (why: Parameters<typeof pausedEmail>[1]["why"]) => pausedEmail(GERMAN, { name: "Hana", why, supportEmail: SUPPORT });
    const meansSaid = `Bei einem Irrtum: ${SUPPORT}. Du kannst dich noch anmelden, aber keine Anrufe buchen oder führen.`;
    expect(german({ kind: "rule", rule: "scam", note: "She asked for gift cards." })).toEqual({
      subject: `Pausiert: dein Konto bei ${APP_NAME}`,
      text: `Hallo Hana,\n\nDein Konto ist wegen dieser Regel pausiert:\n\nKein Betrug. She asked for gift cards.\n\n${meansSaid}`,
    });
    expect(german({ kind: "rule", rule: "offsite", note: "" }).text).toContain(`\n\nNichts an ${APP_NAME} vorbei bezahlen.\n\n`);
    expect(german({ kind: "underage" }).text).toBe(`Hallo Hana,\n\n${APP_NAME} ist nur für Erwachsene, und die Prüfung ergab ein Alter unter 18. Dein Konto ist pausiert.\n\n${meansSaid}`);
    expect(german({ kind: "ratings", as: "host" }).text).toBe(`Hallo Hana,\n\nVon 11 oder mehr Leuten hast du als Gastgeber im Schnitt 2.0 oder weniger. ${APP_NAME} hat dein Konto deshalb von selbst pausiert.\n\n${meansSaid}`);
    // A cause whose sentence waits is English.
    expect(german({ kind: "standIn" }).text).toContain("\n\nYour account has been paused automatically, because guests told us that someone other than you took their calls.");
  });
});

describe("the one warning about low ratings", () => {
  it("English, to the letter, under the old names too", () => {
    for (const as of ["host", "customer"] as const) {
      const email = ratingsWarning(ENGLISH_SAFETY_EMAIL, { name: "Sam", as, supportEmail: SUPPORT });
      expect(email).toEqual({
        subject: `Your ratings on ${APP_NAME} are low`,
        text: `Hi Sam,\n\nYour average rating as a ${as === "customer" ? "guest" : as} on ${APP_NAME}, counting paid calls only, is 2.5 or lower.\n\nWe are telling you because an account whose average is 2.0 or lower from 11 or more people is paused automatically, no sooner than 14 days from now. A paused account cannot book, host or join calls, and its memberships and running monthly contributions are paused.\n\nA rating starts to count a week after the call, and each person counts once. Your account page shows your average from the most recent people who rated you, after paid and free calls alike, so it can be a different number. If you have a question, write to ${SUPPORT}.`,
      });
      expect([AUTO_PAUSE_WORDS.ratings.warnSubject, AUTO_PAUSE_WORDS.ratings.warnText("Sam", as, SUPPORT)]).toEqual([email.subject, email.text]);
    }
  });

  it("a German person: the numbers where the translator put them, the days counted the German way", () => {
    expect(ratingsWarning(GERMAN, { name: "Hana", as: "host", supportEmail: SUPPORT })).toEqual({
      subject: `Niedrige Bewertungen bei ${APP_NAME}`,
      text: `Hallo Hana,\n\n2.5 oder weniger: das ist dein Schnitt als Gastgeber bei ${APP_NAME}.\n\nFrühestens in 14 Tagen wird ein Konto pausiert, das von 11 oder mehr Leuten 2.0 oder weniger hat.\n\nFragen an ${SUPPORT}. Jede Person zählt einmal.`,
    });
    // As a customer the first sentence waits: English, the rest German.
    expect(ratingsWarning(GERMAN, { name: "Hana", as: "customer", supportEmail: SUPPORT }).text.split("\n\n").slice(1, 3)).toEqual([
      `Your average rating as a guest on ${APP_NAME}, counting paid calls only, is 2.5 or lower.`,
      "Frühestens in 14 Tagen wird ein Konto pausiert, das von 11 oder mehr Leuten 2.0 oder weniger hat.",
    ]);
  });
});

describe("the face check before a host's calls", () => {
  it("English, to the letter, under the old names too", () => {
    const email = faceHostEmail(ENGLISH_SAFETY_EMAIL, { name: "Maya", appUrl: "https://app.example.test", supportEmail: SUPPORT });
    expect(email).toEqual({
      subject: "A face check before your next call",
      text: `Hi Maya,\n\nA guest told ${APP_NAME} that someone else took one of your calls.\n\nYou are asked for one quick face check before you enter your next call. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept. Please come two minutes early. Once it passes, you are not asked again because of this report.\n\nBefore the check you are shown a short notice and, if you have not agreed to it before, asked whether you agree. The notice says what happens if you do not: https://app.example.test/face-check-notice\n\nIf you think this is a mistake, write to ${SUPPORT}.`,
    });
    // Stripe no longer has the picture of her face: the ID check again, in the place of the face check and its notice.
    expect(faceHostEmail(ENGLISH_SAFETY_EMAIL, { name: "Maya", appUrl: "https://app.example.test", supportEmail: SUPPORT, newId: true }).text).toBe(
      `Hi Maya,\n\nA guest told ${APP_NAME} that someone else took one of your calls.\n\nThe picture from your identity check is no longer there to compare with. Please do the identity check again before your next call: https://app.example.test/identity\n\nIf you think this is a mistake, write to ${SUPPORT}.`,
    );
    expect([FACE_WORDS.hostSubject, FACE_WORDS.hostText("Maya", "https://app.example.test", SUPPORT)]).toEqual([email.subject, email.text]);
  });

  it("a German host, reported by an English guest: her words, the link where the translator put it", () => {
    const { subject, text } = faceHostEmail(GERMAN, { name: "Hana", appUrl: "https://app.example.test", supportEmail: SUPPORT });
    expect(subject).toBe("Ein Gesichtscheck vor deinen Anrufen");
    const paragraphs = text.split("\n\n");
    expect(paragraphs[0]).toBe("Hallo Hana,");
    expect(paragraphs[1]).toBe(`Wir sehen es uns an: jemand hat ${APP_NAME} gesagt, dass eine andere Person einen deiner Anrufe geführt hat.`);
    expect(paragraphs[2]).toBe(T.faceCheck);
    expect(paragraphs[3]).toBe("https://app.example.test/face-check-notice sagt, was geschieht, wenn du nicht zustimmst.");
    expect(paragraphs[4]).toBe(`Schreib an ${SUPPORT}, wenn das ein Irrtum ist.`);
  });
});

describe("a host on hold (plans/179, part 3): the one email she gets", () => {
  it("English, to the letter: in general words, what stays, and the way to the check", () => {
    const email = holdHostEmail(ENGLISH_SAFETY_EMAIL, { name: "Maya", appUrl: "https://app.example.test", supportEmail: SUPPORT });
    expect(email).toEqual({
      subject: "A face check before you can be booked again",
      text: `Hi Maya,\n\nGuests told ${APP_NAME} that someone other than you took their calls.\n\nUntil you pass one quick face check, nobody can book you, send you a request or become a member. The calls you have booked and your members stay as they are.\n\nYou can do the check now: https://app.example.test/face-check\n\nIf you think this is a mistake, write to ${SUPPORT}.`,
    });
    expect([FACE_WORDS.holdSubject, FACE_WORDS.holdText("Maya", "https://app.example.test", SUPPORT)]).toEqual([email.subject, email.text]);
    // Never who, and never how many.
    expect(email.text).not.toMatch(/\b(two|second|2|reports?)\b/i);
  });
});

describe("one ID, one account: to the account that already has the ID", () => {
  it("English, to the letter, under the old names too; it names nobody but the receiver", () => {
    const email = idHolderEmail(ENGLISH_SAFETY_EMAIL, { name: "Sam", supportEmail: SUPPORT });
    expect(email).toEqual({
      subject: `Someone tried to use your ID for another ${APP_NAME} account`,
      text: `Hi Sam,\n\nSomeone tried to use the ID on your ${APP_NAME} account to confirm a new account. That check was refused: one ID can be linked to one account only.\n\nIf it was you: one person can have one account, and this is yours. Sign in with this email address.\n\nIf it was not you, write to us.\n\n—\n${APP_NAME} · questions: ${SUPPORT}`,
    });
    expect([ID_CHECK_EMAILS.holderSubject, `Hi Sam,\n\n${ID_CHECK_EMAILS.holderEmail}\n\n—\n${APP_NAME} · questions: ${SUPPORT}`]).toEqual([email.subject, email.text]);
  });

  it("a German holder, whoever tried the ID: their words, with the frame's last line in German", () => {
    expect(idHolderEmail(GERMAN, { name: "Hana", supportEmail: SUPPORT })).toEqual({
      subject: `Deine ID bei ${APP_NAME}: jemand wollte sie für ein weiteres Konto benutzen`,
      text: `Hallo Hana,\n\nEine ID gehört zu einem Konto. Jemand wollte die ID deines ${APP_NAME}-Kontos für ein neues benutzen; das wurde abgelehnt.\n\n${T.idYours}\n\nSchreib uns, wenn du es nicht warst.\n\n—\nFragen: ${SUPPORT} · ${APP_NAME}`,
    });
  });
});
