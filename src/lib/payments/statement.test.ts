import { describe, expect, it, vi } from "vitest";

// The sums only: reading the books is covered by scripts/statement-check.ts.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { basedInLine as basedInLineIn, buildStatement, COLUMNS, columnTitle, dayOfYearSaid, meaningValues, paidRowSaid, plainDollars, readYear, sourcesShown, statementCsv as statementCsvIn, statementsByMoney, statementsCsv, type Move, type Source, type Statement, type StatementLine } from "./statement";
import { STATEMENT_WORDS } from "./statement-words";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS, type Area } from "@/words/areas";

// In English, as every case below this line was written before the sentences moved (plans/171, part 3, piece 3j).
const statementCsv = (statement: Statement) => statementCsvIn(statement, STATEMENT_WORDS, "en");
const basedInLine = (moves: readonly Move[]) => basedInLineIn(STATEMENT_WORDS, moves, "en");

const line = (kind: string, amountCents: number, at: string, source: Source = "call", currency: string = "usd"): StatementLine => ({ kind, amountCents, at: new Date(at), source, currency });

describe("a host's yearly statement", () => {
  it("keeps what was sent as it was, and shows what went back in a column of its own, in the month it was recorded", () => {
    const s = buildStatement([line("host_transfer", -4435, "2026-03-20T09:00:00Z"), line("payout_fee", 25, "2026-03-20T09:00:00Z"), line("host_takeback", 4435, "2026-05-02T09:00:00Z")], 2026);
    expect(s.months[2].sentCents).toBe(4435);
    // May's "Sent to me" is not a minus: the money that went back is beside it.
    expect(s.months[4].sentCents).toBe(0);
    expect(s.months[4].takenBackCents).toBe(4435);
    expect(s.total.sentCents).toBe(4435);
    expect(s.total.takenBackCents).toBe(4435);
    expect(s.total.collectionChargesCents).toBe(25);
  });

  it("follows a call refunded after she collected: her share falls, and what she owed is taken back, paid back, or carried by Connect", () => {
    // 100 charged, 80 hers, 20 the fee; sent in December. A full refund in January.
    const refund = [line("customer_refund", -10000, "2027-01-05T00:00:00Z"), line("platform_fee", -2000, "2027-01-05T00:00:00Z"), line("host_share", -8000, "2027-01-05T00:00:00Z")];
    const taken = buildStatement([...refund, line("host_takeback", 8000, "2027-01-20T00:00:00Z")], 2027).total;
    expect(taken).toMatchObject({ givenBackCents: 10000, shareCents: -8000, sentCents: 0, takenBackCents: 8000, paidByConnectCents: 0 });
    const waived = buildStatement([...refund, line("connect_cost", 8000, "2027-01-20T00:00:00Z")], 2027).total;
    expect(waived).toMatchObject({ takenBackCents: 0, paidByConnectCents: 8000 });
    // She paid 50 back outside the app and the rest was let go.
    const settled = buildStatement([...refund, line("host_repaid", 5000, "2027-02-01T00:00:00Z"), line("connect_cost", 3000, "2027-02-01T00:00:00Z")], 2027).total;
    expect(settled).toMatchObject({ takenBackCents: 5000, paidByConnectCents: 3000 });
    // A waiver that is taken off the books again (the refund failed after all, say) shows with its sign.
    expect(buildStatement([line("connect_cost", 8000, "2027-01-20T00:00:00Z"), line("connect_cost", -8000, "2027-03-01T00:00:00Z")], 2027).total.paidByConnectCents).toBe(0);
  });

  it("adds up a call that was paid, its fee, her share, and the transfer with its collection charge", () => {
    const s = buildStatement(
      [
        line("customer_charge", 5000, "2026-03-10T12:00:00Z"),
        line("platform_fee", 540, "2026-03-10T12:00:00Z"),
        line("host_share", 4460, "2026-03-10T12:00:00Z"),
        line("host_transfer", -4435, "2026-03-20T09:00:00Z"),
        line("payout_fee", 25, "2026-03-20T09:00:00Z"),
      ],
      2026,
    );
    expect(s.months[2]).toEqual({ paidCents: 5000, givenBackCents: 0, paidByConnectCents: 0, feesCents: 540, tipFeesCents: 0, shareCents: 4460, sentCents: 4435, takenBackCents: 0, collectionChargesCents: 25 });
    expect(s.total).toEqual(s.months[2]);
    expect(s.paidBy).toEqual({ call: 5000, membership: 0, contribution: 0, tip: 0 });
  });

  it("puts a refund in the month and the year it went through, and takes the returned fee off again", () => {
    const lines = [
      line("customer_charge", 5000, "2026-12-20T12:00:00Z"),
      line("platform_fee", 540, "2026-12-20T12:00:00Z"),
      line("host_share", 4460, "2026-12-20T12:00:00Z"),
      // Half of it is given back in January.
      line("customer_refund", -2500, "2027-01-05T12:00:00Z"),
      line("platform_fee", -270, "2027-01-05T12:00:00Z"),
      line("host_share", -2230, "2027-01-05T12:00:00Z"),
    ];
    expect(buildStatement(lines, 2026).total).toMatchObject({ paidCents: 5000, givenBackCents: 0, feesCents: 540, shareCents: 4460 });
    expect(buildStatement(lines, 2027).months[0]).toMatchObject({ paidCents: 0, givenBackCents: 2500, feesCents: -270, shareCents: -2230 });
  });

  it("counts a line at midnight of New Year in the new year, in UTC", () => {
    const lines = [line("customer_charge", 100, "2026-12-31T23:59:59.999Z"), line("customer_charge", 200, "2027-01-01T00:00:00.000Z")];
    expect(buildStatement(lines, 2026).total.paidCents).toBe(100);
    expect(buildStatement(lines, 2027).months[0].paidCents).toBe(200);
  });

  it("shows a tip's payment fee apart from Connect's fees: it comes out of the tip, and the host gets the rest (plans/117)", () => {
    const s = buildStatement([line("customer_charge", 1000, "2026-05-01T10:00:00Z", "tip"), line("platform_fee", 59, "2026-05-01T10:00:00Z", "tip"), line("host_share", 941, "2026-05-01T10:00:00Z", "tip")], 2026);
    expect(s.total).toMatchObject({ paidCents: 1000, feesCents: 0, tipFeesCents: 59, shareCents: 941 });
    expect(s.paidBy.tip).toBe(1000);
  });

  it("counts a member's month when it was paid, and her share of it as the time is used or runs out", () => {
    const s = buildStatement(
      [
        line("customer_charge", 12000, "2026-06-01T08:00:00Z", "membership"),
        line("platform_fee", 400, "2026-06-12T08:00:00Z", "membership"),
        line("host_share", 3600, "2026-06-12T08:00:00Z", "membership"),
        // Unused time runs out at the start of the next month.
        line("platform_fee", 800, "2026-07-01T08:00:00Z", "membership"),
        line("host_share", 7200, "2026-07-01T08:00:00Z", "membership"),
      ],
      2026,
    );
    expect(s.months[5]).toMatchObject({ paidCents: 12000, feesCents: 400, shareCents: 3600 });
    expect(s.months[6]).toMatchObject({ paidCents: 0, feesCents: 800, shareCents: 7200 });
    expect(s.paidBy.membership).toBe(12000);
  });

  it("leaves out a hold that was let go, and shows beside a refund what Connect paid of it itself", () => {
    expect(buildStatement([line("hold_released", 5000, "2026-02-01T00:00:00Z")], 2026).total).toEqual(buildStatement([], 2026).total);
    // A contribution refunded after the host had collected: her share stays, and Connect bears the refund.
    const s = buildStatement([line("customer_refund", -2500, "2026-02-01T00:00:00Z", "contribution"), line("connect_cost", 2500, "2026-02-01T00:00:00Z", "contribution")], 2026);
    expect(s.total).toMatchObject({ givenBackCents: 2500, paidByConnectCents: 2500, shareCents: 0, feesCents: 0 });
  });

  it("has twelve months that add up to the year, for every column", () => {
    const lines = Array.from({ length: 40 }, (_, i) => line(["customer_charge", "customer_refund", "platform_fee", "host_share", "host_transfer", "payout_fee"][i % 6], (i % 2 ? -1 : 1) * (100 + i * 7), new Date(Date.UTC(2026, i % 12, 1 + (i % 27))).toISOString(), (["call", "membership", "contribution", "tip"] as const)[i % 4]));
    const s = buildStatement(lines, 2026);
    expect(s.months).toHaveLength(12);
    for (const { key } of COLUMNS) expect(s.months.reduce((sum, month) => sum + month[key], 0)).toBe(s.total[key]);
  });
});

