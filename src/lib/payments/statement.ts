/**
 * A host's yearly statement (plans/46-agreements-live.md, part 5): what customers paid for her
 * calls, memberships, contributions and tips in one calendar year, what was given back, Connect's
 * fees, her share, and what was sent to her. Made from the books the app already keeps
 * (`ledger_entries`), with no table of its own.
 *
 * It is a summary for her own records, NOT a tax form. Every line is counted in the month it was
 * written into the books, in UTC. The app writes a charge down when it learns of it, which can be
 * a little after the bank moved the money; the day a bank pays a host is not known to the app.
 *
 * Not in it: money a bank took back in a dispute. The books hold no dated amount for that.
 *
 * Amounts of two moneys are never added (plans/182-a-hosts-own-currency.md, rule 4; part 12). Each line of the books
 * says its money, and a host with lines in two (she moved, and her price changed its money) has a statement for each:
 * two tables on the page, two blocks in the file. A host with US dollars alone has the one she always had.
 *
 * The sums are in the first half of this file, without the database, so they can be tested alone.
 *
 * Its sentences are in ./statement-words.ts (the area "statement": plans/171, part 3, piece 3j), which only the
 * website reads. The functions that pick and fill one are here, and each is handed the words in the reader's
 * language.
 */
import { and, eq, gte, inArray, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { countryNamesIn, hostCountryName, inSentence } from "@/lib/profiles/countries";
import { APP_NAME } from "@/lib/home/app-name";
import { monthSaid, sentenceLanguage } from "@/lib/home/day-names";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { sumByMoney } from "@/lib/home/money";
import { say } from "@/lib/home/say";
import { STATEMENT_WORDS, type StatementWords } from "./statement-words";

export type Source = "call" | "membership" | "contribution" | "tip";
export const SOURCES: readonly Source[] = ["call", "membership", "contribution", "tip"];

/** One line of the books that belongs to this host. `currency`: the money its amount is counted in, by Stripe's three small letters. */
export type StatementLine = { kind: string; amountCents: number; at: Date; source: Source; currency: string };

export type Sums = {
  /** Charged to customers. A member's month is counted when it was paid, a tip as the customer paid it, its payment fee included. */
  paidCents: number;
  /** Refunds, in the month they were written into the books. */
  givenBackCents: number;
  /**
   * What Connect carried itself after the host had collected: a contribution's or a tip's refund that Connect gave from
   * its own money (her share is not touched for those), and what Connect waived of a share she owed back (after a
   * refund of a call, or after a lost bank dispute), in the month it was waived. With its sign: a waiver that is taken
   * off the books again (the bank decided for her after all, say) shows as a minus.
   */
  paidByConnectCents: number;
  /** Connect's fees, with their signs: a fee returned with a refund is taken off again. */
  feesCents: number;
  /** The payment fee of tips: part of what the customer paid, whether it came out of the tip (plans/117) or was added on top (before). */
  tipFeesCents: number;
  /** The host's share, as it was earned: for a member's month as the calls happen or unused time runs out. */
  shareCents: number;
  /** Transfers to the host that went through: what was sent, with nothing taken off for what went back later. */
  sentCents: number;
  /**
   * What went back from her after it had been sent: taken back out of a transfer (after a lost bank dispute, or after a
   * refund Connect gave once she had collected), or paid back by her outside the app. In the month the line was
   * written into the books, which can be later than the day the money moved.
   */
  takenBackCents: number;
  /** The collection charges really taken from those transfers. Already off "sent". */
  collectionChargesCents: number;
};

export type Statement = { year: number; months: Sums[]; total: Sums; /** "Paid by customers", by what it was paid for. */ paidBy: Record<Source, number> };

/** The statement of one money (plans/182, part 12): every amount in it is counted in `currency`, Stripe's three small letters. */
export type MoneyStatement = { currency: string; statement: Statement };

const none = (): Sums => ({ paidCents: 0, givenBackCents: 0, paidByConnectCents: 0, feesCents: 0, tipFeesCents: 0, shareCents: 0, sentCents: 0, takenBackCents: 0, collectionChargesCents: 0 });

/** The first moment of a year, in UTC. */
export const yearStart = (year: number): Date => new Date(Date.UTC(year, 0, 1));

/** The year asked for, if it is one this host can have a statement for; otherwise null. */
export function readYear(asked: unknown, first: number, last: number): number | null {
  if (typeof asked !== "string" || !/^\d{4}$/.test(asked)) return null;
  const year = Number(asked);
  return year >= first && year <= last ? year : null;
}

/** Adds one line to the sums it belongs to. A hold that was let go moves no money and adds nothing. */
function add(sums: Sums, line: StatementLine): void {
  if (line.kind === "customer_charge") sums.paidCents += line.amountCents;
  else if (line.kind === "customer_refund") sums.givenBackCents -= line.amountCents;
  else if (line.kind === "platform_fee") {
    if (line.source === "tip") sums.tipFeesCents += line.amountCents;
    else sums.feesCents += line.amountCents;
  } else if (line.kind === "host_share") sums.shareCents += line.amountCents;
  else if (line.kind === "host_transfer") sums.sentCents -= line.amountCents;
  // What went back from her (plans/46-part-3-money-owed.md, decision 8): taken back out of a transfer, or paid back
  // by her outside the app. In a column of its own, in the month it was written into the books: "Sent to me" stays what was sent,
  // so a share sent in December and taken back in January no longer makes January's "Sent to me" a minus.
  else if (line.kind === "host_takeback" || line.kind === "host_repaid") sums.takenBackCents += line.amountCents;
  else if (line.kind === "payout_fee") sums.collectionChargesCents += line.amountCents;
  // What Connect carried of a refund given after the host had collected, with its sign.
  else if (line.kind === "connect_cost") sums.paidByConnectCents += line.amountCents;
}

/**
 * The statement of one year from the host's lines. A line of another year is left out. The lines handed over are
 * of ONE money: this adds them as they come (`statementsByMoney` sorts a host's lines by their money first).
 */
export function buildStatement(lines: readonly StatementLine[], year: number): Statement {
  const months = Array.from({ length: 12 }, none);
  const total = none();
  const paidBy: Record<Source, number> = { call: 0, membership: 0, contribution: 0, tip: 0 };
  for (const line of lines) {
    if (line.at.getUTCFullYear() !== year) continue;
    add(months[line.at.getUTCMonth()], line);
    add(total, line);
    if (line.kind === "customer_charge") paidBy[line.source] += line.amountCents;
  }
  return { year, months, total, paidBy };
}

/**
 * A year's statements from the host's lines, one for each money that has an amount in that year (plans/182, rule 4;
 * part 12). Nearly every host has one. With two, the money of her price today (`first`) stands first, as in every
 * total of hers. A year with nothing in it is one empty statement, in the money of her price today.
 */
export function statementsByMoney(lines: readonly StatementLine[], year: number, first?: string | null): MoneyStatement[] {
  const inYear = lines.filter((line) => line.at.getUTCFullYear() === year);
  // The moneys, in the one order every total has them (src/lib/home/money.ts): the lines of each are counted here, not added.
  const moneys = sumByMoney(inYear.map((line) => ({ cents: 1, currency: line.currency })), first).map((one) => one.currency);
  const made = moneys.map((currency) => ({ currency, statement: buildStatement(inYear.filter((line) => line.currency.toLowerCase() === currency), year) }));
  // (A money whose lines move nothing, a hold that was let go, has no table of noughts.)
  const withAmounts = made.filter(({ statement }) => statement.months.some((sums) => COLUMNS.some(({ key }) => sums[key] !== 0)));
  return withAmounts.length > 0 ? withAmounts : [{ currency: (first ?? "usd").toLowerCase(), statement: buildStatement([], year) }];
}

/** A move to another country within the year (plans/83-a-host-changes-her-country.md, part 2): the countries' codes and the moment of the switch. */
export type Move = { fromCountry: string; toCountry: string; at: Date };

/**
 * A day of a year without the year, as the statement has always written it in English: "14 March". Another
 * language writes the day and the month its own way and in the form its grammar asks for inside a date ("14.
 * März", "14 marca"), from the server's own knowledge of dates. (The date helper's own forms,
 * src/lib/home/day-names.ts, are the American ones, "Mar 14": this form is the statement's alone.) Nothing for
 * what is no day.
 */
export function dayOfYearSaid(month: number, day: number, language: Language): string {
  const english = monthSaid(month, "long", ENGLISH);
  if (english === "" || !Number.isInteger(day) || day < 1 || day > 31) return "";
  if (language === ENGLISH) return `${day} ${english}`;
  try {
    // (2028 is a leap year, so every day of every month is a real day.)
    return new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.UTC(2028, month - 1, day, 12));
  } catch {
    // A server that does not know the language: English, as everywhere.
    return `${day} ${english}`;
  }
}

