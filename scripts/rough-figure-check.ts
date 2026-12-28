/**
 * A check of the rough "about" figure (plans/182-a-hosts-own-currency.md, part 13) against a real database and
 * the running website: "A$80.00 for 30 minutes (about US$52)" at the booking step, and "A$80.00 (about US$52)"
 * behind each length's price on a host's page, for a reader whose own money is another one.
 *
 * What it proves, in eight parts: (1) the daily fetch of the bank's file, against a small stand-in server this
 * script starts on this computer; (2) the writer of the figure for readers in several countries; (3) a host's
 * page on the website, signed out; (4) the booking step, signed in; (5) the phone apps' door; (6) the founder's
 * switch; (7) a list that is too old; (8) a list that cannot be used never breaks a page.
 *
 * Every figure it expects is worked out here, from the rates its own stand-in serves, with its own arithmetic.
 *
 * NO REQUEST EVER GOES TO THE REAL BANK. `RATES_STAND_IN` is set below before anything of src/lib/rates is
 * loaded, and stays set to an address of this computer until the script ends: `fileAddress` (src/lib/rates/rates.ts)
 * then gives that address or nothing at all, never the bank's.
 *
 * Its own rows in `exchange_rates` carry a money the bank's file never names ("xts", the letters kept for
 * testing), so a row left by an earlier run of this script is told apart and removed at the start. A row it did
 * not make is never touched: with one in the table, the script stops and says so. It writes for real (the website
 * reads the same database) and takes away everything it wrote at its end, also when a check fails.
 *
 * Only against a database made for checking (a name ending in "_check") on this computer.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx --conditions=react-server scripts/rough-figure-check.ts --app=http://localhost:3000
 * (`--app=`: a website that runs on this same database. `--own-host`: make the check's own Australian host
 * even when the main test host would do.)
 */
import { createHmac, randomUUID } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { config } from "dotenv";
import { requireLocalDatabase } from "./local-only";

config({ path: ".env.local", quiet: true });
// Until the stand-in listens: an address of this computer where nothing answers. Never empty, so never the bank.
process.env.RATES_STAND_IN = "http://127.0.0.1:9";

const BASE = (process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length) ?? "http://localhost:3000").replace(/\/$/, "");
const OWN_HOST = process.argv.includes("--own-host");
const RUN = Date.now().toString(36);
const MIN = 60_000;
const DAY_MS = 24 * 60 * MIN;

/** The rates the stand-in serves: units of each money for one euro. Made up; the shape is the bank's. */
const SERVED: Record<string, number> = {
  USD: 1.0812,
  JPY: 168.37,
  CZK: 24.711,
  DKK: 7.4581,
  GBP: 0.84215,
  HUF: 402.35,
  PLN: 4.3127,
  RON: 5.0762,
  SEK: 11.243,
  CHF: 0.9418,
  ISK: 148.7,
  NOK: 11.8265,
  TRY: 47.905,
  AUD: 1.6588,
  BRL: 6.0431,
  CAD: 1.4937,
  CNY: 7.7352,
  HKD: 8.4127,
  IDR: 17561.3,
  ILS: 3.8054,
  INR: 92.674,
  KRW: 1498.6,
  MXN: 20.118,
  MYR: 4.5713,
  NZD: 1.8356,
  PHP: 61.905,
  SGD: 1.4168,
  THB: 36.412,
  ZAR: 19.8745,
  // This script's own mark: a money the bank never names.
  XTS: 182.13,
};
const MARK_MONEY = "xts";
const MARK_RATE = String(SERVED.XTS);
/** A second mark, for the one moment a row of this script holds no list at all (part 8). */
const OWN_SOURCE = "rough-figure-check";
/** The list as it must be kept: small letters, with the euro itself as 1. */
const KEPT: Record<string, number> = { eur: 1, ...Object.fromEntries(Object.entries(SERVED).map(([code, rate]) => [code.toLowerCase(), rate])) };