describe("the file and the year", () => {
  it("writes cents as plain dollars", () => {
    expect(plainDollars(123456)).toBe("1234.56");
    expect(plainDollars(5)).toBe("0.05");
    expect(plainDollars(-270)).toBe("-2.70");
    expect(plainDollars(0)).toBe("0.00");
  });

  it("is a file a spreadsheet reads: a line of titles, twelve months and the year", () => {
    const csv = statementCsv(buildStatement([line("customer_charge", 5000, "2026-03-10T12:00:00Z"), line("customer_refund", -500, "2026-04-01T12:00:00Z")], 2026)).split("\r\n");
    expect(csv[0]).toContain("Not a tax form");
    expect(csv[1]).toBe(`Month,"Paid by customers","Given back (refunds)","Carried by ${APP_NAME}","${APP_NAME}'s fees","Payment fees on tips","My share","Sent to me","Taken back or paid back","Collection charges"`);
    expect(csv[4]).toBe("March,50.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00");
    expect(csv[5]).toBe("April,0.00,5.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00");
    expect(csv[14]).toBe("Year 2026,50.00,5.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00");
    // Then what was paid for, so that someone who keeps only the file has those figures too.
    // Contributions are not named while there is no money on them (plans/69, part 1).
    expect(csv.slice(16, 20)).toEqual(['"Paid by customers in 2026, by what it was paid for"', '"Calls paid by card",50.00', '"Membership months",0.00', '"Tips, as the customers paid them (the payment fee is part of it)",0.00']);
    expect(csv).toHaveLength(21);
  });

  it("names contributions only when customers paid some, and never changes a sum for it", () => {
    const without = buildStatement([line("customer_charge", 5000, "2026-03-10T12:00:00Z")], 2026);
    const withSome = buildStatement([line("customer_charge", 5000, "2026-03-10T12:00:00Z"), line("customer_charge", 2500, "2026-08-04T10:00:00Z", "contribution")], 2026);
    expect(sourcesShown(without)).toEqual(["call", "membership", "tip"]);
    expect(statementCsv(without)).not.toContain("Contributions");
    expect(sourcesShown(withSome)).toEqual(["call", "membership", "contribution", "tip"]);
    expect(statementCsv(withSome)).toContain('"Contributions to my project",25.00');
    expect(withSome.total.paidCents).toBe(7500);
  });

  it("says where a host was based in a year in which she moved, and nothing in any other year", () => {
    expect(basedInLine([])).toBeNull();
    expect(basedInLine([{ fromCountry: "GB", toCountry: "DE", at: new Date("2026-03-14T10:00:00Z") }])).toBe("Based in the United Kingdom until 14 March, in Germany from then.");
    // (Two moves in one year, given in any order; the day is by the clock in UTC, like every amount.)
    expect(
      basedInLine([
        { fromCountry: "DE", toCountry: "FR", at: new Date("2026-09-01T23:30:00-05:00") },
        { fromCountry: "GB", toCountry: "DE", at: new Date("2026-03-14T10:00:00Z") },
      ]),
    ).toBe("Based in the United Kingdom until 14 March, in Germany until 2 September, in France from then.");
  });

  it("takes only a year the host can have a statement for", () => {
    expect(readYear("2026", 2026, 2027)).toBe(2026);
    expect(readYear("2025", 2026, 2027)).toBeNull();
    expect(readYear("2028", 2026, 2027)).toBeNull();
    expect(readYear("20261", 2026, 2027)).toBeNull();
    expect(readYear(["2026", "2027"], 2026, 2027)).toBeNull();
    expect(readYear(undefined, 2026, 2027)).toBeNull();
  });
});