/**
 * The statement's line for a year in which the host moved: "Based in the United Kingdom until 14 March, in
 * Germany from then." The days are by the clock in UTC, like every amount on the statement. Null for a year
 * without a move: the statement names no country then, as before.
 *
 * `words`: the area "statement" in the reader's language. A country and a day stand INSIDE a sentence, so they
 * follow that sentence: English while it still waits for its translation.
 */
export function basedInLine(words: StatementWords, moves: readonly Move[], language: Language): string | null {
  if (moves.length === 0) return null;
  const sorted = [...moves].sort((a, b) => a.at.getTime() - b.at.getTime());
  const country = (code: string, written: Language) => (written === ENGLISH ? inSentence(hostCountryName(code)) : countryNamesIn([{ code, name: hostCountryName(code) }], written)[0].name);
  const day = (at: Date, written: Language) => dayOfYearSaid(at.getUTCMonth() + 1, at.getUTCDate(), written);
  const last = sorted[sorted.length - 1];
  if (sorted.length === 1) {
    const written = sentenceLanguage(words.basedOne, STATEMENT_WORDS.basedOne, language);
    return say(words.basedOne, { from: country(last.fromCountry, written), day: day(last.at, written), to: country(last.toCountry, written) }, language);
  }
  // Two moves or more, said as a list is: from the last stay back to the first. Its pieces make ONE sentence, so they
  // are written in one language: hers only when every piece it needs is translated, else English for all of them.
  const needed = (sorted.length > 2 ? (["basedStart", "basedMiddle", "basedEnd"] as const) : (["basedStart", "basedEnd"] as const)).map((key) => sentenceLanguage(words[key], STATEMENT_WORDS[key], language));
  const written = needed.every((one) => one === language) ? language : ENGLISH;
  // (All of them waiting: her own words object is the English one already, and stays, so a marked test server shows its marks.)
  const said = written === language || needed.every((one) => one === ENGLISH) ? words : STATEMENT_WORDS;
  let rest = say(said.basedEnd, { country: country(last.fromCountry, written), day: day(last.at, written), last: country(last.toCountry, written) }, written);
  for (let at = sorted.length - 2; at >= 1; at--) rest = say(said.basedMiddle, { country: country(sorted[at].fromCountry, written), day: day(sorted[at].at, written), rest }, written);
  return say(said.basedStart, { country: country(sorted[0].fromCountry, written), day: day(sorted[0].at, written), rest }, written);
}

