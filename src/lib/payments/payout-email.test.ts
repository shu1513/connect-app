import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import { GETTING_PAID_WORDS } from "@/lib/home/getting-paid-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { sentencesOf, shownWaiting, translated, type Translations } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { topPriceEmail } from "@/lib/profiles/top-price-email";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { AREAS, words } from "@/words/areas";
import { EARNINGS_TERMS } from "./earnings-box-words";
import { cameBackWords } from "./earnings-words";
import { payoutCameBackWords, reasonInWords } from "./payout-came-back-words";
import { emailOnlyText, PAYOUT_EMAIL_IN_ENGLISH, payoutEmailIn, type PayoutEmailSaid } from "./payout-email-in";
import { payoutEmailSaid } from "./payout-email-said";
import { PAYOUT_EMAIL, PAYOUT_EMAIL_TERMS } from "./payout-email-words";
import { payoutsReadyWords } from "./payouts-ready-rules";
import { couldNotSendWords, earningsReminderWords, uncollectedWords, type UncollectedFacts } from "./uncollected-words";

// Plan 171, part 5, piece 5h: the emails about money that goes to a host are written for the host who RECEIVES
// them, in her language; the English of each is to the letter what it was.

const nothing: UncollectedFacts = { sent: null, charge: null, notSent: null, checking: null, checkingCharge: null, abroad: false };
const LINKS = { pageLink: "https://x.test/h/maya", hostingLink: "https://x.test/host" };

/** A made-up language's words of an area: the translations named, English for the rest. */
const german = <T,>(english: T, translations: Translations): T => translated(english, translations);

