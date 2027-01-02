/**
 * A real check of the page for creators by country (plans/187-creators-page-by-country.md), against the running
 * app: what the server itself writes for a visitor, for a signed-in person by her saved time zone, and for a host
 * by the country of her profile. (What the browser then picks by the device's time zone was looked at in a hidden
 * Chrome; the plan says how.)
 *
 * It makes one made-up person, signs her in the way the form does, and removes her again.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/creators-by-country-check.ts --app=http://localhost:3274
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { BECOME_PATH } from "../src/lib/profiles/become-words";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const arg = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = (arg("app") ?? "http://localhost:3000").replace(/\/$/, "");
const RUN = randomUUID().slice(0, 8);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Jar = Map<string, string>;
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
  }
  return { status: response.status, text: await response.text() };
}

let failed = 0;
function check(what: string, ok: boolean, seen?: unknown) {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok    " : "FAILED"} ${what}${ok || seen === undefined ? "" : `\n         seen: ${JSON.stringify(seen).slice(0, 600)}`}`);
}

/** The three places of the page that follow a country, as the server wrote them: whose country each names ("" for none) and its words. */
function placesOf(html: string): { marks: string[]; row: string; cost: string; money: string } {
  const plain = (text: string) => text.replace(/<!-- -->/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
  const found = [...html.matchAll(/<span data-by-country="([A-Z]*)">([\s\S]*?)<\/span>/g)].map((one) => ({ mark: one[1], text: plain(one[2]) }));
  return { marks: found.map((one) => one.mark), row: found[0]?.text ?? "", cost: found[1]?.text ?? "", money: found[2]?.text ?? "" };
}

async function main() {
  requireLocalDatabase();
  // The person signs up through the app, so the app must be one on this computer too: never a site that is online.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(BASE).hostname)) throw new Error(`This check signs a made-up person up, so it only runs against the app on this computer, not "${BASE}".`);
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This check puts a made-up person into the database, so it only runs against one made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  const [{ name: connected }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (connected !== database || !connected.endsWith("_check")) throw new Error(`Connected to "${connected}", not to "${database}". Nothing was touched.`);
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first, on the same database.`);

  const email = `creators-${RUN}@example.test`;
  const remove = async () => {
    await db.delete(schema.emailOutbox).where(eq(schema.emailOutbox.to, email));
    const [person] = await db.select().from(schema.user).where(eq(schema.user.email, email));
    if (!person) return;
    await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, person.id));
    await db.delete(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id));
    await db.delete(schema.session).where(eq(schema.session.userId, person.id));
    await db.delete(schema.account).where(eq(schema.account.userId, person.id));
    await db.delete(schema.user).where(eq(schema.user.id, person.id));
  };

  try {
    await db.delete(schema.rateLimit);

    console.log("\nA visitor, not signed in");
    const visitor = await send(BECOME_PATH);
    const seen = placesOf(visitor.text);
    check("the page answers", visitor.status === 200, visitor.status);
    check("three places follow a country, and the server names none for a visitor", seen.marks.length === 3 && seen.marks.every((mark) => mark === ""), seen.marks);
    check("the row of countries begins with the United States", seen.row.startsWith("United States, Australia, Austria, "), seen.row.slice(0, 60));
    check("the cost is the United States' rate", seen.cost.includes("a payment processing fee of 2.9% plus 30 cents for a host and a card in the United States."), seen.cost);
    check("the money answer ends with Stripe's two times: 1 to 4 business days, and 7 to 14 days for a very first payment (plans/209, part A)", seen.money.endsWith("Stripe then pays your bank, typically in 1 to 4 business days; your very first payment typically takes 7 to 14 days."), seen.money.slice(-160));
    check("the browser is handed the sentences of the other countries", visitor.text.includes("for a host and a card in Germany") && visitor.text.includes("for a host and a card in Japan") && visitor.text.includes("Germany, United States, Australia"));

    // A person signs up the way the form does and opens the link of the confirmation email.
    const jar: Jar = new Map();
    await send("/api/auth/sign-up/email", { body: { name: "Lea", email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error("No confirmation email for the made-up person.");
    await send(link, { jar });
    const id = (await db.select().from(schema.user).where(eq(schema.user.email, email)))[0].id;
    const now = new Date();
    const zone = (timeZone: string) => db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone }).where(eq(schema.user.id, id));
    const page = async () => placesOf((await send(BECOME_PATH, { jar })).text);

    console.log("\nA signed-in person with no host profile: by the time zone she saved");
    await zone("Europe/Paris");
    let lea = await page();
    check("Paris: all three places are France's", lea.marks.join() === "FR,FR,FR", lea.marks);
    check("Paris: France stands first among the countries", lea.row.startsWith("France, United States, Australia, "), lea.row.slice(0, 60));
    // (plans/189: France is paid in her own name and in euros, so her fee is France's own, in euros.)
    check("Paris: a card from France costs France's own rate, in euros, with the payout fee in euros", lea.cost.includes("a payment processing fee of 1.5% plus €0.25 for a host and a card in France. In addition, a payout fee of 0.25% plus €0.10 is taken"), lea.cost);
    check("Paris: her bank is paid in her own money, nothing is turned from dollars", lea.money.endsWith("Stripe then pays your bank in your own money, typically in 1 to 4 business days; your very first payment typically takes 7 to 14 days.") && !lea.money.includes("from US dollars"), lea.money.slice(-140));
    await zone("Asia/Kolkata");
    lea = await page();
    check("a time zone of a country hosts cannot apply from: the United States, as for a visitor", lea.marks.join() === ",," && lea.cost.includes("in the United States."), lea);
    await zone("America/Chicago");
    lea = await page();
    check("Chicago: the United States", lea.marks.join() === ",," && lea.row.startsWith("United States, ") && lea.cost.includes("2.9% plus 30 cents for a host and a card in the United States."), lea);

    console.log("\nA host: by the country of her profile, wherever she is");
    await db.insert(schema.hostProfiles).values({ userId: id, handle: `lea${RUN}`, handleKey: `lea${RUN}`, displayName: "Lea", about: "Made up for a check.", pricePer15Cents: 2000, priceCurrency: "eur", status: "approved", sellerKind: "private", languages: ["en"], country: "DE", usConfirmedAt: now });
    const html = (await send(BECOME_PATH, { jar })).text;
    lea = placesOf(html);
    check("a host in Germany whose device says Chicago reads Germany's rate", lea.cost.includes("a payment processing fee of 1.5% plus €0.25 for a host and a card in Germany."), lea.cost);
    check("and Germany first among the countries", lea.row.startsWith("Germany, United States, "), lea.row.slice(0, 60));
    check("the browser is handed no other country to change it to", lea.marks.join() === ",," && !html.includes("for a host and a card in France") && !html.includes("for a host and a card in the United States"), lea.marks);
    // A host who moved to Germany from the United States keeps her US-dollar price (profiles/price-currency.ts), and
    // reads her fee in US dollars, not in euros (CodeRabbit, 29 December 2026).
    await db.update(schema.hostProfiles).set({ priceCurrency: "usd" }).where(eq(schema.hostProfiles.userId, id));
    lea = await page();
    check("a host in Germany whose price is in US dollars reads Germany's US-dollar rate", lea.cost.includes("a payment processing fee of 3.5% plus 27 cents for a host and a card in Germany.") && !lea.cost.includes("€"), lea.cost);
    await db.update(schema.hostProfiles).set({ country: "AU", priceCurrency: "aud" }).where(eq(schema.hostProfiles.userId, id));
    lea = await page();
    check("a host in Australia reads Australia's own rate, in Australian dollars", lea.cost.includes("a payment processing fee of 1.65% plus A$0.30 for a host and a card in Australia."), lea.cost);
    check("and that Stripe makes new money wait there", lea.money.includes("For a host in Australia, Stripe itself makes new money available only after some days."), lea.money);
    await db.update(schema.hostProfiles).set({ country: "JP", priceCurrency: "usd" }).where(eq(schema.hostProfiles.userId, id));
    lea = await page();
    check("a host in Japan reads a rate with no fixed amount", lea.cost.includes("a payment processing fee of 5.6% for a host and a card in Japan."), lea.cost);
    // A country that was taken off our lists since: she reads the United States, and the browser is given nothing to guess with.
    await db.update(schema.hostProfiles).set({ country: "BR" }).where(eq(schema.hostProfiles.userId, id));
    await zone("Europe/Paris");
    const off = (await send(BECOME_PATH, { jar })).text;
    lea = placesOf(off);
    check("a host in a country that is on no list reads the United States, whatever her time zone", lea.marks.join() === ",," && lea.cost.includes("for a host and a card in the United States.") && !off.includes("for a host and a card in France"), lea.marks);
  } finally {
    await remove();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) FAILED.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