// plans/182, rule 4; part 12: amounts of two moneys are never added. Tom's price was in Australian dollars until he
// moved in June, and is in US dollars since.
describe("a host with two moneys has a statement for each (plans/182, part 12)", () => {
  const toms = [
    line("customer_charge", 12000, "2026-03-10T12:00:00Z", "call", "aud"),
    line("platform_fee", 1200, "2026-03-10T12:00:00Z", "call", "aud"),
    line("host_share", 10800, "2026-03-10T12:00:00Z", "call", "aud"),
    line("customer_charge", 30000, "2026-08-04T10:00:00Z"),
    line("platform_fee", 3000, "2026-08-04T10:00:00Z"),
    line("host_share", 27000, "2026-08-04T10:00:00Z"),
    line("customer_charge", 1000, "2026-09-01T10:00:00Z", "tip", "aud"),
    // (Another year's line, in a third money, is no part of this year.)
    line("customer_charge", 999, "2027-01-01T00:00:00Z", "call", "nzd"),
  ];
  const usdOnly = [line("customer_charge", 5000, "2026-03-10T12:00:00Z"), line("customer_refund", -500, "2026-04-01T12:00:00Z")];

  it("US dollars alone: one statement, the very one there always was", () => {
    expect(statementsByMoney(usdOnly, 2026)).toEqual([{ currency: "usd", statement: buildStatement(usdOnly, 2026) }]);
    expect(statementsByMoney(usdOnly, 2026, "usd")).toEqual([{ currency: "usd", statement: buildStatement(usdOnly, 2026) }]);
    // A year with nothing in it: one empty statement, in the money of her price today (US dollars when none is named).
    expect(statementsByMoney(usdOnly, 2027)).toEqual([{ currency: "usd", statement: buildStatement([], 2027) }]);
    expect(statementsByMoney([], 2026, "aud")).toEqual([{ currency: "aud", statement: buildStatement([], 2026) }]);
  });

  it("each money is added by itself, the money of her price today first, and no cent of one is in the other", () => {
    const [first, second, ...more] = statementsByMoney(toms, 2026, "usd");
    expect(more).toEqual([]);
    expect([first.currency, second.currency]).toEqual(["usd", "aud"]);
    expect(first.statement.total).toMatchObject({ paidCents: 30000, feesCents: 3000, shareCents: 27000 });
    expect(first.statement.paidBy).toEqual({ call: 30000, membership: 0, contribution: 0, tip: 0 });
    expect(second.statement.total).toMatchObject({ paidCents: 13000, feesCents: 1200, shareCents: 10800 });
    expect(second.statement.paidBy).toEqual({ call: 12000, membership: 0, contribution: 0, tip: 1000 });
    expect([second.statement.months[2].paidCents, second.statement.months[7].paidCents, first.statement.months[7].paidCents, first.statement.months[2].paidCents]).toEqual([12000, 0, 30000, 0]);
    // Before he moved, the same lines read with Australian dollars first.
    expect(statementsByMoney(toms, 2026, "aud").map((one) => one.currency)).toEqual(["aud", "usd"]);
    // The next year holds the third money alone.
    expect(statementsByMoney(toms, 2027, "usd").map((one) => one.currency)).toEqual(["nzd"]);
    // A money in which nothing moved (a hold that was let go) has no table of noughts.
    expect(statementsByMoney([...usdOnly, line("hold_released", 5000, "2026-02-01T00:00:00Z", "call", "aud")], 2026).map((one) => one.currency)).toEqual(["usd"]);
  });

  it("the file: US dollars alone is the old file to the byte; otherwise each money is a block under its three capital letters", () => {
    expect(statementsCsv(statementsByMoney(usdOnly, 2026), STATEMENT_WORDS, "en")).toBe(statementCsv(buildStatement(usdOnly, 2026)));
    expect(statementsCsv(statementsByMoney([], 2026), STATEMENT_WORDS, "en")).toBe(statementCsv(buildStatement([], 2026)));

    const both = statementsByMoney(toms, 2026, "usd");
    const file = statementsCsv(both, STATEMENT_WORDS, "en");
    const lines = file.split("\r\n");
    // What the old file held after its first line, once for each money.
    const blockOf = (statement: Statement) => statementCsv(statement).split("\r\n").slice(1);
    // Its first line no longer says "US dollars": the money stands over each part.
    const first = statementCsv(both[0].statement).split("\r\n")[0];
    expect(first).toContain("Not a tax form. US dollars.");
    expect(lines[0]).toBe(first.replace("US dollars.", "Each part's amounts are in the currency named on the line above it."));
    expect(lines.slice(1)).toEqual(["USD", ...blockOf(both[0].statement), "AUD", ...blockOf(both[1].statement)]);
    expect(lines[1]).toBe("USD");
    expect(lines[10]).toBe("August,300.00,0.00,0.00,30.00,0.00,270.00,0.00,0.00,0.00");
    expect(lines[15]).toBe("Year 2026,300.00,0.00,0.00,30.00,0.00,270.00,0.00,0.00,0.00");
    expect(lines.slice(21, 24)).toEqual(["", "AUD", lines[2]]);
    expect(lines[26]).toBe("March,120.00,0.00,0.00,12.00,0.00,108.00,0.00,0.00,0.00");
    expect(lines[36]).toBe("Year 2026,130.00,0.00,0.00,12.00,0.00,108.00,0.00,0.00,0.00");
    expect(lines.slice(38)).toEqual(['"Paid by customers in 2026, by what it was paid for"', '"Calls paid by card",120.00', '"Membership months",0.00', '"Tips, as the customers paid them (the payment fee is part of it)",10.00', ""]);
    // No line adds the two: 430.00 stands nowhere.
    expect(file).not.toContain("430.00");

    // A host with Australian dollars alone: one block, and its line says the money, since a plain number cannot.
    const aud = statementsCsv(statementsByMoney(toms.filter((one) => one.currency === "aud"), 2026, "aud"), STATEMENT_WORDS, "en").split("\r\n");
    expect(aud.slice(0, 2)).toEqual([lines[0], "AUD"]);
    expect(aud[0]).not.toContain("US dollars");
    expect(STATEMENT_WORDS.noticeMoney).toBe(STATEMENT_WORDS.notice.replace("All amounts are in US dollars.", "Each amount is in the currency shown with it."));
    expect(aud.slice(2)).toEqual(lines.slice(23));
  });
});