/**
 * One line under "What customers paid for": "Membership months: $22.00". The name of what was paid for stands INSIDE
 * the line, so both are written in one language: hers only when both are translated, else English for both.
 */
export function paidRowSaid(words: StatementWords, source: Source, amount: string, language: Language): string {
  const both = [sentenceLanguage(words.paidRow, STATEMENT_WORDS.paidRow, language), sentenceLanguage(words.paidFor[source], STATEMENT_WORDS.paidFor[source], language)];
  const written = both.every((one) => one === language) ? language : ENGLISH;
  const said = written === language || both.every((one) => one === ENGLISH) ? words : STATEMENT_WORDS;
  return say(said.paidRow, { what: said.paidFor[source], amount }, written);
}

/** The columns, in the order the page and the file show them. Each one's title is `columns` of the area "statement", by its key. */
export const COLUMNS: readonly { key: keyof Sums }[] = [
  { key: "paidCents" },
  { key: "givenBackCents" },
  { key: "paidByConnectCents" },
  { key: "feesCents" },
  { key: "tipFeesCents" },
  { key: "shareCents" },
  { key: "sentCents" },
  { key: "takenBackCents" },
  { key: "collectionChargesCents" },
];

/** A column's title: "Paid by customers", "Carried by Creator Blvd". */
export const columnTitle = (words: StatementWords, key: keyof Sums, language: string): string => say(words.columns[key] as string, { app: APP_NAME }, language);

/**
 * What one line of "What the columns mean" says, as the parts of a sentence are filled: the app's name, and the
 * months and days the examples name, each by the date helper and in the language of the sentence it stands in.
 * `said`: the sentence in the reader's language; `english`: the same entry of the English object.
 * `earnings`: the heading of the earnings part of her Hosting page, as that page shows it to her (the area
 * "hosting"): the line that names it reads it from there, so the heading stands once (plans/171, piece 3i).
 */
export function meaningValues(said: string, english: string, language: Language, earnings: string = HOSTING_FRAME_WORDS.app.earnings): Record<string, string> {
  const written = sentenceLanguage(said, english, language);
  return { app: APP_NAME, december: monthSaid(12, "long", written), january: monthSaid(1, "long", written), lastDay: dayOfYearSaid(12, 31, written), secondDay: dayOfYearSaid(1, 2, written), earnings };
}