/** The words of a made-up German receiver: sentences in another order, blanks moved. What is not named here still waits in English. */
const GERMAN: PayoutEmailSaid = payoutEmailIn(
  {
    email: german(PAYOUT_EMAIL, {
      sentSubject: [PAYOUT_EMAIL.sentSubject, "{amount}: deine Einnahmen sind unterwegs"],
      sendingSubject: [PAYOUT_EMAIL.sendingSubject, "Wir senden dir deine Einnahmen"],
      triedSubject: [PAYOUT_EMAIL.triedSubject, "Wir wollten dir deine Einnahmen senden"],
      deletedOpening: [PAYOUT_EMAIL.deletedOpening, "Es geht um Einnahmen, die du nicht abgeholt hattest. Dein Konto bei {app} hast du gelöscht."],
      lookAtEarnings: [PAYOUT_EMAIL.lookAtEarnings, "Was du jetzt abholen kannst, zeigt „{earnings}“ auf deiner Hosting-Seite."],
      couldNotSendSubject: [PAYOUT_EMAIL.couldNotSendSubject, "Wir konnten dir deine Einnahmen nicht senden"],
      noAccount: [PAYOUT_EMAIL.noAccount, "Du hast noch kein Auszahlungskonto eingerichtet."],
      accountNotReady: [PAYOUT_EMAIL.accountNotReady, "Dein Auszahlungskonto bei Stripe ist nicht bereit."],
      waitingSubject: [PAYOUT_EMAIL.waitingSubject, "Bei {app} warten {amount} auf dich"],
      waiting: [PAYOUT_EMAIL.waiting, "Bei {app} warten {amount} auf dich. Melde dich an und hole sie ab:"],
      cameBackSubject: [PAYOUT_EMAIL.cameBackSubject, "Eine Zahlung an deine Bank kam zurück"],
      "reasons.account_closed": [PAYOUT_EMAIL.reasons.account_closed, "das Bankkonto ist geschlossen"],
      readySubject: [PAYOUT_EMAIL.readySubject, "Du kannst jetzt Zahlungen erhalten"],
      ready: [PAYOUT_EMAIL.ready, "Du kannst jetzt Zahlungen erhalten."],
      readyHoursLive: [PAYOUT_EMAIL.readyHoursLive, "Deine freien Zeiten sind jetzt sichtbar. Du kannst jetzt Zahlungen erhalten."],
      topPriceQuestion: [PAYOUT_EMAIL.topPriceQuestion, "Ein Mensch liest, was du an {supportEmail} schreibst."],
    }),
    terms: german(PAYOUT_EMAIL_TERMS, {
      silentOpening: [PAYOUT_EMAIL_TERMS.silentOpening, "Seit 90 Tagen hast du dein Konto bei {app} nicht benutzt. Dann senden wir die Einnahmen selbst, abzüglich 25 Cent (Host Agreement, Abschnitt 7.7)."],
      waitedOpening: [PAYOUT_EMAIL_TERMS.waitedOpening, "{days, plural, one {# Tag} other {# Tage}} lang lagen Einnahmen in deinem Stripe-Konto. Länger als 90 Tage hält Stripe dort kein Geld."],
      sent: [PAYOUT_EMAIL_TERMS.sent, "{amount} in US-Dollar an dein Stripe-Auszahlungskonto gesendet."],
      paidOwn: [PAYOUT_EMAIL_TERMS.paidOwn, "{amount} aus deinem eigenen Stripe-Konto an deine Bank gezahlt."],
      chargeTaken: [PAYOUT_EMAIL_TERMS.chargeTaken, "Der Betrag oben ist, was danach gesendet wurde. Abgezogene Gebühr: {charge}."],
      nothingSent: [PAYOUT_EMAIL_TERMS.nothingSent, "Es wurde nichts gesendet."],
      notSent: [PAYOUT_EMAIL_TERMS.notSent, "{amount} wurden in dieser Abholung nicht gesendet."],
      checkingWithCharge: [PAYOUT_EMAIL_TERMS.checkingWithCharge, "Mit einer Gebühr von {charge} wird noch geprüft: {amount}. Stripe hat noch nicht klar geantwortet."],
      checkingOwn: [PAYOUT_EMAIL_TERMS.checkingOwn, "Wird noch geprüft: {amount}. Wenn es geklappt hat, ist es auf dem Weg zu deiner Bank."],
      tryAgainDeleted: [PAYOUT_EMAIL_TERMS.tryAgainDeleted, "Du musst nichts tun. Wir versuchen es von selbst wieder."],
      tryAgainSilent: [PAYOUT_EMAIL_TERMS.tryAgainSilent, "In etwa 30 Tagen versuchen wir es wieder, wenn du dein Konto bis dahin nicht benutzt hast."],
      stripePays: [PAYOUT_EMAIL_TERMS.stripePays, "Stripe zahlt das Erhaltene auf dein Bankkonto."],
      collectYourself: [PAYOUT_EMAIL_TERMS.collectYourself, "Auf deiner Hosting-Seite kannst du mit „{button}“ einmal in 24 Stunden selbst abholen."],
      couldNotSend: [PAYOUT_EMAIL_TERMS.couldNotSend, "Bei {app} warten {amount} auf dich. Es konnte nicht gesendet werden, und nichts wurde abgezogen."],
      staysYours: [PAYOUT_EMAIL_TERMS.staysYours, "Das Geld bleibt deins."],
      afterNinetyDays: [PAYOUT_EMAIL_TERMS.afterNinetyDays, "Nach 90 Tagen ohne Anmeldung senden wir selbst, abzüglich 25 Cent."],
      ownCameBack: [PAYOUT_EMAIL_TERMS.ownCameBack, "Nichts ist verloren. Deine Bank hat die {amount} zurückgeschickt."],
      ownCheckDetails: [PAYOUT_EMAIL_TERMS.ownCheckDetails, "Bitte prüfe unter „{gettingPaid}“ auf deiner Host-Seite dein Bankkonto."],
      ownNoPress: [PAYOUT_EMAIL_TERMS.ownNoPress, "Wir versuchen es etwa einmal am Tag wieder. „{button}“ musst du nicht noch einmal drücken."],
      ownWriteToUs: [PAYOUT_EMAIL_TERMS.ownWriteToUs, "Schreib uns an {supportEmail}, wir helfen dir."],
      ownTriedAgain: [PAYOUT_EMAIL_TERMS.ownTriedAgain, "Wir versuchen die Zahlung etwa einmal am Tag wieder."],
      cameBackWhy: [PAYOUT_EMAIL_TERMS.cameBackWhy, "Stripe nennt als Grund: {reason}. Deine Bank hat die {amount} zurückgeschickt, nichts ist verloren."],
      cameBackEarlier: [PAYOUT_EMAIL_TERMS.cameBackEarlier, "Deine Bank hat die {amount} aus deinem früheren Auszahlungskonto zurückgeschickt."],
      checkDetails: [PAYOUT_EMAIL_TERMS.checkDetails, "Schreib an {supportEmail}, wenn das Formular nicht aufgeht. „{button}“ musst du nicht drücken. Prüfe dein Bankkonto unter „{gettingPaid}“."],
      checkDetailsEarlier: [PAYOUT_EMAIL_TERMS.checkDetailsEarlier, "Drücke unter „{gettingPaid}“ auf „{update}“. „{button}“ musst du nicht drücken. Sonst schreib an {supportEmail}."],
      writeToUs: [PAYOUT_EMAIL_TERMS.writeToUs, "Schreib uns an {supportEmail}, wir helfen dir."],
      topPriceSubject: [PAYOUT_EMAIL_TERMS.topPriceSubject, "{top} für 15 Minuten: dein neuer Preis bei {app}"],
      topPriceChanged: [PAYOUT_EMAIL_TERMS.topPriceChanged, "Jetzt {top} für 15 Minuten: der höchste Preis deiner Seite bei {app} hat sich geändert."],
      topPriceWas: [PAYOUT_EMAIL_TERMS.topPriceWas, "Wir haben deinen Preis auf {top} gesetzt, denn er war {was} für 15 Minuten."],
      topPriceChange: [PAYOUT_EMAIL_TERMS.topPriceChange, "Höchstens {top} für 15 Minuten. Ändern kannst du deinen Preis hier:"],
    }),
    earningsTerms: german(EARNINGS_TERMS, {
      collectButton: [EARNINGS_TERMS.collectButton, "Einnahmen abholen"],
      "last.nothingConfirmed": [EARNINGS_TERMS.last.nothingConfirmed, "Noch ist nichts als gesendet bestätigt."],
      "last.nothingSent": [EARNINGS_TERMS.last.nothingSent, "Nichts wurde gesendet und keine Gebühr abgezogen."],
    }),
    hosting: german(HOSTING_FRAME_WORDS, { "app.earnings": [HOSTING_FRAME_WORDS.app.earnings, "Meine Einnahmen"], "jump.paid": [HOSTING_FRAME_WORDS.jump.paid, "Auszahlung"] }),
    payouts: german(GETTING_PAID_WORDS, { earlierButton: [GETTING_PAID_WORDS.earlierButton, "Bankdaten bei Stripe ändern"] }),
    frame: emailFrameIn(german(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"], footer: [EMAIL_FRAME.footer, "Fragen an {supportEmail} · {app}"] }), "de"),
  },
  "de",
);

describe("the two areas", () => {
  it("are in the server's list, and every English sentence is sound", () => {
    expect(AREAS["payout-email"]).toBe(PAYOUT_EMAIL);
    expect(AREAS["payout-email-terms"]).toBe(PAYOUT_EMAIL_TERMS);
    expect(words("en", "payout-email")).toBe(PAYOUT_EMAIL);
    expect(sentencesOf(PAYOUT_EMAIL)).toHaveLength(20);
    expect(sentencesOf(PAYOUT_EMAIL_TERMS)).toHaveLength(37);
    for (const { name, english } of [...sentencesOf(PAYOUT_EMAIL), ...sentencesOf(PAYOUT_EMAIL_TERMS)]) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("are for the server only: the phone apps carry neither", () => {
    const bundled = readFileSync("mobile/src/lib/words.ts", "utf8");
    expect(bundled).not.toContain("payout-email");
  });

  it("the sentences her earnings box already says, and the names inside a sentence, are read from the screens' own areas", () => {
    expect(PAYOUT_EMAIL_IN_ENGLISH.box.nothingConfirmed).toBe("Nothing is confirmed as sent yet.");
    expect(PAYOUT_EMAIL_IN_ENGLISH.box.nothingSent).toBe("Nothing was sent, and no collection charge was taken.");
    expect(PAYOUT_EMAIL_IN_ENGLISH.names).toEqual({
      collect: { said: "Collect earnings", english: "Collect earnings" },
      earnings: { said: "My earnings", english: "My earnings" },
      gettingPaid: { said: "Getting paid", english: "Getting paid" },
      updateEarlier: { said: "Update its bank details at Stripe", english: "Update its bank details at Stripe" },
    });
    // No second copy of any of them stands in the two areas.
    const own = [...sentencesOf(PAYOUT_EMAIL), ...sentencesOf(PAYOUT_EMAIL_TERMS)].map((one) => one.english);
    for (const elsewhere of ["Nothing is confirmed as sent yet.", "Nothing was sent, and no collection charge was taken.", "Collect earnings", "My earnings", "Getting paid", "Update its bank details at Stripe"]) {
      for (const sentence of own) expect(sentence, elsewhere).not.toContain(elsewhere);
    }
  });

  it("the server's own reader gives English for English, and for a language with nothing translated yet", () => {
    const facts = { ...nothing, sent: "$12.38", notSent: "$12.38", checking: "$12.38", checkingCharge: "$0.25" };
    expect(uncollectedWords(facts, payoutEmailSaid("en"))).toEqual(uncollectedWords(facts));
    expect(uncollectedWords(facts, payoutEmailSaid("de"))).toEqual(uncollectedWords(facts));
    expect(payoutCameBackWords({ amount: "£31.20", failureCode: "account_closed", earlier: true, supportEmail: SUPPORT_EMAIL }, payoutEmailSaid("de"))).toEqual(payoutCameBackWords({ amount: "£31.20", failureCode: "account_closed", earlier: true, supportEmail: SUPPORT_EMAIL }));
    expect(topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example", payoutEmailSaid("de"))).toEqual(topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example"));
  });
});

describe("an English receiver's email is to the letter what it was", () => {
  it("earnings the app sent to a host who was silent for 90 days, with a share not sent and one still being checked", () => {
    expect(uncollectedWords({ ...nothing, sent: "$12.38", charge: "$0.25", notSent: "$12.38", checking: "$12.38", checkingCharge: "$0.25", abroad: true })).toEqual({
      subject: "We sent you your earnings: $12.38",
      text: [
        `You have not used your ${APP_NAME} account for 90 days. When that happens, we send the earnings that are ready to your payout account ourselves, less the usual collection charge of 25 cents (the Host Agreement, section 7.7).`,
        "",
        "Sent to your Stripe payout account: $12.38, in US dollars.",
        "The collection charge that was taken: $0.25. The amount above is what was sent after it.",
        "Not sent in this collection: $12.38.",
        "Still being checked: $12.38, with a collection charge of $0.25. We have no clear answer from Stripe for it yet. If it went through, it is in your Stripe payout account.",
        "If you have not used your account by then, we try again in about 30 days.",
        '"My earnings" on your Hosting page shows what is yours to collect now.',
        "",
        "Stripe pays what it received to your bank account. If your bank account is not in US dollars, Stripe turns the dollars into your own money when it pays your bank, at its exchange rate of that moment.",
        "",
        'You can collect your earnings yourself, once in 24 hours, with "Collect earnings" on your Hosting page.',
      ].join("\n"),
    });
  });

  it("the same to a host who deleted her account, which goes to her address alone and ends with the plain last lines", () => {
    const told = uncollectedWords({ ...nothing, notSent: "$29.36", checkingCharge: "$0.20", deleted: true });
    expect(told.subject).toBe("We are sending you your earnings");
    expect(emailOnlyText(told.text)).toBe(
      [
        `You deleted your ${APP_NAME} account. This is about earnings you had not collected.`,
        "",
        "Nothing is confirmed as sent yet.",
        "Not sent in this collection: $29.36.",
        "Still being checked: a collection charge of $0.20. We do not know yet whether it is taken.",
        "We try again by ourselves. You do not need to do anything.",
        "",
        "—",
        `${APP_NAME} · questions: ${SUPPORT_EMAIL}`,
      ].join("\n"),
    );
    expect(uncollectedWords({ ...nothing, deleted: true }).text).toBe(`You deleted your ${APP_NAME} account. This is about earnings you had not collected.\n\nNothing was sent.`);
  });

  it("a host paid in her own name: what is still being checked is on its way to her bank", () => {
    expect(uncollectedWords({ ...nothing, checking: "US$18.72", checkingCharge: "US$0.25", notSent: "US$1.00", ownAccount: true }).text).toBe(
      [
        "Some of your earnings had waited in your Stripe account for 75 days. Stripe does not keep money there for more than 90 days. When that happens, we have the earnings that are ready paid to your bank ourselves, less the usual collection charge.",
        "",
        "Nothing is confirmed as sent yet.",
        "Not sent in this collection: US$1.00.",
        "Still being checked: US$18.72, with a collection charge of US$0.25. We have no clear answer from Stripe for it yet. If it went through, it is on its way to your bank.",
        "We try again by ourselves, about once a day.",
        '"My earnings" on your Hosting page shows what is yours to collect now.',
        "",
        'You can collect your earnings yourself, once in 24 hours, with "Collect earnings" on your Hosting page.',
      ].join("\n"),
    );
  });

  it("earnings that could not be sent", () => {
    expect(couldNotSendWords({ amount: "$40.00", reason: "not_ready" })).toEqual({
      subject: "We could not send you your earnings",
      text: [
        `You have $40.00 waiting at ${APP_NAME}. You have not used your account for 90 days, so we tried to send it to your payout account ourselves, less the usual collection charge of 25 cents. It could not be sent, and nothing was taken.`,
        "",
        "Your payout account at Stripe, the company that pays your bank, is not ready.",
        "",
        "The money stays yours. Sign in and look at your payout details on your Hosting page. While you do not use your account, we try again about once a month. We do not write to you about this again while nothing changes.",
      ].join("\n"),
    });
  });

  it("a payment from her own Stripe account that her bank sent back", () => {
    expect(cameBackWords({ amount: "A$84.55" })).toEqual({
      subject: "A payment to your bank came back",
      text:
        "We had Stripe pay A$84.55 of your earnings to your bank. Your bank sent the payment back, so the money is in your Stripe account again. Nothing is lost.\n\n" +
        'This mostly happens when the bank details at Stripe are wrong or the bank account is closed. Please check them: on your host page, under "Getting paid", open Stripe\'s form and look at your bank account.\n\n' +
        'You do not need to press "Collect earnings" again. We try the payment again by ourselves, about once a day, until it goes through.',
    });
    expect(emailOnlyText(cameBackWords({ amount: "A$84.55", deleted: true, supportEmail: "help@example.com" }).text)).toBe(
      "We had Stripe pay A$84.55 of your earnings to your bank. Your bank sent the payment back, so the money is in your Stripe account again. Nothing is lost.\n\n" +
        "This mostly happens when the bank details at Stripe are wrong or the bank account is closed. Please write to us at help@example.com, and we will help you put your bank details right.\n\n" +
        "We try the payment again by ourselves, about once a day, until it goes through.\n\n" +
        `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`,
    );
  });

  it("a payment from her payout account that her bank sent back: the account she had before she moved, and a host who cannot sign in", () => {
    expect(payoutCameBackWords({ amount: "£31.20", failureCode: "account_closed", earlier: true, supportEmail: "support@connect.example" }).text).toBe(
      "Stripe paid £31.20 from the payout account you had before you moved to your bank, and your bank sent the payment back. The reason Stripe gives: the bank account is closed. Nothing is lost: Stripe put the money back into that Stripe payout account.\n\n" +
        'Stripe cannot pay your bank until your bank details there are right. Please check them: on your host page, under "Getting paid", press "Update its bank details at Stripe" below your earlier payout account and look at the bank account there. Once they are right, Stripe pays the money to your bank on one of its next payout days. You do not need to press "Collect earnings" again. If you cannot open the form, write to us at support@connect.example.',
    );
    expect(payoutCameBackWords({ amount: "$39.75", failureCode: "could_not_process", cannotSignIn: true, supportEmail: "support@connect.example" }).text).toBe(
      "Stripe paid $39.75 from your payout account to your bank, and your bank sent the payment back. Nothing is lost: Stripe put the money back into your Stripe payout account.\n\n" +
        "Stripe cannot pay your bank until your bank details there are right. Please write to us at support@connect.example, and we will help you put them right.",
    );
    expect(payoutCameBackWords({ amount: "$39.75", failureCode: null, earlier: true, cannotSignIn: true, supportEmail: "s@e.example" }).text.startsWith("Stripe paid $39.75 from the payout account you had before you moved to your bank, and your bank sent the payment back. Nothing is lost: Stripe put the money back into that Stripe payout account.\n\n")).toBe(true);
  });

  it("the founder's list still reads each of the bank's reasons in English", () => {
    expect(["no_account", "account_closed", "account_frozen", "invalid_account_number", "incorrect_account_holder_name"].map(reasonInWords)).toEqual([
      "the bank could not find an account with these details",
      "the bank account is closed",
      "the bank account is frozen",
      "the account number is not valid",
      "the name on the bank account does not match",
    ]);
    // A name every object has is no code of Stripe's.
    for (const none of [null, "", "toString", "constructor", "could_not_process"]) expect(reasonInWords(none)).toBeNull();
  });

  it("her price that came down with her top price", () => {
    expect(topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example")).toEqual({
      subject: `Your price on ${APP_NAME} is now $1,500.00 per 15 minutes`,
      text: [
        "Hi Hana,",
        "",
        `The highest price your ${APP_NAME} page can charge has changed: it is now $1,500.00 per 15 minutes.`,
        "",
        "Your price was $2,000.00 per 15 minutes, which is more than that, so we have set it to $1,500.00. New requests are at the new price. Requests and calls already made keep the price they were made at.",
        "",
        "You can change your price on your Hosting page. The highest it can be is $1,500.00 per 15 minutes:",
        "https://connect.example/host",
        "",
        `If you have a question about this, write to ${SUPPORT_EMAIL}. A person reads it.`,
        "",
        `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`,
      ].join("\n"),
    });
  });
});

describe("the same emails for a German receiver (made-up translations, sentences in another order, blanks moved)", () => {
  it("earnings the app sent: every line is hers, and the button's name inside a sentence is as her screen says it", () => {
    const told = uncollectedWords({ ...nothing, sent: "$12.38", charge: "$0.25", notSent: "$12.38", checking: "$12.38", checkingCharge: "$0.25" }, GERMAN);
    expect(told.subject).toBe("$12.38: deine Einnahmen sind unterwegs");
    expect(told.text).toBe(
      [
        `Seit 90 Tagen hast du dein Konto bei ${APP_NAME} nicht benutzt. Dann senden wir die Einnahmen selbst, abzüglich 25 Cent (Host Agreement, Abschnitt 7.7).`,
        "",
        "$12.38 in US-Dollar an dein Stripe-Auszahlungskonto gesendet.",
        "Der Betrag oben ist, was danach gesendet wurde. Abgezogene Gebühr: $0.25.",
        "$12.38 wurden in dieser Abholung nicht gesendet.",
        "Mit einer Gebühr von $0.25 wird noch geprüft: $12.38. Stripe hat noch nicht klar geantwortet.",
        "In etwa 30 Tagen versuchen wir es wieder, wenn du dein Konto bis dahin nicht benutzt hast.",
        "Was du jetzt abholen kannst, zeigt „Meine Einnahmen“ auf deiner Hosting-Seite.",
        "",
        "Stripe zahlt das Erhaltene auf dein Bankkonto.",
        "",
        "Auf deiner Hosting-Seite kannst du mit „Einnahmen abholen“ einmal in 24 Stunden selbst abholen.",
      ].join("\n"),
    );
  });

  it("the two sentences of her earnings box are read in her words too, and a count takes her language's form", () => {
    expect(uncollectedWords({ ...nothing, checking: "A$5.00", ownAccount: true }, GERMAN)).toEqual({
      subject: "Wir senden dir deine Einnahmen",
      text: [
        "75 Tage lang lagen Einnahmen in deinem Stripe-Konto. Länger als 90 Tage hält Stripe dort kein Geld.",
        "",
        "Noch ist nichts als gesendet bestätigt.",
        "Wird noch geprüft: A$5.00. Wenn es geklappt hat, ist es auf dem Weg zu deiner Bank.",
        "Was du jetzt abholen kannst, zeigt „Meine Einnahmen“ auf deiner Hosting-Seite.",
        "",
        "Auf deiner Hosting-Seite kannst du mit „Einnahmen abholen“ einmal in 24 Stunden selbst abholen.",
      ].join("\n"),
    });
    expect(uncollectedWords(nothing, GERMAN).text).toContain("\n\nNichts wurde gesendet und keine Gebühr abgezogen.\n\n");
    expect(uncollectedWords(nothing, GERMAN).subject).toBe("Wir wollten dir deine Einnahmen senden");
  });

  it("a host who deleted her account: her opening, and the plain last lines in her words", () => {
    const told = uncollectedWords({ ...nothing, notSent: "$29.36", deleted: true }, GERMAN);
    expect(emailOnlyText(told.text, GERMAN)).toBe(
      [`Es geht um Einnahmen, die du nicht abgeholt hattest. Dein Konto bei ${APP_NAME} hast du gelöscht.`, "", "Es wurde nichts gesendet.", "$29.36 wurden in dieser Abholung nicht gesendet.", "Du musst nichts tun. Wir versuchen es von selbst wieder.", "", "—", `Fragen an ${SUPPORT_EMAIL} · ${APP_NAME}`].join("\n"),
    );
  });

  it("earnings that could not be sent, and the reminder that earnings wait", () => {
    expect(couldNotSendWords({ amount: "$40.00", reason: "no_account" }, GERMAN)).toEqual({
      subject: "Wir konnten dir deine Einnahmen nicht senden",
      text: [`Bei ${APP_NAME} warten $40.00 auf dich. Es konnte nicht gesendet werden, und nichts wurde abgezogen.`, "", "Du hast noch kein Auszahlungskonto eingerichtet.", "", "Das Geld bleibt deins."].join("\n"),
    });
    expect(couldNotSendWords({ amount: "$40.00", reason: "not_ready" }, GERMAN).text).toContain("\n\nDein Auszahlungskonto bei Stripe ist nicht bereit.\n\n");
    expect(earningsReminderWords({ name: "Tom", amount: "$40.00", link: "https://connect.test/host" }, GERMAN)).toEqual({
      subject: `Bei ${APP_NAME} warten $40.00 auf dich`,
      text: `Hallo Tom,\n\nBei ${APP_NAME} warten $40.00 auf dich. Melde dich an und hole sie ab:\nhttps://connect.test/host\n\nNach 90 Tagen ohne Anmeldung senden wir selbst, abzüglich 25 Cent.`,
    });
  });

  it("a payment her bank sent back, from her own Stripe account", () => {
    expect(cameBackWords({ amount: "A$84.55" }, GERMAN)).toEqual({
      subject: "Eine Zahlung an deine Bank kam zurück",
      text: "Nichts ist verloren. Deine Bank hat die A$84.55 zurückgeschickt.\n\nBitte prüfe unter „Auszahlung“ auf deiner Host-Seite dein Bankkonto.\n\nWir versuchen es etwa einmal am Tag wieder. „Einnahmen abholen“ musst du nicht noch einmal drücken.",
    });
    expect(cameBackWords({ amount: "A$84.55", deleted: true, supportEmail: "help@example.com" }, GERMAN).text).toBe(
      "Nichts ist verloren. Deine Bank hat die A$84.55 zurückgeschickt.\n\nSchreib uns an help@example.com, wir helfen dir.\n\nWir versuchen die Zahlung etwa einmal am Tag wieder.",
    );
  });

  it("a payment her bank sent back, from her payout account: the bank's reason is said in her words inside her sentence", () => {
    expect(payoutCameBackWords({ amount: "$39.75", failureCode: "account_closed", supportEmail: "support@connect.example" }, GERMAN)).toEqual({
      subject: "Eine Zahlung an deine Bank kam zurück",
      text:
        "Stripe nennt als Grund: das Bankkonto ist geschlossen. Deine Bank hat die $39.75 zurückgeschickt, nichts ist verloren.\n\n" +
        "Schreib an support@connect.example, wenn das Formular nicht aufgeht. „Einnahmen abholen“ musst du nicht drücken. Prüfe dein Bankkonto unter „Auszahlung“.",
    });
    expect(payoutCameBackWords({ amount: "£31.20", failureCode: null, earlier: true, supportEmail: "support@connect.example" }, GERMAN).text).toBe(
      "Deine Bank hat die £31.20 aus deinem früheren Auszahlungskonto zurückgeschickt.\n\n" + "Drücke unter „Auszahlung“ auf „Bankdaten bei Stripe ändern“. „Einnahmen abholen“ musst du nicht drücken. Sonst schreib an support@connect.example.",
    );
    expect(payoutCameBackWords({ amount: "£31.20", failureCode: null, cannotSignIn: true, supportEmail: "support@connect.example" }, GERMAN).text.endsWith("\n\nSchreib uns an support@connect.example, wir helfen dir.")).toBe(true);
  });

  it("a sentence that still waits for its translation is English whole: the reason and the names inside it too", () => {
    // "cameBackEarlierWhy" has no German yet, and neither has the reason "no_account".
    const waiting = payoutCameBackWords({ amount: "£31.20", failureCode: "account_closed", earlier: true, supportEmail: "s@e.example" }, GERMAN).text;
    expect(waiting.startsWith("Stripe paid £31.20 from the payout account you had before you moved to your bank, and your bank sent the payment back. The reason Stripe gives: the bank account is closed. Nothing is lost:")).toBe(true);
    // A translated sentence around a reason that still waits takes the English reason as it is: there is nothing else to say.
    expect(payoutCameBackWords({ amount: "$1.00", failureCode: "no_account", supportEmail: "s@e.example" }, GERMAN).text).toContain("Stripe nennt als Grund: the bank could not find an account with these details.");
    // Only the labels are translated, the sentences she relies on are held back: the button keeps its English name inside them.
    const held: PayoutEmailSaid = { ...GERMAN, terms: PAYOUT_EMAIL_TERMS, email: PAYOUT_EMAIL };
    expect(uncollectedWords({ ...nothing, notSent: "$1.00" }, held)).toEqual({ ...uncollectedWords({ ...nothing, notSent: "$1.00" }), text: uncollectedWords({ ...nothing, notSent: "$1.00" }).text.replace("Nothing was sent, and no collection charge was taken.", "Nichts wurde gesendet und keine Gebühr abgezogen.") });
    expect(cameBackWords({ amount: "A$1.00" }, held)).toEqual(cameBackWords({ amount: "A$1.00" }));
    // A test server that marks what waits shows the mark around the whole sentence, with the English name inside.
    const marked: PayoutEmailSaid = { ...GERMAN, terms: translated(PAYOUT_EMAIL_TERMS, {}, true) };
    expect(cameBackWords({ amount: "A$1.00" }, marked).text).toContain(shownWaiting('You do not need to press "Collect earnings" again. We try the payment again by ourselves, about once a day, until it goes through.'));
  });

  it("\"You can now receive payments\", and her price that came down", () => {
    expect(payoutsReadyWords({ name: "Maya", hoursLive: true, ...LINKS }, GERMAN)).toEqual({ subject: "Du kannst jetzt Zahlungen erhalten", text: "Hallo Maya,\n\nDeine freien Zeiten sind jetzt sichtbar. Du kannst jetzt Zahlungen erhalten.\n\nhttps://x.test/h/maya" });
    expect(payoutsReadyWords({ name: "Maya", hoursLive: false, ...LINKS }, GERMAN).text).toBe("Hallo Maya,\n\nDu kannst jetzt Zahlungen erhalten.\n\nhttps://x.test/host");
    expect(topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example", GERMAN)).toEqual({
      subject: `$1,500.00 für 15 Minuten: dein neuer Preis bei ${APP_NAME}`,
      text: [
        "Hallo Hana,",
        "",
        `Jetzt $1,500.00 für 15 Minuten: der höchste Preis deiner Seite bei ${APP_NAME} hat sich geändert.`,
        "",
        "Wir haben deinen Preis auf $1,500.00 gesetzt, denn er war $2,000.00 für 15 Minuten.",
        "",
        "Höchstens $1,500.00 für 15 Minuten. Ändern kannst du deinen Preis hier:",
        "https://connect.example/host",
        "",
        `Ein Mensch liest, was du an ${SUPPORT_EMAIL} schreibst.`,
        "",
        `—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`,
      ].join("\n"),
    });
  });
});

describe("no word of these emails is written outside a sentence of an area", () => {
  /**
   * The English sentence with a sign in its first gap between two words (outside every blank): a made-up
   * translation must not hold the English sentence whole, or it would pass for one that still waits.
   */
  const changed = (english: string): string => {
    let depth = 0;
    for (let at = 0; at < english.length; at++) {
      if (english[at] === "{") depth++;
      else if (english[at] === "}") depth--;
      else if (english[at] === " " && depth === 0) return `${english.slice(0, at)} ~${english.slice(at)}`;
    }
    return english;
  };
  /**
   * Every sentence of an object between two marks, with its name in front: a word the code glued on by itself
   * would stand outside the marks, and a sentence no email writes would never show its name.
   */
  const wrapped = <T,>(english: T, area: string): T => translated(english, Object.fromEntries(sentencesOf(english).map((one) => [one.name, [one.english, `«${area}.${one.name}: ${changed(one.english)}»`] as const])));
  const WRAPPED = payoutEmailIn(
    {
      email: wrapped(PAYOUT_EMAIL, "email"),
      terms: wrapped(PAYOUT_EMAIL_TERMS, "terms"),
      earningsTerms: wrapped(EARNINGS_TERMS, "earnings-terms"),
      hosting: wrapped(HOSTING_FRAME_WORDS, "hosting"),
      payouts: wrapped(GETTING_PAID_WORDS, "payouts"),
      frame: emailFrameIn(wrapped(EMAIL_FRAME, "frame"), "de"),
    },
    "de",
  );
  /** What an email may hold beside sentences: an empty line, a link on a line of its own, and the dash over the last lines. */
  const stray = (told: { subject: string; text: string }): string[] => [told.subject, ...told.text.split("\n")].filter((line) => line !== "" && line !== "—" && !line.startsWith("https://") && !/^«.*»$/.test(line));

  it("in every reading of every email", () => {
    const either = <T,>(a: T, b: T): T[] => [a, b];
    let readings = 0;
    const look = (told: { subject: string; text: string }, about: unknown) => {
      readings++;
      expect(stray(told), JSON.stringify(about)).toEqual([]);
      expect(stray({ subject: told.subject, text: emailOnlyText(told.text, WRAPPED) }), JSON.stringify(about)).toEqual([]);
    };
    for (const sent of either(null, "$79.75"))
      for (const charge of either(null, "$0.25"))
        for (const notSent of either(null, "$24.76"))
          for (const checking of either(null, "$12.13"))
            for (const checkingCharge of either(null, "$0.20"))
              for (const abroad of either(false, true))
                for (const deleted of either(false, true))
                  for (const ownAccount of either(false, true)) {
                    const facts = { sent, charge, notSent, checking, checkingCharge, abroad, deleted, ownAccount };
                    look(uncollectedWords(facts, WRAPPED), facts);
                  }
    for (const reason of ["no_account", "not_ready"] as const) look(couldNotSendWords({ amount: "$40.00", reason }, WRAPPED), reason);
    look(earningsReminderWords({ name: "Tom", amount: "$40.00", link: "https://connect.test/host" }, WRAPPED), "reminder");
    for (const deleted of [false, true]) look(cameBackWords({ amount: "A$84.55", deleted, supportEmail: "help@example.com" }, WRAPPED), { deleted });
    for (const failureCode of [null, "no_account", "account_closed", "account_frozen", "invalid_account_number", "incorrect_account_holder_name", "could_not_process"])
      for (const cannotSignIn of [false, true]) for (const earlier of [false, true]) look(payoutCameBackWords({ amount: "£31.20", failureCode, cannotSignIn, earlier, supportEmail: "s@e.example" }, WRAPPED), { failureCode, cannotSignIn, earlier });
    for (const hoursLive of [true, false]) look(payoutsReadyWords({ name: "Maya", hoursLive, ...LINKS }, WRAPPED), { hoursLive });
    look(topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example", WRAPPED), "top price");
    expect(readings).toBe(256 + 2 + 1 + 2 + 28 + 2 + 1);
  });

  it("and every sentence of the two areas is written by some email", () => {
    const written: string[] = [];
    const keep = (told: { subject: string; text: string }) => written.push(told.subject, told.text);
    const either = <T,>(a: T, b: T): T[] => [a, b];
    for (const sent of either(null, "S"))
      for (const charge of either(null, "C"))
        for (const notSent of either(null, "N"))
          for (const checking of either(null, "K"))
            for (const checkingCharge of either(null, "KC"))
              for (const abroad of either(false, true)) for (const deleted of either(false, true)) for (const ownAccount of either(false, true)) keep(uncollectedWords({ sent, charge, notSent, checking, checkingCharge, abroad, deleted, ownAccount }, WRAPPED));
    for (const reason of ["no_account", "not_ready"] as const) keep(couldNotSendWords({ amount: "A", reason }, WRAPPED));
    keep(earningsReminderWords({ name: "Tom", amount: "A", link: "https://connect.test/host" }, WRAPPED));
    for (const deleted of [false, true]) keep(cameBackWords({ amount: "A", deleted, supportEmail: "E" }, WRAPPED));
    for (const failureCode of [null, ...Object.keys(PAYOUT_EMAIL.reasons)]) for (const cannotSignIn of [false, true]) for (const earlier of [false, true]) keep(payoutCameBackWords({ amount: "A", failureCode, cannotSignIn, earlier, supportEmail: "E" }, WRAPPED));
    for (const hoursLive of [true, false]) keep(payoutsReadyWords({ name: "Maya", hoursLive, ...LINKS }, WRAPPED));
    keep(topPriceEmail({ name: "Hana" }, { topPricePer15Cents: 150_000, priceWas: 200_000 }, "https://connect.example", WRAPPED));
    const all = written.join("\n");
    for (const { name } of sentencesOf(PAYOUT_EMAIL)) expect(all, name).toContain(`«email.${name}: `);
    for (const { name } of sentencesOf(PAYOUT_EMAIL_TERMS)) expect(all, name).toContain(`«terms.${name}: `);
    // And what is read from the screens' areas: the two sentences of her earnings box, and the four names.
    for (const elsewhere of ["earnings-terms.last.nothingConfirmed", "earnings-terms.last.nothingSent", "earnings-terms.collectButton", "hosting.app.earnings", "hosting.jump.paid", "payouts.earlierButton", "frame.hi", "frame.footer"]) {
      expect(`${all}\n${emailOnlyText("", WRAPPED)}`, elsewhere).toContain(`«${elsewhere}: `);
    }
  });
});

describe("each sender asks for the language of the host who receives the email", () => {
  it("reads her language beside her address, and hands it to the words and to the message", () => {
    for (const file of ["src/lib/payments/uncollected.ts", "src/lib/payments/payout-came-back.ts", "src/lib/payments/own-account-came-back.ts", "src/lib/payments/earnings-reminders.ts", "src/lib/payments/payouts-ready-round.ts", "src/lib/profiles/emails.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("receiverLanguages(");
      expect(source, file).toContain("payoutEmailSaid(language)");
      // Never the language of whoever looks at a page: the helper has no viewer, and the founder is not the receiver.
      expect(source, file).not.toContain("viewerLanguage");
      // A message from the app is told which language its words are in, so that the email's own two lines follow.
      for (const told of source.match(/await tell\(tx, \{[^\n]*/g) ?? []) expect(told, file).toContain("language }");
    }
    // The three that write to her address alone end with the frame's last lines, in her words.
    for (const file of ["src/lib/payments/uncollected.ts", "src/lib/payments/payout-came-back.ts", "src/lib/payments/own-account-came-back.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("text: emailOnlyText(told.text, said)");
      expect(source, file).not.toContain("questions:");
    }
  });
});