describe('the statement in a reader\'s language (the area "statement", plans/171, part 3, piece 3j)', () => {
  /** A sentence with stressed words, as the page draws it, with "[" and "]" around what is stressed. */
  const drawn = (sentence: string, values: Record<string, string>, language: string) => sentenceParts(sentence, values, {}, language).map((part) => (typeof part === "string" ? part : "bold" in part ? `[${part.bold}]` : "")).join("");
  const meaning = (key: keyof typeof STATEMENT_WORDS.means) => drawn(STATEMENT_WORDS.means[key], meaningValues(STATEMENT_WORDS.means[key], STATEMENT_WORDS.means[key], "en"), "en");
  const y26 = buildStatement([line("customer_charge", 5000, "2026-03-10T12:00:00Z"), line("customer_refund", -500, "2026-04-01T12:00:00Z"), line("customer_charge", 2500, "2026-08-04T10:00:00Z", "contribution")], 2026);

  it("is an area of its own, of sentences only, each one sound", () => {
    expect(AREAS.statement).toBe(STATEMENT_WORDS);
    const sentences = sentencesOf(STATEMENT_WORDS);
    expect(sentences).toHaveLength(43);
    expect(sentences.flatMap((one) => faultsOfEnglish(one.english).map((fault) => `${one.name}: ${fault}`))).toEqual([]);
    // Nothing in the object but text: no function that still builds its sentence in the code.
    const leaves = (value: unknown): unknown[] => (value !== null && typeof value === "object" ? Object.values(value).flatMap(leaves) : [value]);
    expect(leaves(STATEMENT_WORDS).filter((leaf) => typeof leaf !== "string")).toEqual([]);
    // A month's name is never typed into a sentence: the date helper writes it.
    for (const one of sentences) expect(one.english, one.name).not.toMatch(/January|February|March|April|\bMay\b|June|July|August|September|October|November|December/);
    // A title for every column and a meaning for every column, and nothing besides.
    const keys = COLUMNS.map((column) => column.key);
    expect(Object.keys(STATEMENT_WORDS.columns)).toEqual(keys);
    expect(Object.keys(STATEMENT_WORDS.means)).toEqual(keys);
  });

  it("the page's short sentences, word for word", () => {
    expect(STATEMENT_WORDS.title).toBe("Yearly statement");
    expect(STATEMENT_WORDS.back).toBe("← Hosting");
    expect(say(STATEMENT_WORDS.heading, { year: 2026 }, "en")).toBe("Your statement for 2026");
    expect(STATEMENT_WORDS.year).toBe("Year:");
    expect(say(STATEMENT_WORDS.download, { year: 2026 }, "en")).toBe("Download 2026 as a file for a spreadsheet");
    expect(STATEMENT_WORDS.keepCopy).toBe("To keep a copy of this page, print it or save it as a PDF from your browser.");
    expect(STATEMENT_WORDS.month).toBe("Month");
    expect(COLUMNS.map((column) => columnTitle(STATEMENT_WORDS, column.key, "en"))).toEqual(["Paid by customers", "Given back (refunds)", `Carried by ${APP_NAME}`, `${APP_NAME}'s fees`, "Payment fees on tips", "My share", "Sent to me", "Taken back or paid back", "Collection charges"]);
    expect(say(STATEMENT_WORDS.yearRow, { year: 2026 }, "en")).toBe("Year 2026");
    expect(STATEMENT_WORDS.paidForHeading).toBe("What customers paid for");
    expect(STATEMENT_WORDS.paidFor).toEqual({ call: "Calls paid by card", membership: "Membership months", contribution: "Contributions to my project", tip: "Tips, as the customers paid them (the payment fee is part of it)" });
    expect(sourcesShown(y26).map((source) => say(STATEMENT_WORDS.paidRow, { what: STATEMENT_WORDS.paidFor[source], amount: "$1.00" }, "en"))).toEqual([
      "Calls paid by card: $1.00",
      "Membership months: $1.00",
      "Contributions to my project: $1.00",
      "Tips, as the customers paid them (the payment fee is part of it): $1.00",
    ]);
    expect(STATEMENT_WORDS.columnsMean).toBe("What the columns mean");
  });

  it("what the statement is and is not, and what each column means, word for word as the page wrote them", () => {
    // Copied from src/app/host/statement/page.tsx as it stood before the move (commit 7fd3183e), with the app's name put in.
    const APP = APP_NAME;
    expect(drawn(STATEMENT_WORDS.notice, { app: APP }, "en")).toBe(
      `[This is a summary for your own records. It is not a tax form.] You are responsible for reporting your own earnings. All amounts are in US dollars. Each amount is counted in the month it was written into ${APP}'s books, by the clock in UTC; that can be a little after your customer's bank moved the money, and it is not the day your own bank paid you.`,
    );
    expect(COLUMNS.map((column) => meaning(column.key))).toEqual([
      "[Paid by customers:] what was charged to your customers. A member's month is counted when the member paid it. A tip is counted as the customer paid it; its payment fee is part of that.",
      "[Given back:] refunds, in the month the refund was written into our books. A payment of December given back in January is in two different years.",
      `[Carried by ${APP}:] what ${APP} paid itself after you had collected your share. Two things are in it: a refund of a contribution or a tip that ${APP} once gave from its own money without touching your share (such a refund now lowers your share, and you owe that part back), and what ${APP} decided not to take back from you of a share you owed back (after a refund, or after a bank dispute that was lost), in the month it decided so. If ${APP} later takes such a decision off its books again (the bank decided for you after all, say), that shows as a minus.`,
      `[${APP}'s fees:] the fee on calls, memberships and contributions: Stripe's payment processing fee and ${APP}'s fee for hosting together. A fee we returned with a refund is taken off again, so a month can show a minus.`,
      "[Payment fees on tips:] the card payment fee that is part of what your customers paid for tips.",
      `[My share:] what you earned, after refunds. For a member's month it is counted as the calls happen, or when unused time runs out, so it can fall in a later month than the payment. (If your earnings wait in your own Stripe account, a member's month is counted whole in the month the member paid it.) A refund of a call lowers it, also when ${APP} then does not take the money back from you. A refund of a contribution or a tip lowers it in the same way (one that ${APP} once paid from its own money did not; that is in "Carried by ${APP}"). These columns are a record of the year, not a balance: what is still owed to you, or by you, is on your Hosting page under "My earnings".`,
      `[Sent to me:] what ${APP} sent to your payout account when you collected, after the collection charge. Nothing is taken off here for money that went back later.`,
      `[Taken back or paid back:] what went back from you after it had been sent: a share taken back out of a transfer (after a lost bank dispute, or after a refund ${APP} gave once you had collected), or what you paid back to ${APP} yourself. (If your earnings wait in your own Stripe account, also a share that was taken out of that account after a lost bank dispute, before you had collected it.) It is counted in the month ${APP} wrote it into its books, which can be later than the day the money moved (a payment you made on 31 December and we recorded on 2 January is in January).`,
      `[Collection charges:] the charge taken for each collection, yours or one ${APP} started for you. It is already off "Sent to me".`,
    ]);
    expect(drawn(STATEMENT_WORDS.notIncluded, {}, "en")).toBe('[Not included:] the payment itself that a customer\'s bank took back in a dispute (it is not in "Given back"). If you had one, ask us for the amounts.');
  });

  it("the file in English, to the letter as it was written before the move", () => {
    // The file's writer as it stood before the move (./statement.ts at commit 7fd3183e), copied unchanged but for the names it read.
    const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const TITLES = ["Paid by customers", "Given back (refunds)", `Carried by ${APP_NAME}`, `${APP_NAME}'s fees`, "Payment fees on tips", "My share", "Sent to me", "Taken back or paid back", "Collection charges"];
    const PAID_FOR: Record<Source, string> = { call: "Calls paid by card", membership: "Membership months", contribution: "Contributions to my project", tip: "Tips, as the customers paid them (the payment fee is part of it)" };
    const before = (statement: Statement): string => {
      const row = (label: string, sums: Statement["total"]) => [label, ...COLUMNS.map((column) => plainDollars(sums[column.key]))].join(",");
      return [
        `"${APP_NAME}: summary of ${statement.year} for your own records. Not a tax form. US dollars. Counted by the day each line was written into ${APP_NAME}'s books, in UTC. A payment a customer's bank took back in a dispute is not in 'Given back'. 'Sent to me' is what was sent; what went back from you afterwards (taken back out of a transfer, or paid back by you) is in 'Taken back or paid back', in the month ${APP_NAME} recorded it."`,
        ["Month", ...TITLES.map((title) => `"${title}"`)].join(","),
        ...statement.months.map((sums, index) => row(MONTH_NAMES[index], sums)),
        row(`Year ${statement.year}`, statement.total),
        "",
        `"Paid by customers in ${statement.year}, by what it was paid for"`,
        ...sourcesShown(statement).map((source) => `"${PAID_FOR[source]}",${plainDollars(statement.paidBy[source])}`),
        "",
      ].join("\r\n");
    };
    for (const statement of [y26, buildStatement([], 2027), buildStatement([line("customer_charge", 123456, "2026-12-31T23:59:59Z", "tip"), line("platform_fee", -270, "2026-01-01T00:00:00Z")], 2026)]) expect(statementCsv(statement)).toBe(before(statement));
  });

  // Made-up translations, in another order than English, only to show what follows the reader and what never does. No translation file is read.
  const GERMAN = translated(STATEMENT_WORDS, {
    heading: [STATEMENT_WORDS.heading, "{year}: deine Aufstellung"],
    month: [STATEMENT_WORDS.month, "Monat"],
    "columns.paidCents": [STATEMENT_WORDS.columns.paidCents, 'Von Kunden "bezahlt", brutto'],
    "columns.paidByConnectCents": [STATEMENT_WORDS.columns.paidByConnectCents, "Von {app} getragen"],
    yearRow: [STATEMENT_WORDS.yearRow, "{year}, das Jahr"],
    "paidFor.call": [STATEMENT_WORDS.paidFor.call, "Gespräche mit Karte"],
    paidRow: [STATEMENT_WORDS.paidRow, "{amount} für: {what}"],
    basedOne: [STATEMENT_WORDS.basedOne, "Ab dem {day} in {to}, davor in {from}."],
    basedStart: [STATEMENT_WORDS.basedStart, "Bis {day} in {country}, {rest}"],
    basedMiddle: [STATEMENT_WORDS.basedMiddle, "bis {day} in {country}, {rest}"],
    basedEnd: [STATEMENT_WORDS.basedEnd, "bis {day} in {country}, danach in {last}."],
    "means.givenBackCents": [STATEMENT_WORDS.means.givenBackCents, "Im {january} erstattet, im {december} bezahlt: <b>Erstattet</b> zählt im Monat der Erstattung."],
    "means.takenBackCents": [STATEMENT_WORDS.means.takenBackCents, "Am {secondDay} von {app} gebucht, am {lastDay} gezahlt: das zählt im {january}. <b>Zurückgeholt.</b>"],
    filePaidFor: [STATEMENT_WORDS.filePaidFor, 'Wofür Kunden {year} "bezahlt" haben'],
  });

  it("another language puts the year, the amount, the countries and the days where they belong, and names them its own way", () => {
    expect(say(GERMAN.heading, { year: 2026 }, "de")).toBe("2026: deine Aufstellung");
    expect(columnTitle(GERMAN, "paidByConnectCents", "de")).toBe(`Von ${APP_NAME} getragen`);
    expect(say(GERMAN.paidRow, { what: GERMAN.paidFor.call, amount: "$50.00" }, "de")).toBe("$50.00 für: Gespräche mit Karte");
    const moves = [
      { fromCountry: "DE", toCountry: "FR", at: new Date("2026-09-01T23:30:00-05:00") },
      { fromCountry: "GB", toCountry: "DE", at: new Date("2026-03-14T10:00:00Z") },
      { fromCountry: "FR", toCountry: "NL", at: new Date("2026-11-30T00:00:00Z") },
    ];
    expect(basedInLineIn(GERMAN, moves.slice(1, 2), "de")).toBe("Ab dem 14. März in Deutschland, davor in Vereinigtes Königreich.");
    expect(basedInLineIn(GERMAN, moves.slice(0, 2), "de")).toBe("Bis 14. März in Vereinigtes Königreich, bis 2. September in Deutschland, danach in Frankreich.");
    expect(basedInLineIn(GERMAN, moves, "de")).toBe("Bis 14. März in Vereinigtes Königreich, bis 2. September in Deutschland, bis 30. November in Frankreich, danach in Niederlande.");
    // English says three moves as it always did, "the" before a country that takes one.
    expect(basedInLine(moves)).toBe("Based in the United Kingdom until 14 March, in Germany until 2 September, in France until 30 November, in the Netherlands from then.");
    // The months and days of the examples follow the sentence they stand in.
    expect(drawn(GERMAN.means.givenBackCents, meaningValues(GERMAN.means.givenBackCents, STATEMENT_WORDS.means.givenBackCents, "de"), "de")).toBe("Im Januar erstattet, im Dezember bezahlt: [Erstattet] zählt im Monat der Erstattung.");
    expect(drawn(GERMAN.means.takenBackCents, meaningValues(GERMAN.means.takenBackCents, STATEMENT_WORDS.means.takenBackCents, "de"), "de")).toBe(`Am 2. Januar von ${APP_NAME} gebucht, am 31. Dezember gezahlt: das zählt im Januar. [Zurückgeholt.]`);
  });

  it("a sentence that still waits for its translation stays English whole: its countries, days and months too", () => {
    const waiting = translated(STATEMENT_WORDS, {});
    expect(basedInLineIn(waiting, [{ fromCountry: "GB", toCountry: "DE", at: new Date("2026-03-14T10:00:00Z") }], "de")).toBe("Based in the United Kingdom until 14 March, in Germany from then.");
    expect(drawn(waiting.means.givenBackCents, meaningValues(waiting.means.givenBackCents, STATEMENT_WORDS.means.givenBackCents, "de"), "de")).toBe(meaning("givenBackCents"));
    expect(drawn(waiting.means.takenBackCents, meaningValues(waiting.means.takenBackCents, STATEMENT_WORDS.means.takenBackCents, "de"), "de")).toBe(meaning("takenBackCents"));
    // The same with the marks a test server puts around a waiting sentence.
    const marked = translated(STATEMENT_WORDS, {}, true);
    expect(basedInLineIn(marked, [{ fromCountry: "GB", toCountry: "DE", at: new Date("2026-03-14T10:00:00Z") }], "de")).toBe("‹Based in the United Kingdom until 14 March, in Germany from then.›");
  });

  it("a sentence made of several pieces is written in ONE language: English for all of it while one piece still waits", () => {
    const moves = [
      { fromCountry: "GB", toCountry: "DE", at: new Date("2026-02-14T10:00:00Z") },
      { fromCountry: "DE", toCountry: "NL", at: new Date("2026-05-14T10:00:00Z") },
    ];
    const english = "Based in the United Kingdom until 14 February, in Germany until 14 May, in the Netherlands from then.";
    // Only the end is translated: never "Based in the United Kingdom until 14 February, in Deutschland bis 14. Mai, …".
    const half = translated(STATEMENT_WORDS, { basedEnd: [STATEMENT_WORDS.basedEnd, "in {country} bis {day}, danach in {last}."] });
    expect(basedInLineIn(half, moves, "de")).toBe(english);
    // Three moves need the middle piece too; two moves do not.
    const noMiddle = translated(STATEMENT_WORDS, { basedStart: [STATEMENT_WORDS.basedStart, "Bis {day} in {country}, {rest}"], basedEnd: [STATEMENT_WORDS.basedEnd, "bis {day} in {country}, danach in {last}."] });
    expect(basedInLineIn(noMiddle, moves, "de")).toBe("Bis 14. Februar in Vereinigtes Königreich, bis 14. Mai in Deutschland, danach in Niederlande.");
    expect(basedInLineIn(noMiddle, [...moves, { fromCountry: "NL", toCountry: "FR", at: new Date("2026-11-30T00:00:00Z") }], "de")).toBe("Based in the United Kingdom until 14 February, in Germany until 14 May, in the Netherlands until 30 November, in France from then.");
    // All of it waiting on a marked test server: the marks stay.
    expect(basedInLineIn(translated(STATEMENT_WORDS, {}, true), moves, "de")).toContain("‹");

    // "What customers paid for": the line and the name inside it, the same way.
    expect(paidRowSaid(GERMAN, "call", "$50.00", "de")).toBe("$50.00 für: Gespräche mit Karte");
    expect(paidRowSaid(GERMAN, "membership", "$22.00", "de")).toBe("Membership months: $22.00");
    expect(paidRowSaid(translated(STATEMENT_WORDS, { "paidFor.tip": [STATEMENT_WORDS.paidFor.tip, "Dankeschöns"] }), "tip", "$5.00", "de")).toBe(`${STATEMENT_WORDS.paidFor.tip}: $5.00`);
    for (const source of ["call", "membership", "contribution", "tip"] as const) expect(paidRowSaid(STATEMENT_WORDS, source, "$1.00", "en")).toBe(`${STATEMENT_WORDS.paidFor[source]}: $1.00`);
  });

  it("a day without its year: English as the statement always wrote it, another language its own way", () => {
    expect([dayOfYearSaid(3, 14, "en"), dayOfYearSaid(12, 31, "en"), dayOfYearSaid(1, 2, "en"), dayOfYearSaid(2, 29, "en")]).toEqual(["14 March", "31 December", "2 January", "29 February"]);
    expect([dayOfYearSaid(3, 14, "de"), dayOfYearSaid(2, 29, "de")]).toEqual(["14. März", "29. Februar"]);
    // The month in the form a date takes, where a language has one: "marca", not "marzec".
    expect(dayOfYearSaid(3, 14, "pl")).toBe("14 marca");
    expect([dayOfYearSaid(0, 1, "en"), dayOfYearSaid(13, 1, "de"), dayOfYearSaid(3, 0, "en"), dayOfYearSaid(3, 1.5, "en")]).toEqual(["", "", "", ""]);
  });

  it("the file in another language: the words follow the reader, and everything a program reads stays as it is", () => {
    const english = statementCsv(y26).split("\r\n");
    const german = statementCsvIn(y26, GERMAN, "de").split("\r\n");
    expect(german).toHaveLength(english.length);
    // The headings: hers where there is a translation, with a quotation mark inside a cell doubled; the amounts' columns in the same order.
    expect(german[1]).toBe(`Monat,"Von Kunden ""bezahlt"", brutto","Given back (refunds)","Von ${APP_NAME} getragen","${APP_NAME}'s fees","Payment fees on tips","My share","Sent to me","Taken back or paid back","Collection charges"`);
    // The months by the date helper; a row's name with a comma in it is put between quotation marks, so the amounts stay in their columns.
    expect(german[4]).toBe("März,50.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00");
    expect(german[14]).toBe('"2026, das Jahr",75.00,5.00,0.00,0.00,0.00,0.00,0.00,0.00,0.00');
    expect(german[16]).toBe('"Wofür Kunden 2026 ""bezahlt"" haben"');
    expect(german[17]).toBe('"Gespräche mit Karte",50.00');
    // Every amount, cell by cell, is the same plain number as in the English file: a point, two decimals, no sign for the currency.
    const amounts = (lines: string[]) => lines.map((one) => one.match(/(?<=,)-?\d+\.\d{2}(?=,|$)/g) ?? []);
    expect(amounts(german)).toEqual(amounts(english));
    expect(amounts(german).flat()).toHaveLength(13 * 9 + sourcesShown(y26).length);
    // The empty lines stand where they stood.
    expect(german.map((one) => one === "")).toEqual(english.map((one) => one === ""));
  });
});