/** Cents as "12.34", or "-0.50": a plain number a spreadsheet reads. */
export function plainDollars(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const whole = Math.abs(cents);
  return `${sign}${Math.floor(whole / 100)}.${String(whole % 100).padStart(2, "0")}`;
}

/**
 * The lines under "What customers paid for", for the page and the file. "Contributions to my project" is left
 * out while it is $0.00 (plans/69, part 1: projects are switched off, and a host who never had one is not told
 * of them). With money on it the line stays, whatever the switch says; the sums never change.
 */
export const sourcesShown = (statement: Statement): Source[] => SOURCES.filter((source) => source !== "contribution" || statement.paidBy.contribution !== 0);

/** A cell of words that the file has always written between quotation marks. A quotation mark inside it is doubled, as a spreadsheet expects: English has none, a translation may. */
const quoted = (text: string): string => `"${text.replaceAll('"', '""')}"`;
/** A cell of words that the file has always written bare ("Month", "March", "Year 2026"): between quotation marks only where a language's own word would break the line apart (a comma, a quotation mark, a line break). */
const bare = (text: string): string => (/[",\r\n]/.test(text) ? quoted(text) : text);

/** The file's first line: what it is, and of which year. */
// (`named`: the file holds another money than US dollars, so the line names none: each part has its money over it.)
const fileNote = (year: number, words: StatementWords, language: Language, named: boolean = false): string => quoted(say(named ? words.fileNoteMoney : words.fileNote, { app: APP_NAME, year }, language));

/** One statement's lines in the file: the titles, a line for each month, one for the year, an empty line, and what was paid for. */
function fileBlock(statement: Statement, words: StatementWords, language: Language): string[] {
  const row = (label: string, sums: Sums) => [bare(label), ...COLUMNS.map((column) => plainDollars(sums[column.key]))].join(",");
  return [
    [bare(words.month), ...COLUMNS.map((column) => quoted(columnTitle(words, column.key, language)))].join(","),
    ...statement.months.map((sums, index) => row(monthSaid(index + 1, "long", language), sums)),
    row(say(words.yearRow, { year: statement.year }, language), statement.total),
    "",
    quoted(say(words.filePaidFor, { year: statement.year }, language)),
    ...sourcesShown(statement).map((source) => `${quoted(words.paidFor[source])},${plainDollars(statement.paidBy[source])}`),
  ];
}

/**
 * The statement as a file for a spreadsheet: a line for each month, one for the year, and what was paid for. Only
 * words of our own and numbers are in it.
 *
 * The words follow the reader's language (`words`: the area "statement"; the months by the date helper, each
 * drawn alone as a row's name). What a program reads never does: the order of the lines and of the columns, the
 * commas between cells, the line ends, and every amount, which is a plain number with a point ("1234.56").
 *
 * This is the file of ONE statement, in US dollars, as it always was. A host's file is `statementsCsv`.
 */
export function statementCsv(statement: Statement, words: StatementWords, language: Language): string {
  return [fileNote(statement.year, words, language), ...fileBlock(statement, words, language), ""].join("\r\n");
}

/**
 * A host's file (plans/182, part 12). With US dollars alone it is `statementCsv`, to the byte. Otherwise an amount
 * in it, a plain number, would not say its money: so each money has a block of its own, one after another, each
 * under one line that holds the money's three capital letters ("USD", "AUD") and nothing else. A block is what the
 * file always held after its first line.
 */
export function statementsCsv(statements: readonly MoneyStatement[], words: StatementWords, language: Language): string {
  if (statements.length === 1 && statements[0].currency === "usd") return statementCsv(statements[0].statement, words, language);
  return [fileNote(statements[0].statement.year, words, language, true), ...statements.flatMap(({ currency, statement }) => [currency.toUpperCase(), ...fileBlock(statement, words, language), ""])].join("\r\n");
}

// ---------------------------------------------------------------------------------------------
// With the database.
// ---------------------------------------------------------------------------------------------

/**
 * Every line of the books of one year that belongs to this host. A line belongs to a payment, to a member's month
 * or to a contribution's payment, and each of those leads to its host its own way; five questions, each along an
 * index, rather than one that reads the whole of the books.
 */
export async function statementLines(hostId: string, year: number): Promise<StatementLine[]> {
  const le = schema.ledgerEntries;
  const p = schema.payments;
  const inYear = and(gte(le.createdAt, yearStart(year)), lt(le.createdAt, yearStart(year + 1)));
  // (Each line with the money it is counted in: plans/182, part 12.)
  const columns = { kind: le.kind, amountCents: le.amountCents, at: le.createdAt, currency: le.currency };
  // All five see the books at one and the same moment (one read-only database step that holds its first look). A
  // payment is written into the books as several lines in one step; asked one after the other without this, a
  // statement made in that instant could show what was paid without the fee and the share that go with it.
  const [ofCalls, ofExpired, ofShares, ofMonths, ofContributions] = await db.transaction(
    async (tx) => [
    // A payment for a call: paid by card, or from a member's time.
      await tx.select({ ...columns, paymentKind: p.kind }).from(le).innerJoin(p, eq(p.id, le.paymentId)).innerJoin(schema.calls, eq(schema.calls.id, p.callId)).where(and(eq(schema.calls.hostId, hostId), inYear)),
    // A member's time that ran out unused.
      await tx
      .select(columns)
      .from(le)
      .innerJoin(p, eq(p.id, le.paymentId))
      .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, p.monthId))
      .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
      .where(and(inArray(p.kind, ["member_expired", "member_month"]), eq(schema.memberships.hostId, hostId), inYear)),
    // The host's share of a contribution or a tip.
      await tx
      .select({ ...columns, contributionKind: schema.contributions.kind })
      .from(le)
      .innerJoin(p, eq(p.id, le.paymentId))
      .innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, p.contributionPaymentId))
      .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
      .where(and(eq(schema.contributions.hostId, hostId), inYear)),
    // A member's month itself: what the member paid, and what was paid back.
      await tx
      .select(columns)
      .from(le)
      .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, le.monthId))
      .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
      .where(and(eq(schema.memberships.hostId, hostId), inYear)),
    // A contribution's or a tip's own payment: what the person paid, and what was given back.
      await tx
      .select({ ...columns, contributionKind: schema.contributions.kind })
      .from(le)
      .innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, le.contributionPaymentId))
      .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
      .where(and(eq(schema.contributions.hostId, hostId), inYear)),
  ] as const,
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  const of = (kind: string): Source => (kind === "tip" ? "tip" : "contribution");
  return [
    ...ofCalls.map((line) => ({ kind: line.kind, amountCents: line.amountCents, at: line.at, currency: line.currency, source: (line.paymentKind === "member_call" ? "membership" : "call") as Source })),
    ...ofExpired.map((line) => ({ ...line, source: "membership" as Source })),
    ...ofShares.map((line) => ({ kind: line.kind, amountCents: line.amountCents, at: line.at, currency: line.currency, source: of(line.contributionKind) })),
    ...ofMonths.map((line) => ({ ...line, source: "membership" as Source })),
    ...ofContributions.map((line) => ({ kind: line.kind, amountCents: line.amountCents, at: line.at, currency: line.currency, source: of(line.contributionKind) })),
  ];
}

