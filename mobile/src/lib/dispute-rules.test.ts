import type { AppDispute, AppDisputeList } from "../../../src/lib/app-door/types";
import { afterChoosing, homeDisputeSaid, isDispute, isDisputeLink, isDisputeList, sameDisputeId } from "./dispute-rules";
import { localTime } from "./home-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ID = "du_1TomsDispute";
const DEBT = "0b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a11";
const UNREACHABLE = `Cannot reach ${APP_NAME}. Check your connection and try again.`;
const ABOUT = "Tom's bank has opened a dispute over the payment for your call with Tom on Thursday, December 3 at 2:00 PM EST.";
const list = (over: Partial<AppDisputeList> = {}): AppDisputeList => ({ title: "Bank disputes", entries: [{ id: ID, about: ABOUT, amount: "$40.00", where: "The bank is waiting for an answer." }], ...over });
/** Tom's dispute as Hana's screen is sent it while she may choose. */
const dispute = (over: Partial<AppDispute> = {}): AppDispute => ({
  id: ID,
  title: "A bank dispute",
  about: ABOUT,
  facts: [
    { label: "Amount", words: ["$40.00"] },
    { label: "The bank's reason", words: ["the cardholder says they did not make this payment"] },
    { label: "Opened", words: [{ time: "2026-12-20T19:20:00.000Z" }] },
    { label: "Where it stands", words: ["The bank is waiting for an answer."] },
  ],
  choose: {
    title: `What should ${APP_NAME} do?`,
    words: ["Choose by ", { time: "2026-12-21T19:20:00.000Z" }, `. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.`],
    options: [
      { choice: "fight", label: "Fight it", words: `${APP_NAME} sends the bank its record of this payment.` },
      { choice: "give_back", label: "Give the money back", words: `${APP_NAME} tells the bank that it does not contest the dispute.` },
    ],
    no: "Not now",
  },
  answered: [],
  means: [{ words: "While this is open, the money for this payment cannot be collected.", earnings: null }],
  write: "If you think something here is wrong, write to support@connect.example.",
  takeBacks: null,
  ...over,
});

