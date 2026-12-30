/**
 * Testing tool: applying as a host from the six countries of plans/78 (Australia, Gibraltar, Hong Kong, Japan,
 * New Zealand, Singapore), part 6: the sign-up list, the founder's switch, and the fee a person is shown as soon
 * as she picks one of them. Against this computer's test database. Nothing goes to Stripe, and no money moves.
 * (An account at Stripe for such a host, a paid call, a tip and a membership have their own scripts:
 * host-way-account-check.ts, host-way-call-check.ts, host-way-member-check.ts.)
 *
 * What is real: applying (the app's own function), what the phone apps' form is sent (the app's own function,
 * which the website's form shares its list, its guess and its fee sentences with), and a change of country for a
 * host for whom nothing has happened with money (the app's own function). What is pretended: nothing.
 *
 * It only ever acts on its own records: its people's ids start "six-", their email is
 * "sixcheck-<run>-<number>@example.test". It moves the founder's switches for the six countries and for projects
 * and puts them back as they were, also when it stops early. So do not run it beside a person trying the sign-up form by hand.
 *
 * Usage: npx tsx --conditions=react-server scripts/six-countries-sign-up-check.ts
 * (The setting lets a script read the files the website marks as its own: the phone apps' form is one.)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { createHostProfile } = await import("../src/lib/profiles/profiles");
  const { changeOwnCountry } = await import("../src/lib/profiles/country-change");
  const { COUNTRY_WORDS, MOVE_WORDS } = await import("../src/lib/profiles/hosting-words");
  const { changeCountryFor, countryWayOf } = await import("../src/lib/profiles/move");
  const { HOST_COUNTRIES, SIX_HOST_COUNTRIES } = await import("../src/lib/profiles/countries");
  const { payWayOf, signUpFeeLines } = await import("../src/lib/payments/pay-way");
  const { feeLineAt } = await import("../src/lib/home/fee-line");
  const { hostingFor } = await import("../src/lib/app-door/hosting");
  const { projectsOnFor, setSwitches, sixCountriesOpen, switches } = await import("../src/lib/safety/switches");
  const consent = { sellerKind: "private", agreements: (await import("../src/legal/accept")).hostAgreementShown(new Date()) };

  const RUN = randomUUID().slice(0, 8);
  type Person = { id: string; name: string; email: string; paused: boolean; timeZone: string };
  let made = 0;
  const people: Person[] = [];
  async function person(kind: string, timeZone: string): Promise<Person> {
    const id = `six-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Six check ${kind}`, email: `sixcheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone });
    const one = { ...row, paused: false, timeZone };
    people.push(one);
    return one;
  }
  const applyFrom = (who: Person, country: string) => createHostProfile(who.id, { handle: `six${RUN}${who.id.split("-")[2]}`, displayName: who.name, about: "", pricePer15Cents: 2000, country, languages: ["en"], ...consent });
  const refusal = async (work: Promise<unknown>): Promise<string | null> => {
    try {
      await work;
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };
  const countryOf = async (who: Person) => (await db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, who.id)))[0]?.country ?? null;
  const six = SIX_HOST_COUNTRIES.map((country) => country.code);

  const before = await switches();
  try {
    console.log("\n1. The six countries are open (as from the day part 6 was merged)");
    await setSwitches({ sixCountriesOff: false });
    check("the switch says: open", (await sixCountriesOpen()) === true);

    const aiko = await person("aiko", "Asia/Tokyo");
    const form = (await hostingFor(aiko)).form;
    const listed = form.countries.map((one) => one.value);
    check("the form lists 39 countries, the six among them, in the order of their names", listed.length === 39 && six.every((code) => listed.includes(code)) && form.countries.map((one) => one.label).join("|") === [...form.countries.map((one) => one.label)].sort((a, b) => a.localeCompare(b)).join("|"), listed.length);
    check("it starts on Japan for someone whose device is on Tokyo's time", form.countryStart === "JP", form.countryStart);
    const fees = form.countryFees ?? {};
    // (Since hosts abroad are told which currency they are paid in, a country outside the six has a sentence too: about its currency, never about a fee.)
    const feeLines = signUpFeeLines();
    // (29 December 2026: under the country only the currency; her fee is ONE line under her price, for the price she typed.)
    const lines = form.feeLines ?? {};
    check("it carries the fee line of each of the six, the same the website's form shows", six.every((code) => JSON.stringify(lines[code]) === JSON.stringify(feeLines[code])), Object.keys(lines));
    check("Japan's says what she gets of the price she typed and the two cuts with their amounts", lines.JP !== undefined && feeLineAt(lines.JP, 2000) === "If a 15-minute call costs $20.00, you get $18.48: Creator Blvd's fee for hosting is 2% ($0.40) and Stripe's payment processing fee is 5.6% ($1.12).", lines.JP);
    check("Australia's is for an Australian card, and says what any other card can add", lines.AU !== undefined && feeLineAt(lines.AU, 2000).startsWith("If a 15-minute call costs $20.00, you get $18.67:") && lines.AU.text.endsWith("A card from another country can cost up to 1.85% more."), lines.AU);
    // (30 December 2026, the founder: a host in the United States reads the same line, with nothing to press.)
    check("the United States has its line too: both cuts, and what a card from another country adds", lines.US !== undefined && feeLineAt(lines.US, 2500) === "If a 15-minute call costs $25.00, you get $23.47: Creator Blvd's fee for hosting is 2% ($0.50) and Stripe's payment processing fee is 2.9% plus 30 cents per call ($1.03). A card from another country can cost up to 1.5% more.", lines.US);
    check("under the country stands only the currency she is paid in", /^You'll be paid in your own currency, the Japanese yen\./.test(fees.JP ?? "") && !/fee/.test(fees.JP ?? ""), fees.JP);

    await applyFrom(aiko, "JP");
    check("Aiko applies from Japan: her profile says Japan, and her customers' cards will be charged in her own name", (await countryOf(aiko)) === "JP" && payWayOf("JP") === "host");
    for (const code of six.filter((one) => one !== "JP")) {
      const one = await person(code.toLowerCase(), "UTC");
      await applyFrom(one, code);
      check(`someone applies from ${SIX_HOST_COUNTRIES.find((country) => country.code === code)!.name}`, (await countryOf(one)) === code);
    }
    const none = await person("none", "UTC");
    check("a country that is on no list is still refused, and so is no country", (await refusal(applyFrom(none, "BR"))) !== null && (await refusal(applyFrom(none, ""))) !== null && (await countryOf(none)) === null);

    // A wrong pick, put right before anything happened with money (plans/83, part 1): into one of the six and out again.
    const wrong = await person("wrong", "UTC");
    await applyFrom(wrong, "US");
    await changeOwnCountry(wrong.id, "NZ");
    check("a host who picked the United States by mistake changes to New Zealand herself", (await countryOf(wrong)) === "NZ");
    await changeOwnCountry(wrong.id, "GB");
    check("and one who picked New Zealand by mistake changes to the United Kingdom", (await countryOf(wrong)) === "GB");

    // A host who has had a request (pretended: a declined one, written straight in) and has no payout account: there
    // is no account to leave and Connect holds nothing for her, so she changes at once, also into one of the six and
    // out again (plans/83, part 3, piece 3c).
    const ben = await person("ben", "UTC");
    await applyFrom(ben, "US");
    const start = new Date(Date.now() + 24 * 3_600_000);
    await db.insert(schema.bookings).values({ hostId: ben.id, customerId: none.id, startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "declined", requestedAt: new Date(), endedAt: new Date(), requestKey: `six-${RUN}-ben` });
    const offeredTo = async (who: Person) => (await hostingFor(who)).profile?.countryChange?.countries.map((one) => one.value) ?? [];
    const allButOwn = await offeredTo(ben);
    check("a host who has had a request and has no payout account is offered every other country, the six among them", allButOwn.length === HOST_COUNTRIES.length + six.length - 1 && six.every((code) => allButOwn.includes(code)), allButOwn.length);
    check("she changes into Australia at once", (await changeCountryFor(ben.id, "AU")).is === "changed" && (await countryOf(ben)) === "AU");
    check("and out again, to Canada", (await changeCountryFor(ben.id, "CA")).is === "changed" && (await countryOf(ben)) === "CA");

    // "A tip with nowhere to go": Connect holds a share for her (pretended: a call's payment, written by the app's own
    // function and marked as taken), and she still has no payout account. Such money is sent to a payout account in
    // one of the 33 countries, so she cannot change into one of the six before she has one.
    const { createPaymentForCall } = await import("../src/lib/payments/hold");
    await db.transaction(async (tx) => {
      const [call] = await tx.insert(schema.calls).values({ hostId: ben.id, customerId: none.id, startsAt: new Date(Date.now() - 3 * 3_600_000), endsAt: new Date(Date.now() - 2 * 3_600_000), roomName: `sixcheck-${randomUUID()}`, pricePer15Cents: 2000, closedAt: new Date(Date.now() - 3_600_000) }).returning();
      await createPaymentForCall(tx, call);
      await tx.update(schema.payments).set({ status: "charged" }).where(eq(schema.payments.callId, call.id));
    });
    const bensWay = await countryWayOf(ben, "CA");
    const offered = await offeredTo(ben);
    check("with a share that Connect holds for her and no payout account, the list has the 33 without her own, none of the six", bensWay.is === "at_once" && bensWay.anyWay === false && offered.length === HOST_COUNTRIES.length - 1 && !offered.some((code) => six.includes(code as (typeof six)[number])), { bensWay, offered: offered.length });
    check("and she reads why, in the phone apps too", ((await hostingFor(ben)).profile?.countryChange?.hint ?? "").endsWith(MOVE_WORDS.payoutsFirstHint));
    check("a press for Australia is refused in words she can read, and nothing is changed", (await refusal(changeCountryFor(ben.id, "AU"))) === MOVE_WORDS.payoutsFirst && (await countryOf(ben)) === "CA");
    check("she can still change between the 33 (no payout account yet, so at once)", (await changeCountryFor(ben.id, "IE")).is === "changed" && (await countryOf(ben)) === "IE");
    // The same for a host with no payout account to whom a monthly contribution runs (pretended: written straight
    // in): its next month would be held for her at Connect, with no account in one of the 33 to send it to.
    const cora = await person("cora", "UTC");
    await applyFrom(cora, "US");
    const [corasProject] = await db.insert(schema.projects).values({ hostId: cora.id, name: `Six check ${RUN}`, description: "A project of the six-countries check.", suggestedMonthly: "500", startedAt: new Date() }).returning({ id: schema.projects.id });
    await db.insert(schema.contributions).values({ projectId: corasProject.id, hostId: cora.id, contributorId: none.id, kind: "monthly", amountCents: 500, status: "running", requestKey: `sixcheck-${RUN}-monthly`, firstHoldAt: new Date(Date.now() - 10 * 24 * 3_600_000), lastWrittenMonth: 1 });
    const corasWay = await countryWayOf(cora, "US");
    check("a host with no payout account and a running monthly contribution is offered the 33 only, and a press for Japan is refused", corasWay.is === "at_once" && corasWay.anyWay === false && (await refusal(changeCountryFor(cora.id, "JP"))) === MOVE_WORDS.payoutsFirst && (await countryOf(cora)) === "US", corasWay);
    const kiri = await person("kiri", "UTC");
    await applyFrom(kiri, "NZ");
    await db.insert(schema.bookings).values({ hostId: kiri.id, customerId: none.id, startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "declined", requestedAt: new Date(), endedAt: new Date(), requestKey: `six-${RUN}-kiri` });
    const kirisWay = await countryWayOf(kiri, "NZ");
    const kirisList = await offeredTo(kiri);
    check("a host in New Zealand who has had a request and has no payout account is offered every other country too", kirisWay.is === "at_once" && kirisWay.anyWay === true && kirisList.length === HOST_COUNTRIES.length + six.length - 1 && kirisList.includes("GB") && kirisList.includes("AU"), { kirisWay, list: kirisList.length });
    await setSwitches({ sixCountriesOff: true });
    const closedList = await offeredTo(kiri);
    check("with the six closed by the founder she is offered the 33 only", closedList.length === HOST_COUNTRIES.length && !closedList.some((code) => six.includes(code as (typeof six)[number])), closedList.length);
    await setSwitches({ sixCountriesOff: false });

    // Projects: a contribution in a host's own name is not built, so no project is offered to a host in the six.
    await setSwitches({ projects: "everyone", projectsHosts: [] });
    check("with projects switched on for everyone, they count as off for Aiko in Japan and as on for a host in Canada", (await projectsOnFor(aiko.id)) === false && (await projectsOnFor(ben.id)) === true);
    await setSwitches({ projects: before.projects, projectsHosts: before.projectsHosts });

    console.log("\n2. The founder closes the six countries");
    await setSwitches({ sixCountriesOff: true });
    check("the switch says: closed", (await sixCountriesOpen()) === false);
    const tom = await person("tom", "Australia/Sydney");
    const closed = (await hostingFor(tom)).form;
    check("the form lists the 33 countries of before, none of the six, and no fee sentences", closed.countries.length === HOST_COUNTRIES.length && !closed.countries.some((one) => six.includes(one.value as (typeof six)[number])) && !Object.values(closed.countryFees ?? {}).some((words) => /the fee is different/.test(words)) && !six.some((code) => code in (closed.countryFees ?? {})), closed.countries.length);
    check("it guesses no country for someone on Sydney's time", closed.countryStart === null, closed.countryStart);
    check("Tom cannot apply from Australia: he reads that hosts can only be paid in the countries of the list", /from the list/.test((await refusal(applyFrom(tom, "AU"))) ?? "") && (await countryOf(tom)) === null);
    check("a host cannot change her country to one of the six", (await refusal(changeOwnCountry(wrong.id, "SG"))) === COUNTRY_WORDS.notInList && (await countryOf(wrong)) === "GB");
    const still = (await hostingFor(aiko)).profile;
    check("Aiko, who is a host in Japan already, goes on as before: her profile is there and still says Japan", still !== null && still.country === "Japan" && (await countryOf(aiko)) === "JP", still?.country);
    await applyFrom(tom, "CA");
    check("Tom can still apply from one of the 33", (await countryOf(tom)) === "CA");

    console.log("\n3. The founder opens them again");
    await setSwitches({ sixCountriesOff: false });
    const mei = await person("mei", "Asia/Singapore");
    await applyFrom(mei, "SG");
    check("someone applies from Singapore again", (await countryOf(mei)) === "SG");
  } finally {
    await setSwitches({ sixCountriesOff: before.sixCountriesOff, projects: before.projects, projectsHosts: before.projectsHosts }).catch((error) => console.error("could not put the switches back", error));
    const after = await switches();
    check("afterwards: the founder's switches for the six countries and for projects are as they were before the script", after.sixCountriesOff === before.sixCountriesOff && after.projects === before.projects && after.projectsHosts.join(",") === before.projectsHosts.join(","));
    const ids = people.map((one) => one.id);
    if (ids.length > 0) {
      await db.transaction(async (tx) => {
        await tx.delete(schema.bookings).where(inArray(schema.bookings.hostId, ids));
        await tx.delete(schema.contributions).where(inArray(schema.contributions.hostId, ids));
        await tx.delete(schema.projects).where(inArray(schema.projects.hostId, ids));
        const calls = (await tx.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.hostId, ids))).map((one) => one.id);
        if (calls.length > 0) {
          await tx.delete(schema.payments).where(inArray(schema.payments.callId, calls));
          await tx.delete(schema.calls).where(inArray(schema.calls.id, calls));
        }
        await tx.delete(schema.hostCountryChanges).where(inArray(schema.hostCountryChanges.userId, ids));
        await tx.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
        await tx.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
        await tx.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
        await tx.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `sixcheck-${RUN}-%@example.test`));
        await tx.delete(schema.user).where(inArray(schema.user.id, ids));
      });
    }
    const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, `six-${RUN}-%`));
    check("the script's own test data was cleaned up", left.length === 0, left);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