/** The years this host can have a statement for: from the year her host profile was made to this one. Null when she has no host profile. */
export async function statementYears(hostId: string, now: Date): Promise<{ first: number; last: number } | null> {
  const [profile] = await db.select({ createdAt: schema.hostProfiles.createdAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  if (!profile) return null;
  return { first: profile.createdAt.getUTCFullYear(), last: now.getUTCFullYear() };
}

/** The host's moves to another country that were finished in this year (UTC). A wrong pick that she corrected before any money is not one. */
export async function movesInYear(hostId: string, year: number): Promise<Move[]> {
  const moves = schema.hostMoves;
  const rows = await db
    .select({ fromCountry: moves.fromCountry, toCountry: moves.toCountry, at: moves.endedAt })
    .from(moves)
    .where(and(eq(moves.userId, hostId), eq(moves.outcome, "switched"), gte(moves.endedAt, yearStart(year)), lt(moves.endedAt, yearStart(year + 1))))
    .orderBy(moves.endedAt);
  return rows.flatMap((row) => (row.at ? [{ ...row, at: row.at }] : []));
}

/** A host's statements of one year, one for each money (plans/182, part 12): what the page and the file show. */
export async function statementsFor(hostId: string, year: number): Promise<MoneyStatement[]> {
  const [lines, [profile]] = await Promise.all([statementLines(hostId, year), db.select({ priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId))]);
  return statementsByMoney(lines, year, profile?.priceCurrency);
}

/** One money's statement of the year, US dollars unless another is named: for a check that reads one. Never a sum across two moneys. */
export async function statementFor(hostId: string, year: number, currency: string = "usd"): Promise<Statement> {
  return buildStatement((await statementLines(hostId, year)).filter((line) => line.currency.toLowerCase() === currency.toLowerCase()), year);
}