describe("the statement's words are the website's alone: the phone stores allow no memberships, projects or tips in the apps", () => {
  const source = (file: string) => readFileSync(file, "utf8");
  /** Every file of code under a folder. */
  const filesUnder = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? (entry.name === "node_modules" ? [] : filesUnder(path.join(folder, entry.name))) : /\.(ts|tsx)$/.test(entry.name) ? [path.join(folder, entry.name)] : []));
  /** The areas the apps carry, by name, read from the apps' own list. */
  const appAreas = (): string[] => {
    const list = source("mobile/src/lib/words.ts");
    const from = list.indexOf("export const APP_AREAS = {");
    const block = list.slice(from, list.indexOf("} as const;", from));
    return [...block.matchAll(/^ {2}(?:"([a-z0-9-]+)"|([a-z][a-z0-9]*)):/gm)].map((found) => found[1] ?? found[2]);
  };

  it("the apps' list does not hold the area, and reads no file of the statement", () => {
    const areas = appAreas();
    expect(areas.length).toBeGreaterThan(20);
    expect(areas).toContain("home");
    expect(areas).not.toContain("statement");
    expect(Object.keys(AREAS) as Area[]).toContain("statement");
    for (const file of ["mobile/src/lib/words.ts", "mobile/src/lib/bundled-words.ts"]) expect(source(file), file).not.toMatch(/payments\/statement|statement-words|STATEMENT_WORDS/);
  });

  it("no file of the door for the phone apps, of the apps themselves, or of the folder the apps' bundler reads, reads the statement's words", () => {
    const files = [...filesUnder("src/lib/app-door"), ...filesUnder("src/app/api/app"), ...filesUnder("src/lib/home"), ...filesUnder("mobile/src")];
    expect(files.length).toBeGreaterThan(300);
    for (const file of files) expect(source(file), file).not.toMatch(/from ["'][^"']*\/statement(-words)?["']|import\(["'][^"']*\/statement(-words)?["']\)|STATEMENT_WORDS|["']statement["']\)/);
    // The words file lives beside the statement's sums, out of the bundler's reach (mobile/metro.config.js reads src/lib/home, src/lib/app-door, src/lib/connection and src/words).
    expect(readdirSync("src/lib/payments")).toContain("statement-words.ts");
  });

  it("the page and the download hand every sentence over from the area, in the reader's language, and write none themselves", () => {
    const page = source("src/app/host/statement/page.tsx");
    const download = source("src/app/host/statement/csv/route.ts");
    for (const file of [page, download]) {
      expect(file).toContain('words(language, "statement")');
      expect(file).toContain("await viewerLanguage()");
    }
    // No text stands between two tags of the page any more, and no quoted English sentence in the download.
    expect(page.match(/(?<!=)>\s*[A-Za-z←][^<>{}]*</g) ?? []).toEqual([]);
    // And no month is named by hand anywhere in the three files: the date helper writes them.
    for (const file of [page, download, source("src/lib/payments/statement.ts"), source("src/lib/payments/statement-words.ts")]) expect(file).not.toMatch(/MONTH_NAMES|"January"|"December"/);
    expect(download).not.toMatch(/"[A-Z][a-z]+ [a-z ]+\."/);
    // The file's name, its kind and its line ends are no words, and stay as they were.
    expect(download).toContain('"content-type": "text/csv; charset=utf-8"');
    expect(download).toContain("filename=\"${APP_NAME_IN_ADDRESSES}-statement-${year}.csv\"");
  });
});