describe("a host's bank disputes in the app", () => {
  it("a dispute's number is letters, digits and underscores, and nothing else reaches a screen's address", () => {
    for (const good of [ID, "dp_1Qabc", "du_0000000000000000"]) expect(sameDisputeId(good)).toBe(good);
    for (const bad of [undefined, null, 7, "", "du", "du 1", "../x", "du_1/choose", ["du_1TomsDispute"], "x".repeat(81)]) expect(sameDisputeId(bad)).toBe("");
  });

  it("a whole list is taken, and one that is not whole is not", () => {
    expect(isDisputeList(list())).toBe(true);
    for (const broken of [null, [], "x", {}, { ...list(), title: "" }, { ...list(), entries: [] }, { ...list(), entries: "one" }]) expect(isDisputeList(broken)).toBe(false);
    const [entry] = list().entries;
    for (const part of [{ id: "../x" }, { id: 7 }, { about: "" }, { amount: null }, { where: "" }]) expect(isDisputeList({ ...list(), entries: [{ ...entry, ...part }] })).toBe(false);
    // The amount and where it stands as one whole sentence (plans/171, piece 4h): taken when it is there, and a server from before sends none.
    expect(isDisputeList({ ...list(), entries: [{ ...entry, line: "$40.00: The bank is waiting for an answer." }] })).toBe(true);
    for (const line of ["", 7, null, ["$40.00"]]) expect(isDisputeList({ ...list(), entries: [{ ...entry, line }] })).toBe(false);
  });

  it("a way to a dispute's screen is its number and the words of the way there", () => {
    expect(isDisputeLink({ id: ID, read: "Read about this dispute" })).toBe(true);
    for (const broken of [null, ID, {}, { id: ID }, { id: ID, read: "" }, { id: "du 1", read: "Read about this dispute" }]) expect(isDisputeLink(broken)).toBe(false);
  });

  it("a whole dispute is taken: while she may choose, afterwards, with a word that leads to her earnings, and with take-backs", () => {
    expect(isDispute(dispute())).toBe(true);
    expect(isDispute(dispute({ choose: null, answered: [["You chose: fight it."], [`${APP_NAME} sent the bank its record of this payment`, " on ", { time: "2026-12-21T19:25:00.000Z" }, "."]] }))).toBe(true);
    expect(isDispute(dispute({ choose: null, means: [{ words: "This dispute no longer holds the money for this payment back. Your ", earnings: { link: "earnings", after: " show when it can be collected." } }] }))).toBe(true);
    expect(isDispute(dispute({ choose: null, takeBacks: { title: `Money ${APP_NAME} takes back`, words: "You had collected your share of this payment before the bank decided for the customer.", entries: [{ id: DEBT, amount: "$12.38", read: "Read about this" }] } }))).toBe(true);
  });

  it("a paragraph that begins with the word that leads to her earnings is taken too, whole in plain words with the cut beside it", () => {
    // A translation may put the link first: "<earnings>Ihre Einnahmen</earnings> zeigen, wann es geht."
    const first = { words: "Ihre Einnahmen zeigen, wann es geht.", earnings: null, linkFirst: { link: "Ihre Einnahmen", after: " zeigen, wann es geht." } };
    expect(isDispute(dispute({ choose: null, means: [first] }))).toBe(true);
    // The link alone is a paragraph: nothing stands after it.
    expect(isDispute(dispute({ choose: null, means: [{ words: "Einnahmen", earnings: null, linkFirst: { link: "Einnahmen", after: "" } }] }))).toBe(true);
    // Never without the plain words, never with half a link.
    for (const broken of [{ ...first, words: "" }, { ...first, linkFirst: { link: "", after: "x" } }, { ...first, linkFirst: { link: "x" } }, { ...first, linkFirst: "Ihre Einnahmen" }, { ...first, linkFirst: null }]) expect(isDispute({ ...dispute(), means: [broken] })).toBe(false);
  });

  it("a dispute that is not whole is treated as not reached", () => {
    for (const broken of [
      null,
      [],
      "x",
      {},
      { ...dispute(), id: "../x" },
      { ...dispute(), title: "" },
      { ...dispute(), about: "" },
      { ...dispute(), write: null },
      { ...dispute(), facts: [] },
      { ...dispute(), facts: [{ label: "Amount" }] },
      { ...dispute(), facts: [{ label: "", words: ["$40.00"] }] },
      { ...dispute(), facts: [{ label: "Opened", words: [{ time: "yesterday" }] }] },
      { ...dispute(), answered: "You chose: fight it." },
      { ...dispute(), answered: [[]] },
      { ...dispute(), means: [{ words: "" }] },
      { ...dispute(), means: [{ words: "x", earnings: "earnings" }] },
      { ...dispute(), means: [{ words: "x", earnings: { link: "" , after: "." } }] },
      { ...dispute(), means: [{ words: "x" }] },
      { ...dispute(), choose: undefined },
      { ...dispute(), takeBacks: undefined },
      { ...dispute(), takeBacks: { title: `Money ${APP_NAME} takes back`, words: "x", entries: [] } },
      { ...dispute(), takeBacks: { title: `Money ${APP_NAME} takes back`, words: "x", entries: [{ id: "12", amount: "$12.38", read: "Read about this" }] } },
      { ...dispute(), takeBacks: { title: `Money ${APP_NAME} takes back`, words: "x", entries: [{ id: DEBT, amount: "", read: "Read about this" }] } },
    ])
      expect(isDispute(broken)).toBe(false);
  });

  it("the buttons are only taken with everything they need, and with no choice but the two", () => {
    const choose = dispute().choose!;
    const [fight, giveBack] = choose.options;
    for (const part of [{ title: "" }, { words: [] }, { no: "" }, { options: [] }, { options: "two" }, { options: [{ ...fight, choice: "refund" }, giveBack] }, { options: [{ ...fight, label: "" }, giveBack] }, { options: [fight, { ...giveBack, words: 3 }] }])
      expect(isDispute({ ...dispute(), choose: { ...choose, ...part } })).toBe(false);
    // One of each, and no more: a panel with one button, with the same button twice, or with a third is not drawn.
    for (const options of [[fight], [giveBack], [fight, fight], [giveBack, giveBack], [fight, giveBack, fight]]) expect(isDispute({ ...dispute(), choose: { ...choose, options } })).toBe(false);
    expect(isDispute({ ...dispute(), choose: { ...choose, options: [giveBack, fight] } })).toBe(true);
  });

  it("after a press that was saved: the server's sentence, also when the reading after it did not reach Connect", () => {
    const saved = `Saved. ${APP_NAME} sends the bank its record of this payment.`;
    expect(afterChoosing({ ok: true, data: { said: saved } }, "no buttons", UNREACHABLE)).toBe(saved);
    expect(afterChoosing({ ok: true, data: { said: saved } }, "not reached", UNREACHABLE)).toBe(saved);
  });

  it("after a press that was refused: the server's own sentence, as it is, also when the reading after it did not reach Connect", () => {
    const over = "There is nothing to choose here any more: the time to choose is over, or the bank is no longer waiting for an answer.";
    expect(afterChoosing({ ok: false, code: "not_valid", message: over }, "no buttons", UNREACHABLE)).toBe(over);
    expect(afterChoosing({ ok: false, code: "not_valid", message: over }, "not reached", UNREACHABLE)).toBe(over);
    expect(afterChoosing({ ok: false, code: "not_signed_in", message: "Please sign in." }, "not reached", UNREACHABLE)).toBe("Please sign in.");
  });

  it("no answer came back: with the buttons still offered, that Connect could not be reached; otherwise nothing more, because the screen says how things stand or that it cannot read them", () => {
    const lost = { ok: false as const, code: "unreachable" as const, message: UNREACHABLE };
    expect(afterChoosing(lost, "buttons", UNREACHABLE)).toBe(UNREACHABLE);
    expect(afterChoosing(lost, "no buttons", UNREACHABLE)).toBeNull();
    // The screen is taken down and says itself that Connect cannot be reached: it is not said twice.
    expect(afterChoosing(lost, "not reached", UNREACHABLE)).toBeNull();
    // An answer that cannot be read is no answer.
    expect(afterChoosing({ ok: true, data: {} }, "buttons", UNREACHABLE)).toBe(UNREACHABLE);
  });
});