/** The bank's daily file in its real shape (src/lib/rates/sample-file.ts shows one), for one day and one list. */
function bankFile(day: string, rates: Record<string, string | number>): string {
  const lines = Object.entries(rates)
    .map(([code, rate]) => `\t\t\t<Cube currency='${code}' rate='${rate}'/>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">\n\t<gesmes:subject>Reference rates</gesmes:subject>\n\t<gesmes:Sender>\n\t\t<gesmes:name>European Central Bank</gesmes:name>\n\t</gesmes:Sender>\n\t<Cube>\n\t\t<Cube time='${day}'>\n${lines}\n\t\t</Cube>\n\t</Cube>\n</gesmes:Envelope>`;
}

/** A day of the calendar in UTC, `back` days before today: "2026-12-27". */
const dayBack = (back: number) => new Date(Date.now() - back * DAY_MS).toISOString().slice(0, 10);

// What a figure must be, worked out here and nowhere else: the amount in euros first, then in the reader's money,
// rounded to the nearest whole unit and never below 1.
const SMALLEST_IN_ONE: Record<string, number> = { aud: 100, usd: 100 };
function wholeIn(cents: number, from: string, to: string): number {
  const exact = (cents / SMALLEST_IN_ONE[from] / KEPT[from]) * KEPT[to];
  // A figure that sits on a half would depend on the last digit of the arithmetic: the made-up rates must not give one.
  if (Math.abs(exact - Math.floor(exact) - 0.5) < 0.02) throw new Error(`The made-up rates put ${cents} ${from} in ${to} too close to a half (${exact}): choose other rates.`);
  return Math.max(1, Math.round(exact));
}
const ROUGH_MARK: Record<string, string> = { usd: "US$", aud: "A$", gbp: "£", jpy: "¥" };
/** The figure as it stands between the brackets: "US$52", "¥8,120". */
const figure = (cents: number, from: string, to: string) => `${ROUGH_MARK[to]}${wholeIn(cents, from, to).toLocaleString("en-US")}`;
const PRICE_MARK: Record<string, string> = { aud: "A$", usd: "$" };
/** A price as every page writes it: "A$140.00". */
const priceText = (cents: number, currency: string) => `${PRICE_MARK[currency]}${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

let failures = 0;
let part = "";
const counted = new Map<string, number>();
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  counted.set(part, (counted.get(part) ?? 0) + 1);
  if (!ok) failures++;
}
function title(line: string) {
  part = line;
  console.log(`\n${line}`);
}

type Reply = { status: number; text: string; to: string | null };
/** One request to the website, sent exactly as given, with nothing added. */
function get(path: string, headers: Record<string, string> = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => resolve({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8"), to: response.headers.location ?? null }));
    });
    request.on("error", reject);
    request.end();
  });
}
/** What a page shows: its text without the scripts the browser reads for itself. */
const shown = (text: string) => text.replace(/<script[\s\S]*?<\/script>/g, "");
/** Every rough figure in a text, as it stands between the brackets. */
const abouts = (text: string) => [...text.matchAll(/\(about ([^)]{1,24})\)/g)].map((found) => found[1]);
/** For a failed check: how the page answered, and the end of the error it names, if it names one. */
const brief = (reply: Reply) => ({ status: reply.status, ...(reply.to ? { to: reply.to } : {}), ...(reply.status >= 500 ? { error: reply.text.match(/\\"message\\":\\"(.{0,600}?)\\"/)?.[1]?.slice(-70) ?? reply.text.slice(0, 120) } : {}), abouts: abouts(shown(reply.text)).slice(0, 6) });
const sameSet = (found: string[], wanted: string[]) => [...new Set(found)].sort().join("|") === [...new Set(wanted)].sort().join("|");

async function main() {
  requireLocalDatabase();
  const address = new URL(process.env.DATABASE_URL ?? "");
  const database = address.pathname.replace(/^\//, "");
  // (The database driver lets "?database=" in the address win over the name in it, so an address that carries one is refused.)
  if (!database.endsWith("_check") || address.searchParams.has("database") || address.searchParams.has("db")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  const { and, asc, eq, inArray, like, or, sql } = await import("drizzle-orm");
  const [{ name: connected }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!String(connected).endsWith("_check")) throw new Error(`Connected to "${connected}", which is not a database made for checking.`);
  const up = await get("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The website is not running at ${BASE}. Start it first, on this same database.`);
  // (The website signs the cookie of a sign-in with its own secret, from .env.local: without it no page can be read as a person.)
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set: no page can be read as a signed-in person.");

  const { fetchDayRates, newestRates } = await import("../src/lib/rates/rates");
  const { roughFigureFor } = await import("../src/lib/rates/reader");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { createHostProfile } = await import("../src/lib/profiles/profiles");
  const { hostAgreementShown } = await import("../src/legal/accept");
  const { TERMS_VERSION } = await import("../src/lib/terms");
  const B = await import("../src/lib/booking/bookings");
  const { bookedTotalCents } = await import("../src/lib/payments/pricing");
  const { LENGTH_WORDS, lengthSaid } = await import("../src/lib/home/length-words");
  const { APP_HEADER, SIGN_IN_HEADER } = await import("../src/lib/app-door/rules");

  const rows = () => db.select().from(schema.exchangeRates).orderBy(asc(schema.exchangeRates.day));
  /** This script's own rows, of this run or an earlier one: the ones that carry its mark. */
  const mine = or(sql`${schema.exchangeRates.rates}->>${MARK_MONEY} = ${MARK_RATE}`, eq(schema.exchangeRates.source, OWN_SOURCE));
  /** The people of this script, of this run or an earlier one, and everything written for them. */
  async function removePeople() {
    const people = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user).where(like(schema.user.id, "rfc-%"));
    const ids = people.map((one) => one.id);
    if (ids.length === 0) return;
    await db.transaction(async (tx) => {
      await tx.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids)));
      await tx.delete(schema.session).where(inArray(schema.session.userId, ids));
      await tx.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
      await tx.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
      await tx.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
      await tx.delete(schema.hostPriceChanges).where(inArray(schema.hostPriceChanges.hostId, ids));
      await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
      await tx.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
      await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
      await tx.delete(schema.emailOutbox).where(
        inArray(
          schema.emailOutbox.to,
          people.map((one) => one.email),
        ),
      );
      await tx.delete(schema.user).where(inArray(schema.user.id, ids));
    });
  }

  // Before anything else: what an earlier run of this script may have left, and only that.
  await db.delete(schema.exchangeRates).where(mine);
  await removePeople();
  const foreign = await rows();
  if (foreign.length > 0) {
    throw new Error(`exchange_rates holds ${foreign.length} row(s) this check did not make (${foreign.map((row) => `${row.day} from ${row.source}`).join(", ")}). It never touches them, and the figures on the pages would come from them: it cannot run beside them.`);
  }
  // The founder's switches exactly as they were, to put back at the end (as scripts/app-hosts-check.ts does).
  const switchRow = async () => ((await db.execute(sql`select row_to_json(s)::text as row from site_switches s where id = 1`)) as unknown as { row: string }[])[0]?.row ?? null;
  const savedSwitches = await switchRow();
  async function restoreSwitches() {
    await db.transaction(async (tx) => {
      await tx.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      if (savedSwitches) await tx.execute(sql`insert into site_switches select * from json_populate_record(null::site_switches, ${savedSwitches}::json)`);
    });
  }

  // The stand-in for the bank: one small server on this computer. It notes every request it gets.
  let serves: "good" | "zero" | "no dollar" | "moved" | "tomorrow" | "down" = "good";
  const asked: { method: string | undefined; url: string | undefined; agent: string | undefined; cookie: string | undefined }[] = [];
  const fileOf = (): string => {
    const { XTS, ...bank } = SERVED;
    const withMark = (rates: Record<string, string | number>) => ({ ...rates, XTS });
    if (serves === "zero") return bankFile(dayBack(0), withMark({ ...bank, CAD: "0" }));
    if (serves === "no dollar") return bankFile(dayBack(0), withMark(Object.fromEntries(Object.entries(bank).filter(([code]) => code !== "USD"))));
    if (serves === "moved") return bankFile(dayBack(0), withMark({ ...bank, USD: (bank.USD * 1.4).toFixed(4) }));
    if (serves === "tomorrow") return bankFile(dayBack(-1), withMark(bank));
    return bankFile(dayBack(0), withMark(bank));
  };
  const standIn = http.createServer((request, response) => {
    asked.push({ method: request.method, url: request.url, agent: request.headers["user-agent"], cookie: request.headers.cookie });
    if (serves === "down") response.writeHead(503, { "content-type": "text/plain" }).end("down");
    else response.writeHead(200, { "content-type": "text/xml" }).end(fileOf());
  });
  await new Promise<void>((resolve) => standIn.listen(0, "127.0.0.1", resolve));
  let standInOpen = true;
  process.env.RATES_STAND_IN = `http://127.0.0.1:${(standIn.address() as AddressInfo).port}`;

  /** A sign-in written straight into the database, with the cookie the website would have set for it (as scripts/own-currency-check.ts does). */
  async function cookieOf(userId: string): Promise<string> {
    const token = `rfc-${randomUUID()}`;
    await db.insert(schema.session).values({ id: `rfc-${randomUUID()}`, token, userId, expiresAt: new Date(Date.now() + 60 * MIN) });
    return `better-auth.session_token=${encodeURIComponent(`${token}.${createHmac("sha256", secret!).update(token).digest("base64")}`)}`;
  }
  const now = new Date();
  async function person(name: string, timeZone: string): Promise<string> {
    const id = `rfc-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone });
    return id;
  }
  /** A host of this script's own with a page everybody can open and hours all week (as `apply` and `bookable` in scripts/own-currency-check.ts). */
  async function host(name: string, displayName: string, country: string, currency: string, pricePer15Cents: number, lengths: string, timeZone: string) {
    const id = await person(name, timeZone);
    const handle = `rfc${RUN}${name}`;
    await createHostProfile(id, { handle, displayName, about: "", pricePer15Cents, country, languages: ["en"], ...(currency === "usd" ? {} : { priceCurrency: currency }), sellerKind: "private", agreements: hostAgreementShown(new Date()) });
    await db.update(schema.hostProfiles).set({ status: "approved", hidden: false }).where(eq(schema.hostProfiles.userId, id));
    await db.insert(schema.hostCalendars).values({ userId: id, timeZone, lengths, noticeMinutes: 10, horizonWeeks: 2, breakMinutes: 2 }).onConflictDoNothing();
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: id, weekday, startMinute: 0, endMinute: 1440 })));
    // (Every test host can be paid: a time kept for one person can only be booked with such a host.)
    await db.insert(schema.hostSettings).values({ userId: id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    return { id, handle };
  }
  const reader = (country: string | null, timeZone: string | null = null) => ({ timeZone, headers: new Headers(country ? { "cf-ipcountry": country } : {}) });
  const from = (country: string | null): Record<string, string> => (country ? { "cf-ipcountry": country } : {});
  const asApp = (path: string, country: string | null, cookie?: string) => get(path, { [APP_HEADER]: "android 1.0.0", ...(cookie ? { [SIGN_IN_HEADER]: cookie } : {}), ...from(country) });
  // (`price` stays the bare amount, which the app compares with the request's price; `shown` carries the figure.)
  type DoorLengths = { ask?: { lengths?: { minutes: number; words: string; price: string; shown?: string }[] } | null };
  const jsonOf = <T>(reply: Reply): T | null => {
    try {
      return JSON.parse(reply.text) as T;
    } catch {
      return null;
    }
  };

  try {
    // ------------------------------------------------------------------------------------------------------
    title("1. The daily fetch, against the stand-in for the bank");
    const today = dayBack(0);
    const first = await fetchDayRates(new Date());
    const kept = await rows();
    check('the first fetch says "stored"', first === "stored", first);
    check(`one row is there, for today (${today}), with "eur": 1 and exactly the rates that were served`, kept.length === 1 && kept[0].day === today && kept[0].rates.eur === 1 && JSON.stringify(Object.entries(kept[0].rates).sort()) === JSON.stringify(Object.entries(KEPT).sort()), kept.map((row) => ({ day: row.day, moneys: Object.keys(row.rates).length, usd: row.rates.usd })));
    check("the bank's file has 29 moneys, the script's mark is the 30th, and the euro the 31st", Object.keys(kept[0]?.rates ?? {}).length === 31);
    check("it was asked for once, at the stand-in, at the path of the bank's own file, with a plain name and no cookie", asked.length === 1 && asked[0].method === "GET" && asked[0].url === "/stats/eurofxref/eurofxref-daily.xml" && asked[0].agent === "daily-rates-reader" && asked[0].cookie === undefined, asked);
    const stored = JSON.stringify(kept);
    const again = await fetchDayRates(new Date(Date.now() + MIN));
    check('a second fetch says "known", and the one row is as it was', again === "known" && JSON.stringify(await rows()) === stored && asked.length === 2, again);
    check("the newest list that is read is that row", JSON.stringify(await newestRates()) === JSON.stringify({ day: today, rates: kept[0]?.rates }));

    // A file of today is only weighed against an older list: the kept row is moved to yesterday for the refusals,
    // so that a good file of today would be stored, and each refusal is the file's own fault.
    await db.update(schema.exchangeRates).set({ day: dayBack(1) }).where(mine);
    try {
      const moved = JSON.stringify(await rows());
      for (const [what, label] of [
        ["zero", "a file with a rate of 0"],
        ["no dollar", "a file without the US dollar"],
        ["moved", "a file whose US-dollar rate is 40% away from the kept one"],
        ["tomorrow", "a file that names tomorrow"],
      ] as const) {
        serves = what;
        const before = asked.length;
        const said = await fetchDayRates(new Date());
        check(`${label} is "refused", and nothing changes`, said === "refused" && JSON.stringify(await rows()) === moved && asked.length === before + 1, said);
      }
    } finally {
      serves = "good";
      await db.update(schema.exchangeRates).set({ day: today }).where(mine);
    }
    check("the row is back on today, as it was stored", JSON.stringify(await rows()) === stored);

    const unreachable = async () => {
      try {
        return await fetchDayRates(new Date());
      } catch (error) {
        return `threw: ${error instanceof Error ? error.message : String(error)}`;
      }
    };
    serves = "down";
    const down = await unreachable();
    check('a stand-in that answers "not available" (503) is "unreachable", and nothing changes', down === "unreachable" && JSON.stringify(await rows()) === stored, down);
    serves = "good";
    await new Promise<void>((resolve) => standIn.close(() => resolve()));
    standInOpen = false;
    const requestsSoFar = asked.length;
    const off = await unreachable();
    check('a stand-in that is switched off is "unreachable", never throws, and nothing changes', off === "unreachable" && JSON.stringify(await rows()) === stored && asked.length === requestsSoFar, off);

    // ------------------------------------------------------------------------------------------------------
    // The founder's switch must be open for parts 2 to 5. (It is put back exactly at the end.)
    const openBefore = (await switches()).ownCurrency;
    if (openBefore === "off") {
      console.log('\n(The founder\'s switch "own_currency" was "off": it is "everyone" for this check, and put back at the end.)');
      await setSwitches({ ownCurrency: "everyone" });
    }

    title("2. The writer of the figure, for readers in several countries");
    const writerFor = async (country: string | null, timeZone: string | null = null) => (await roughFigureFor(reader(country, timeZone)))(8000, "aud");
    const usd80 = figure(8000, "aud", "usd");
    check(`a reader in the United States: A$80.00 is about ${usd80}`, (await writerFor("US")) === usd80 && /^US\$\d+$/.test(usd80), await writerFor("US"));
    check(`a reader in the United Kingdom: about ${figure(8000, "aud", "gbp")}`, (await writerFor("GB")) === figure(8000, "aud", "gbp"), await writerFor("GB"));
    check("a reader in Australia: no figure, the price is in his own money", (await writerFor("AU")) === null, await writerFor("AU"));
    const yen = figure(8000, "aud", "jpy");
    check(`a reader in Japan: whole yen with a thousands mark, about ${yen}`, (await writerFor("JP")) === yen && /^¥\d,\d{3}$/.test(yen), await writerFor("JP"));
    check("no country in the request: no figure", (await writerFor(null)) === null, await writerFor(null));
    check('a saved time zone "Australia/Sydney" and a request from the United States: no figure, the time zone wins', (await writerFor("US", "Australia/Sydney")) === null, await writerFor("US", "Australia/Sydney"));
    check(`a saved time zone "America/Chicago" and a request from Australia: about ${usd80}, the time zone wins`, (await writerFor("AU", "America/Chicago")) === usd80, await writerFor("AU", "America/Chicago"));
    check('a network that found no country ("XX"): no figure', (await writerFor("XX")) === null, await writerFor("XX"));
    check(`a price in US dollars for a reader in Australia: $80.00 is about ${figure(8000, "usd", "aud")}`, (await roughFigureFor(reader("AU")))(8000, "usd") === figure(8000, "usd", "aud"));

    // ------------------------------------------------------------------------------------------------------
    // The people of this check. The Australian host is the main test host when his price is in Australian dollars
    // at this moment (read from the database, never assumed); otherwise one of this script's own.
    const [main] = await db.select({ id: schema.user.id, handle: schema.hostProfiles.handle, currency: schema.hostProfiles.priceCurrency }).from(schema.user).innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id)).where(eq(schema.user.email, "host@test.local"));
    const mainOffer = main ? await B.offerOf(main.id) : null;
    const mainDoes = !OWN_HOST && main?.currency === "aud" && mainOffer !== null && mainOffer.currency === "aud" && mainOffer.pricePer15Cents > 0 && mainOffer.canTakePaid && mainOffer.lengths.includes(30);
    const tom = mainDoes ? { id: main.id, handle: main.handle } : await host("tom", "Tom of the check", "AU", "aud", 7000, "15,30", "Australia/Sydney");
    const ben = await host("ben", "Ben of the check", "US", "usd", 4000, "15,30,60", "America/Chicago");
    const sam = await person("sam", "America/Chicago");
    const ana = await person("ana", "Australia/Sydney");
    const tomOffer = (await B.offerOf(tom.id))!;
    const benOffer = (await B.offerOf(ben.id))!;
    if (!tomOffer || !benOffer) throw new Error("A host of this check has no offer: nothing can be read on his page.");
    console.log(`\n(The Australian host: ${mainDoes ? `the main test host, /h/${tom.handle}` : `this check's own, /h/${tom.handle}`}, ${priceText(tomOffer.pricePer15Cents, tomOffer.currency)} per 15 minutes, lengths ${tomOffer.lengths.join(", ")}. The US host: /h/${ben.handle}.)`);
    /** Each length a host offers, as the page must write it for a reader with the money `to`. */
    const lengthsOf = (offer: { lengths: number[]; pricePer15Cents: number; currency: string }, to: string) =>
      offer.lengths.map((minutes) => {
        const cents = bookedTotalCents(offer.pricePer15Cents, minutes * 60);
        return { minutes, length: lengthSaid(LENGTH_WORDS, minutes, "en"), price: priceText(cents, offer.currency), figure: figure(cents, offer.currency, to) };
      });
    const tomUs = lengthsOf(tomOffer, "usd");
    const tomYen = lengthsOf(tomOffer, "jpy");
    const tomPounds = lengthsOf(tomOffer, "gbp");
    const benAu = lengthsOf(benOffer, "aud");
    /** Every length's price on a page is followed by its figure, never stands without it, and no other figure is on the page. */
    const pageHas = (reply: Reply, lengths: ReturnType<typeof lengthsOf>) => {
      const text = shown(reply.text);
      return (
        reply.status === 200 &&
        lengths.every((one) => text.includes(`>${one.price} (about ${one.figure})<`) && !text.includes(`>${one.price}<`)) &&
        sameSet(
          abouts(text),
          lengths.map((one) => one.figure),
        )
      );
    };
    /** Every length's price stands alone, and no figure is anywhere in what was sent, the scripts included. */
    const pageAlone = (reply: Reply, lengths: ReturnType<typeof lengthsOf>) => reply.status === 200 && lengths.every((one) => shown(reply.text).includes(`>${one.price}<`)) && !reply.text.includes("(about");
    const said = (lengths: ReturnType<typeof lengthsOf>) => lengths.map((one) => `${one.price} (about ${one.figure})`).join(", ");
    /** The same for the door's answer: each length's `price` and `words` carry the figure, and no other figure is in the answer. */
    const doorHas = (reply: Reply, lengths: ReturnType<typeof lengthsOf>) => {
      const sent = jsonOf<DoorLengths>(reply)?.ask?.lengths ?? [];
      return (
        reply.status === 200 &&
        sent.length === lengths.length &&
        lengths.every((one, index) => sent[index].minutes === one.minutes && sent[index].price === one.price && sent[index].shown === `${one.price} (about ${one.figure})` && sent[index].words === `${one.length}, ${one.price} (about ${one.figure})`) &&
        sameSet(
          abouts(reply.text),
          lengths.map((one) => one.figure),
        )
      );
    };
    const doorAlone = (reply: Reply, lengths: ReturnType<typeof lengthsOf>) => {
      const sent = jsonOf<DoorLengths>(reply)?.ask?.lengths ?? [];
      return reply.status === 200 && sent.length === lengths.length && lengths.every((one, index) => sent[index].price === one.price && sent[index].shown === undefined && sent[index].words === `${one.length}, ${one.price}`) && !reply.text.includes("(about");
    };
    const doorBrief = (reply: Reply) => ({ status: reply.status, lengths: jsonOf<DoorLengths>(reply)?.ask?.lengths?.map((one) => one.words) ?? reply.text.slice(0, 160) });

    title("3. A host's page on the website, signed out");
    const tomsPage = `/h/${tom.handle}`;
    const fromUs = await get(tomsPage, from("US"));
    check(`from the United States: every length's price is followed by its figure: ${said(tomUs)}`, pageHas(fromUs, tomUs), brief(fromUs));
    const fromJapan = await get(tomsPage, from("JP"));
    check(`from Japan: ${said(tomYen)}`, pageHas(fromJapan, tomYen), brief(fromJapan));
    const fromAustralia = await get(tomsPage, from("AU"));
    check('from Australia: no "(about" anywhere', pageAlone(fromAustralia, tomUs), brief(fromAustralia));
    const fromNowhere = await get(tomsPage);
    check('with no country in the request: no "(about" anywhere', pageAlone(fromNowhere, tomUs), brief(fromNowhere));
    const bensPage = `/h/${ben.handle}`;
    const bensFromAustralia = await get(bensPage, from("AU"));
    check(`a host with a US-dollar price, read from Australia: ${said(benAu)}`, pageHas(bensFromAustralia, benAu), brief(bensFromAustralia));
    const bensFromUs = await get(bensPage, from("US"));
    check('the same host read from the United States: no "(about" anywhere', pageAlone(bensFromUs, benAu), brief(bensFromUs));

    // ------------------------------------------------------------------------------------------------------
    title("4. The booking step on the website, signed in");
    const samsCookie = await cookieOf(sam);
    const anasCookie = await cookieOf(ana);
    const asSam = await get(tomsPage, { cookie: samsCookie });
    check(`Sam, whose saved time zone is in the United States, with no country in the request: ${said(tomUs)}`, pageHas(asSam, tomUs), brief(asSam));
    const asSamFromAustralia = await get(tomsPage, { cookie: samsCookie, ...from("AU") });
    check("Sam, with a request from Australia: the same figures, his time zone wins", pageHas(asSamFromAustralia, tomUs), brief(asSamFromAustralia));
    const asAna = await get(tomsPage, { cookie: anasCookie, ...from("US") });
    check('Ana, whose saved time zone is in Australia, with a request from the United States: no "(about" anywhere', pageAlone(asAna, tomUs), brief(asAna));
    // The booking step of the website is the page of a time the host keeps for one person; an ordinary time is asked
    // for on her page itself, under its length's price. So: a time kept for Sam, on a time Tom really has open.
    const open = await B.openTimes(tomOffer, 30, new Date());
    const start = open[open.length - 1];
    check("Tom has an open time for 30 minutes", start !== undefined, open.length);
    const total = bookedTotalCents(tomOffer.pricePer15Cents, 30 * 60);
    const priceLine = `${priceText(total, tomOffer.currency)} for 30 minutes (about ${figure(total, tomOffer.currency, "usd")})`;
    const priceAlone = `${priceText(total, tomOffer.currency)} for 30 minutes`;
    // (A host who only takes calls from people with a confirmed ID: pretended for Sam, as in the other check scripts.)
    if (tomOffer.verifiedOnly) await db.insert(schema.identityChecks).values({ userId: sam, stripeSessionId: `vs_roughfigure_${randomUUID()}`, status: "verified", adult: true, verifiedName: "Sam Tester", checkedAt: new Date() });
    // (Asked before the time is kept for Sam: a kept time is no longer an open one.)
    const ordinary = start ? await asApp(`/api/app/hosts/${tom.handle}/book?start=${encodeURIComponent(start.toISOString())}&length=30`, null, samsCookie) : null;
    const [keptTime] = start ? await db.insert(schema.keptTimes).values({ hostId: tom.id, customerId: sam, startsAt: start, lengthMinutes: 30 }).returning({ id: schema.keptTimes.id }) : [];
    const bookPage = keptTime ? await get(`/h/${tom.handle}/book?kept=${keptTime.id}`, { cookie: samsCookie }) : null;
    check(`the price line of the booking step reads "${priceLine}"`, bookPage !== null && bookPage.status === 200 && shown(bookPage.text).includes(`>${priceLine}<`) && sameSet(abouts(shown(bookPage.text)), [figure(total, tomOffer.currency, "usd")]), bookPage ? brief(bookPage) : "no kept time could be made");
    const bookPageFromAustralia = keptTime ? await get(`/h/${tom.handle}/book?kept=${keptTime.id}`, { cookie: samsCookie, ...from("AU") }) : null;
    check("the same with a request from Australia: his time zone wins", bookPageFromAustralia !== null && bookPageFromAustralia.status === 200 && shown(bookPageFromAustralia.text).includes(`>${priceLine}<`), bookPageFromAustralia ? brief(bookPageFromAustralia) : "no kept time could be made");

    // ------------------------------------------------------------------------------------------------------
    title("5. The phone apps' door");
    const tomsDoor = `/api/app/hosts/${tom.handle}`;
    const doorUs = await asApp(tomsDoor, "US");
    check(`from the United States: each length's "price" and "words" carry the figure: ${said(tomUs)}`, doorHas(doorUs, tomUs), doorBrief(doorUs));
    const doorAu = await asApp(tomsDoor, "AU");
    check('from Australia: no "(about" anywhere in the answer', doorAlone(doorAu, tomUs), doorBrief(doorAu));
    const doorNowhere = await asApp(tomsDoor, null);
    check('with no country in the request: no "(about" anywhere in the answer', doorAlone(doorNowhere, tomUs), doorBrief(doorNowhere));
    const doorSam = await asApp(tomsDoor, "AU", samsCookie);
    check("signed in as Sam, with a request from Australia: the figures in US dollars, his time zone wins", doorHas(doorSam, tomUs), doorBrief(doorSam));
    const bensDoor = await asApp(`/api/app/hosts/${ben.handle}`, "AU");
    check(`a host with a US-dollar price, asked for from Australia: ${said(benAu)}`, doorHas(bensDoor, benAu), doorBrief(bensDoor));
    type Summary = { kind?: string; price?: string };
    check(`the door's booking summary for an ordinary time, as Sam: "${priceLine}"`, ordinary !== null && ordinary.status === 200 && jsonOf<Summary>(ordinary)?.kind === "ok" && jsonOf<Summary>(ordinary)?.price === priceLine, ordinary ? { status: ordinary.status, kind: jsonOf<Summary>(ordinary)?.kind, price: jsonOf<Summary>(ordinary)?.price } : "no open time");
    const keptSummary = keptTime ? await asApp(`/api/app/hosts/${tom.handle}/book?kept=${keptTime.id}`, null, samsCookie) : null;
    check(`the door's booking summary for the time kept for Sam: "${priceLine}"`, keptSummary !== null && keptSummary.status === 200 && jsonOf<Summary>(keptSummary)?.kind === "ok" && jsonOf<Summary>(keptSummary)?.price === priceLine, keptSummary ? { status: keptSummary.status, kind: jsonOf<Summary>(keptSummary)?.kind, price: jsonOf<Summary>(keptSummary)?.price } : "no kept time could be made");

    // ------------------------------------------------------------------------------------------------------
    title('6. The founder\'s switch: with "own_currency" off, every price stands alone');
    const openNow = (await switches()).ownCurrency;
    try {
      await setSwitches({ ownCurrency: "off" });
      check("the writer gives no figure to a reader in the United States", (await writerFor("US")) === null);
      const pageOff = await get(tomsPage, from("US"));
      check('the page, read from the United States, shows no "(about"', pageAlone(pageOff, tomUs), brief(pageOff));
      const doorOff = await asApp(tomsDoor, "US");
      check('the door, asked from the United States, sends no "(about"', doorAlone(doorOff, tomUs), doorBrief(doorOff));
      const bookOff = keptTime ? await get(`/h/${tom.handle}/book?kept=${keptTime.id}`, { cookie: samsCookie }) : null;
      check(`the booking step reads "${priceAlone}" alone`, bookOff !== null && bookOff.status === 200 && shown(bookOff.text).includes(`>${priceAlone}<`) && !bookOff.text.includes("(about"), bookOff ? brief(bookOff) : "no kept time could be made");
    } finally {
      await setSwitches({ ownCurrency: openNow });
    }
    check(`the switch is "${openNow}" again`, (await switches()).ownCurrency === openNow && openNow !== "off");
    const pageOnAgain = await get(tomsPage, from("US"));
    check("and with it back, the page shows the figures again", pageHas(pageOnAgain, tomUs), brief(pageOnAgain));

    // ------------------------------------------------------------------------------------------------------
    title("7. An old list: believed for seven days, and not one day longer");
    try {
      await db.update(schema.exchangeRates).set({ day: dayBack(8) }).where(mine);
      check("with the only row eight days old, the writer gives no figure", (await writerFor("US")) === null && (await rows()).length === 1);
      const pageOld = await get(tomsPage, from("US"));
      check('the page shows no "(about"', pageAlone(pageOld, tomUs), brief(pageOld));
      const doorOld = await asApp(tomsDoor, "US");
      check('the door sends no "(about"', doorAlone(doorOld, tomUs), doorBrief(doorOld));
      await db.update(schema.exchangeRates).set({ day: dayBack(7) }).where(mine);
      check(`with the row seven days old, the writer gives ${usd80}`, (await writerFor("US")) === usd80);
      const pageWeek = await get(tomsPage, from("US"));
      check("the page shows the figures", pageHas(pageWeek, tomUs), brief(pageWeek));
      const doorWeek = await asApp(tomsDoor, "US");
      check("the door sends the figures", doorHas(doorWeek, tomUs), doorBrief(doorWeek));
    } finally {
      await db.update(schema.exchangeRates).set({ day: dayBack(0) }).where(mine);
    }
    check("the row is back on today, as it was stored", JSON.stringify(await rows()) === stored);

    // ------------------------------------------------------------------------------------------------------
    title("8. A list that cannot be used never breaks a page");
    try {
      const withoutDollar = Object.fromEntries(Object.entries(KEPT).filter(([money]) => money !== "usd"));
      await db.update(schema.exchangeRates).set({ rates: withoutDollar }).where(mine);
      check("the newest row has no US dollar: the writer gives no figure to a reader in the United States", (await writerFor("US")) === null && !("usd" in ((await newestRates())?.rates ?? { usd: 1 })));
      const pageNoDollar = await get(tomsPage, from("US"));
      check("the page still answers 200 and shows each price alone", pageAlone(pageNoDollar, tomUs), brief(pageNoDollar));
      const pagePounds = await get(tomsPage, from("GB"));
      check(`and it is that row the page reads: from the United Kingdom, ${said(tomPounds)}`, pageHas(pagePounds, tomPounds), brief(pagePounds));
      const doorNoDollar = await asApp(tomsDoor, "US");
      check("the door still answers 200 with each price alone", doorAlone(doorNoDollar, tomUs), doorBrief(doorNoDollar));
      const bookNoDollar = keptTime ? await get(`/h/${tom.handle}/book?kept=${keptTime.id}`, { cookie: samsCookie }) : null;
      check(`the booking step still answers 200 and reads "${priceAlone}" alone`, bookNoDollar !== null && bookNoDollar.status === 200 && shown(bookNoDollar.text).includes(`>${priceAlone}<`) && !bookNoDollar.text.includes("(about"), bookNoDollar ? brief(bookNoDollar) : "no kept time could be made");

      // Harder: a row whose rates are no list at all (the JSON word "null", which the column allows). The row keeps
      // this script's second mark for that moment, since its first one is gone with the rates.
      await db.execute(sql`update exchange_rates set rates = 'null'::jsonb, source = ${OWN_SOURCE} where ${mine}`);
      const withNothing = await (async () => {
        try {
          return await writerFor("US");
        } catch (error) {
          return `threw: ${error instanceof Error ? error.message : String(error)}`;
        }
      })();
      check("the newest row's rates are no list at all: the writer does not throw, and gives no figure", withNothing === null, withNothing);
      const pageNothing = await get(tomsPage, from("US"));
      check("the page still answers 200 and shows each price alone", pageAlone(pageNothing, tomUs), brief(pageNothing));
      const doorNothing = await asApp(tomsDoor, "US");
      check("the door still answers 200 with each price alone", doorAlone(doorNothing, tomUs), doorBrief(doorNothing));
      const bookNothing = keptTime ? await get(`/h/${tom.handle}/book?kept=${keptTime.id}`, { cookie: samsCookie }) : null;
      check(`the booking step still answers 200 and reads "${priceAlone}" alone`, bookNothing !== null && bookNothing.status === 200 && shown(bookNothing.text).includes(`>${priceAlone}<`) && !bookNothing.text.includes("(about"), bookNothing ? brief(bookNothing) : "no kept time could be made");
    } finally {
      await db.update(schema.exchangeRates).set({ rates: KEPT, source: "ecb", day: dayBack(0) }).where(mine);
    }
    check("the row is put back as it was stored", JSON.stringify(await rows()) === stored);
    const pageAtTheEnd = await get(tomsPage, from("US"));
    check("and with it back, the page shows the figures again", pageHas(pageAtTheEnd, tomUs), brief(pageAtTheEnd));
  } finally {
    title("Afterwards: the database is as it was found");
    if (standInOpen) await new Promise<void>((resolve) => standIn.close(() => resolve()));
    await restoreSwitches().catch((error) => console.error("could not put the switches back", error));
    check("the founder's switches are exactly as they were", (await switchRow()) === savedSwitches);
    await db
      .delete(schema.exchangeRates)
      .where(mine)
      .catch((error) => console.error("could not remove this check's rows", error));
    check("exchange_rates holds no row", (await rows()).length === 0, await rows());
    const atStripe = await db.select({ id: schema.stripeCustomers.userId }).from(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, "rfc-%"));
    check("nothing was opened at Stripe for the people of this check", atStripe.length === 0, atStripe);
    await removePeople().catch((error) => console.error("could not remove this check's people", error));
    const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, "rfc-%"));
    const leftTimes = await db.select({ id: schema.keptTimes.id }).from(schema.keptTimes).where(and(like(schema.keptTimes.customerId, "rfc-%")));
    check("none of this check's people, and no time kept for them, is left", left.length === 0 && leftTimes.length === 0, { people: left, keptTimes: leftTimes });
    check("to the end, the only address the bank's file could be asked at was the stand-in's, on this computer", process.env.RATES_STAND_IN?.startsWith("http://127.0.0.1:") === true);
  }

  console.log("\nChecks in each part:");
  for (const [name, count] of counted) console.log(`  ${String(count).padStart(3)}  ${name}`);
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