describe("the home screen's line about a dispute", () => {
  const UNTIL = "2026-12-21T19:20:00.000Z";
  /** The moment as "[iso the-way-it-is-written]": "own" is the app's own way. */
  const when = (iso: string, locale?: string) => `[${iso} ${locale ?? "own"}]`;

  it("a moment that names its sentence's language is written in it: English while the sentence waits, the app's way once it is translated", () => {
    const waits = ["A bank dispute waits for your answer until ", { time: UNTIL, written: "en" }, "."];
    // An English app: its own way, exactly as before.
    expect(homeDisputeSaid(waits, "en", undefined, when)).toBe(`A bank dispute waits for your answer until [${UNTIL} own].`);
    // A German app whose sentence still waits: the English sentence keeps an English date, whatever the phone speaks.
    expect(homeDisputeSaid(waits, "de", undefined, when)).toBe(`A bank dispute waits for your answer until [${UNTIL} en-US].`);
    expect(homeDisputeSaid(waits, "de", "de", when)).toBe(`A bank dispute waits for your answer until [${UNTIL} en-US].`);
    // A translated sentence, in another order: the way the app writes dates in that language.
    const translated = ["Bis ", { time: UNTIL, written: "de" }, " wartet ein Streit auf Ihre Antwort."];
    expect(homeDisputeSaid(translated, "de", "de", when)).toBe(`Bis [${UNTIL} de] wartet ein Streit auf Ihre Antwort.`);
    expect(homeDisputeSaid(translated, "de", undefined, when)).toBe(`Bis [${UNTIL} own] wartet ein Streit auf Ihre Antwort.`);
  });

  it("a moment from a server of before names no language and is written the app's own way; stressed words stay words", () => {
    expect(homeDisputeSaid(["Until ", { time: UNTIL }, ": ", { bold: "$40.00" }], "de", "de", when)).toBe(`Until [${UNTIL} own]: $40.00`);
    // Something that is no language of ours is not handed to the date tools.
    expect(homeDisputeSaid([{ time: UNTIL, written: "xx-nonsense" }], "de", "de", when)).toBe(`[${UNTIL} own]`);
  });

  it("the app's writer of a moment takes the way to write it", () => {
    expect(localTime(UNTIL, { zone: "UTC", locale: "en-US" })).toBe("Dec 21, 7:20 PM UTC");
    expect(localTime(UNTIL, { zone: "UTC", locale: "de" })).toMatch(/^21\. Dez\., 19:20/);
    // Left out: as before.
    expect(localTime(UNTIL, { zone: "UTC" })).toBe(localTime(UNTIL, { zone: "UTC", locale: undefined }));
  });
});
