/**
 * The plain logic of the Hosting screens in the app
 * (plans/45-phone-apps/14-becoming-a-host.md): checking the server's answer before a screen reads
 * it, and putting together what a form sends. No phone in it, so it can be tested on its own.
 *
 * No rule about a profile is here: no lowest price, no length of a name, no list of countries.
 * The app shows what it is sent, and the server says what is wrong with what was typed.
 */
import { isHostingIntro } from "./intro-rules";
import { feeLineTyped, typedPer15Cents } from "../../../src/lib/home/fee-line";
import { priceBoxRead, type PriceBoxRead } from "../../../src/lib/home/price-box";
import type { AppAgreement, AppChoice, AppHosting, AppHostingPayouts, AppHostingPhoto, AppPart } from "../../../src/lib/app-door/types";
import { isAcceptSetup, isIdNeeded } from "./book-rules";
import { isCallsPauseOrNone, isHoldOrNone } from "./home-rules";
import { isVideosSlide } from "./post-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
const isChoices = (value: unknown): value is AppChoice[] => Array.isArray(value) && value.every((one) => isThing(one) && isText(one.value) && isText(one.label));
const isLimit = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && ("bold" in value ? isText(value.bold) : isText(value.time) && !Number.isNaN(Date.parse(value.time))));
const isSentences = (value: unknown): value is AppPart[][] => Array.isArray(value) && value.every((one) => Array.isArray(one) && one.every(isPart));

/**
 * For the two fields of "Use as my heading", and the address for "Share my link" (plans/70): a server from before
 * them sends none, and its answer must still be taken (the website put back to an earlier state while this app is out).
 * The screen draws nothing for a missing one.
 */
const isTextOrAbsent = (value: unknown): boolean => value === undefined || isTextOrNull(value);
/** For the fee of a picked country (plans/78, part 6): sentences by country, or nothing from a server older than them. */
const isTextsByKeyOrAbsent = (value: unknown): boolean => value === undefined || (isThing(value) && Object.values(value).every(isText));
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
/** The line under a price field, by country: the sentence and the numbers of the fee. Absent from a server older than 29 December 2026. */
const isFeeLinesOrAbsent = (value: unknown): boolean => value === undefined || (isThing(value) && Object.values(value).every((one) => isThing(one) && isText(one.text) && isCount(one.percentBps) && isCount(one.fixedCents) && isCount(one.hostingBps) && isText(one.currency)));

/** The one slide "Show my YouTube videos" (plans/205-one-videos-slide.md; plans/166, part 2): a server from before it sends none, and one from before the one slide sends no lines under it. */
const isHostVideosOrAbsent = (value: unknown): boolean =>
  value === undefined || value === null || (isThing(value) && isText(value.label) && value.label !== "" && typeof value.on === "boolean" && isText(value.channel) && (value.words === undefined || isTexts(value.words)) && (value.failing === undefined || value.failing === null || isText(value.failing)));

/**
 * A host's social media accounts, as the answer carries them. (`hint` is missing from a server from before
 * plans/106-sign-in-only.md, whose answer must still be taken: the website put back while this app is out.)
 */
function isAccounts(value: unknown): boolean {
  if (!isThing(value) || !isText(value.title) || !isText(value.intro) || !isTexts(value.elsewhere) || !Array.isArray(value.list) || !(value.hint === undefined || isText(value.hint))) return false;
  // The part "My intro video" (plans/136, part 3): a server from before it sends none.
  if (value.introVideo !== undefined && value.introVideo !== null && !isHostingIntro(value.introVideo)) return false;
  // (`ask`, the question before "Unlink", came with plans/137: a server from before it sends none.)
  return value.list.every((one) => isThing(one) && isText(one.id) && isText(one.name) && isSentences(one.lines) && isText(one.remove) && (one.ask === undefined || isText(one.ask)) && (one.askLines === undefined || isTexts(one.askLines)) && isTextOrAbsent(one.heading) && isTextOrAbsent(one.asHeading) && (one.videos === undefined || one.videos === null || isVideosSlide(one.videos)) && isHostVideosOrAbsent(one.hostVideos));
}

/** A person's photo, as an answer carries it: a host's on the Hosting screens, and that of someone with no host profile on the Account screen. */
export function isPhoto(value: unknown): value is AppHostingPhoto {
  if (!isThing(value) || !isText(value.title) || !isTextOrNull(value.locked) || !isText(value.intro) || !isTextOrNull(value.id) || !Array.isArray(value.from) || !value.from.every(isPart)) return false;
  const { consent, upload } = value;
  if (!isThing(consent) || !isText(consent.title) || !isText(consent.words) || !isText(consent.agree) || !isText(consent.no)) return false;
  if (upload !== null && !(isThing(upload) && isText(upload.label) && isText(upload.fromPictures) && isText(upload.fromCamera))) return false;
  // (`youtube` and `tiktok` are missing from a server from before plans/129, whose answer must still be taken.)
  const newer = (button: unknown) => button === undefined || isTextOrNull(button);
  // (The connected accounts of someone with no host profile came with plans/137: a server from before it sends none.)
  const { accounts } = value;
  if (accounts !== undefined && !(Array.isArray(accounts) && accounts.every((one) => isThing(one) && isText(one.id) && isText(one.name) && isText(one.disconnect) && isTextOrAbsent(one.says) && isText(one.ask) && isHostVideosOrAbsent(one.hostVideos)))) return false;
  return isTextOrNull(value.instagram) && newer(value.youtube) && newer(value.tiktok) && isTextOrNull(value.remove) && isTextOrNull(value.after) && isTexts(value.elsewhere);
}

/** The lowest and highest price per hour by money (plans/194, part 2). */
const isPriceLimits = (value: unknown): boolean => isThing(value) && Object.values(value).every((one) => isThing(one) && typeof one.min === "number" && typeof one.max === "number");

/** What a host who may still change her country is shown; null or absent when she may not. */
function isCountryChange(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  // (Her price in US dollars, for a country that cannot be paid in the money of her price, came with plans/182, part 11: a server from before it sends none.)
  const { price } = isThing(value) ? value : { price: undefined };
  if (price !== undefined && !(isThing(price) && isTexts(price.countries) && isText(price.label) && (price.sign === undefined || isText(price.sign)))) return false;
  // (By country since plans/189: the label and the mark of the money each country brings. A server from before it sends none.)
  if (isThing(price) && price.byCountry !== undefined && !(isThing(price.byCountry) && Object.values(price.byCountry).every((one) => isThing(one) && isText(one.label) && isText(one.sign) && (one.currency === undefined || isText(one.currency))))) return false;
  if (isThing(price) && price.limits !== undefined && !isPriceLimits(price.limits)) return false;
  return isThing(value) && isText(value.open) && isText(value.hint) && isText(value.choose) && isText(value.button) && isText(value.sure) && isChoices(value.countries) && isTextsByKeyOrAbsent(value.notes) && isFeeLinesOrAbsent(value.feeLines) && isTextOrAbsent(value.priceNow) && isTextsByKeyOrAbsent(value.named);
}

/** Whether the country that is picked in the card for a change of country asks for her price in US dollars (plans/182, part 11). */
export const asksPriceFor = (hosting: AppHosting, country: string): boolean => country !== "" && (hosting.profile?.countryChange?.price?.countries.includes(country) ?? false);

/** What a change of country sends: the country, and her price in US dollars as she typed it where the card asked for it. */
export const countryBody = (hosting: AppHosting, country: string, price: string): { country: string; price?: string } => (asksPriceFor(hosting, country) ? { country, price: price.trim() } : { country });

/** A host's move to another country that is under way; null or absent when there is none. */
function isMove(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  return isThing(value) && isTextOrNull(value.goOn) && isText(value.cancel) && isText(value.cancelSure);
}

/** Whether the server's answer for the Hosting screens is whole. Anything else is treated as not reached. */
/** "Getting started" in two steps (plans/176-two-steps-to-start.md): the steps, her page's address or none, and what stands under step 2. */
function isTwoSteps(two: unknown): boolean {
  // (`intro`, a sentence above the two, is no longer drawn: the founder, 25 December 2026. The server still sends it, empty.)
  if (!isThing(two) || !(two.intro === undefined || isText(two.intro)) || !isTextOrNull(two.link) || !Array.isArray(two.steps)) return false;
  const screens = ["profile", "accounts", "calendar"];
  if (!two.steps.every((step) => isThing(step) && (step.key === "page" || step.key === "accept") && typeof step.done === "boolean" && isText(step.line) && isTextOrNull(step.note) && Array.isArray(step.missing) && step.missing.every((what) => screens.includes(what as string)))) return false;
  return isIdNeeded(two.idNeeded) && (two.accept === null || isAcceptSetup(two.accept));
}

/** The three large steps (plans/180-three-large-steps.md): her account, her page, what she needs to accept, in that order. */
function isThreeSteps(three: unknown): boolean {
  const keys = ["account", "page", "accept"];
  return Array.isArray(three) && three.length === keys.length && three.every((step, at) => isThing(step) && step.key === keys[at] && (step.state === "done" || step.state === "now" || step.state === "later") && isText(step.name) && isText(step.says));
}

/**
 * What the server said of the address typed into "Handle": "Free" or "Taken", with the word to show. Null for
 * nothing to say, and for an answer that is not understood (a help only: applying checks the address again).
 */
export function addressStandOf(value: unknown): { stand: "free" | "taken"; said: string } | null {
  if (!isThing(value) || (value.stand !== "free" && value.stand !== "taken") || !isText(value.said) || value.said.trim() === "") return null;
  return { stand: value.stand, said: value.said };
}

/** Whether what is typed is long enough to be an address: a shorter one is not asked about. (`min` from a server that sends none: three, the rule since the first day.) */
export const worthAskingAbout = (handle: string, min: unknown): boolean => handle.trim().length >= (typeof min === "number" && min > 0 ? min : 3);

export function isHosting(value: unknown): value is AppHosting {
  if (!isThing(value) || !isTextOrNull(value.paused)) return false;
  // (The box of a host who is not taking calls came with plans/99: a server from before it sends none.)
  if (!isCallsPauseOrNone(value.callsPause)) return false;
  // (The box of a host who is on hold came with plans/179: the same.)
  if (!isHoldOrNone(value.hold)) return false;
  const { start, agreements, coming, box, seller, profile, form, rules, accounts, photo } = value;
  if (accounts !== null && !isAccounts(accounts)) return false;
  if (photo !== null && !isPhoto(photo)) return false;
  if (start !== null) {
    if (!isThing(start) || !isText(start.title) || !isText(start.intro) || !isText(start.onWebsite) || !Array.isArray(start.steps)) return false;
    if (!start.steps.every((step) => isThing(step) && isText(step.key) && typeof step.done === "boolean" && isText(step.words) && isTextOrNull(step.note) && (step.where === null || step.where === "profile" || step.where === "identity" || step.where === "accounts" || step.where === "payouts" || step.where === "calendar" || step.where === "website"))) return false;
  }
  // "Getting started" in two steps (plans/176): a server from before it sends none, and the six steps are drawn.
  if (start !== null && start.two !== undefined && !isTwoSteps(start.two)) return false;
  // The three large steps (plans/180): a server from before them sends none, and the two lines are drawn.
  if (start !== null && start.three !== undefined && !isThreeSteps(start.three)) return false;
  if (!Array.isArray(agreements) || !agreements.every((one) => isThing(one) && isText(one.name) && isText(one.title) && isText(one.version) && isText(one.href))) return false;
  if (!Array.isArray(coming) || !coming.every((one) => isThing(one) && isText(one.version) && isText(one.words) && isText(one.link) && isText(one.href))) return false;
  if (box !== null && !(isThing(box) && isText(box.title) && isText(box.words))) return false;
  if (!isThing(seller) || !isText(seller.question) || !isChoices(seller.choices) || !isText(seller.hint) || !isTextOrNull(seller.chosen)) return false;
  // (The small "i" beside the question came on 27 December 2026: a server from before it sends none.)
  if (seller.about !== undefined && !(isThing(seller.about) && isText(seller.about.label) && Array.isArray(seller.about.lines) && seller.about.lines.every(isText))) return false;
  if (profile !== null) {
    if (!isThing(profile) || !isText(profile.status) || !isText(profile.words) || !isTextOrNull(profile.reason) || !isTextOrNull(profile.page) || !isTextOrAbsent(profile.shareUrl)) return false;
    if (!isCountryChange(profile.countryChange) || !(profile.countryFixed === undefined || isText(profile.countryFixed)) || !isMove(profile.move)) return false;
    if (!isText(profile.handle) || !isText(profile.country) || !isTextOrAbsent(profile.summary) || !isText(profile.displayName) || !isText(profile.about) || !isTexts(profile.languages) || !isTexts(profile.languageNames) || typeof profile.hidden !== "boolean" || !isText(profile.hide)) return false;
    // (The bar "Public | Unlisted | Hidden" came on 28 December 2026: a server from before it sends none, and the one button stays.)
    const { visibility } = profile;
    if (visibility !== undefined && !(isThing(visibility) && isText(visibility.label) && isText(visibility.chosen) && isText(visibility.save) && isText(visibility.stands) && isText(visibility.change) && isChoices(visibility.choices) && visibility.choices.every((one) => isText((one as { line?: unknown }).line)) && visibility.choices.length > 1 && visibility.choices.some((one) => one.value === visibility.chosen))) return false;
  }
  if (!isThing(form) || !isText(form.intro) || !isText(form.tick) || !isText(form.forGood) || !isChoices(form.countries) || !isTextsByKeyOrAbsent(form.countryFees) || !isFeeLinesOrAbsent(form.feeLines) || !isText(form.countryHint) || !isTextOrAbsent(form.countryStart) || !(form.countryStartNote === undefined || isText(form.countryStartNote)) || !isChoices(form.languages) || !isLimit(form.languagesMost) || !isText(form.languagesNone)) return false;
  if (!isThing(form.name) || !isLimit(form.name.max) || !isText(form.name.hint) || !isText(form.name.start) || !isThing(form.handle) || !isLimit(form.handle.max) || !isText(form.handle.hint) || !isThing(form.about) || !isLimit(form.about.max)) return false;
  if (!isThing(form.price) || !isText(form.price.label) || !isText(form.price.start) || !isTexts(form.price.notes)) return false;
  if (form.price.line !== undefined && form.price.line !== null && !isFeeLinesOrAbsent({ own: form.price.line })) return false;
  // What stands under the field while she types (plans/194, part 2): the four sentences, and the limits by money. A server from before sends neither.
  if (form.price.box !== undefined && !(isThing(form.price.box) && isText(form.price.box.perMinute) && isText(form.price.box.takenAs) && isText(form.price.box.atLeast) && isText(form.price.box.upTo))) return false;
  if (form.price.limits !== undefined && !isPriceLimits(form.price.limits)) return false;
  // The money of her price (plans/182, part 4): a server from before it sends none.
  const money = form.price.money;
  if (money !== undefined && !(isThing(money) && isText(money.currency) && isChoices(money.choices) && isThing(money.byCountry) && Object.values(money.byCountry).every(isChoices) && isThing(money.labels) && Object.values(money.labels).every(isText) && isThing(money.countryFees) && Object.values(money.countryFees).every(isText) && isFeeLinesOrAbsent(money.feeLines) && (money.signs === undefined || (isThing(money.signs) && Object.values(money.signs).every(isText))) && (money.own === undefined || (isThing(money.own) && Object.values(money.own).every(isText))))) return false;
  if (!isThing(rules) || !isThing(rules.cancel) || !isThing(rules.verified)) return false;
  const { cancel, verified } = rules;
  if (!isText(cancel.title) || !isText(cancel.intro) || !isText(cancel.save) || !isLimit(cancel.chosen) || !Array.isArray(cancel.choices) || !cancel.choices.every((one) => isThing(one) && isLimit(one.minutes) && isText(one.label))) return false;
  // (`hint` is no longer read: nothing stands under the tick since 31 December 2026.)
  return isText(verified.title) && isText(verified.label) && typeof verified.on === "boolean";
}

/** What the form holds while it is being filled in. Everything as typed: the server tidies and judges it. */
/**
 * Whether the two answers to "business or private" stand beside each other, as the website draws them: only when
 * there are exactly two, both are short, and the phone has room for them. A server from before sends long ones,
 * another language may have long words, a small phone is narrow and large text is wide: then they stand under
 * each other, each on a row of its own. `room`: the screen's width in points and how much larger than usual the
 * person has set their text (1 is usual).
 */
export const besideEachOther = (choices: readonly { label: string }[], room: { width: number; fontScale: number }): boolean =>
  choices.length === 2 && choices.every((one) => one.label.trim().length <= BESIDE_AT_MOST) && room.width / Math.max(room.fontScale, 1) >= BESIDE_FROM_WIDTH;
const BESIDE_AT_MOST = 16;
/** The narrowest screen, at usual text, on which "As a business" still stands on one line in its half. */
const BESIDE_FROM_WIDTH = 360;

export type ProfileForm = { displayName: string; handle: string; about: string; price: string; /** The money the price field is in (plans/182, part 4): it is sent with the price. Null with a server from before that plan, and then nothing about it is sent. */ priceCurrency: string | null; country: string; languages: string[]; /** Her call lengths while she applies, one text per box (plans/198-call-lengths-on-my-price.md). Not there until she changes a box: the server's 15, 30 and 60 stand in the boxes then, and the screen sends those (`applyLengthsOf`). Never sent with a server that sent no rows. */ lengths?: string[]; sellerKind: string | null; agreed: boolean };

/**
 * The money the price field is in (plans/182, part 4). She is never asked for one (the founder, 28 December 2026:
 * "do native currency only"): a host's is the money her price is in; for someone who applies it is the money of
 * the country that is picked, where the server names one, and US dollars otherwise. Null with a server from before
 * plan 182, which knows no money: nothing is sent then.
 */
export function moneyStartOf(hosting: AppHosting, country: string): string | null {
  const money = hosting.form.price.money;
  if (!money) return null;
  if (hosting.profile) return money.currency;
  return money.own && Object.hasOwn(money.own, country) ? money.own[country] : "usd";
}

/**
 * The price of a form that is kept while the answer is read anew: what she typed. Unless the money of her saved
 * price changed on the server meanwhile (a change of country wrote a new price in US dollars, plans/182, part 11):
 * then the field starts from the price on file, never the old number under the new money.
 */
export function priceKeptOf(before: AppHosting | null, fresh: AppHosting, typed: ProfileForm["price"]): ProfileForm["price"] {
  const money = (hosting: AppHosting) => hosting.form.price.money?.currency ?? "usd";
  return before !== null && money(before) !== money(fresh) ? fresh.form.price.start : typed;
}

/**
 * The price of someone who applies, when the money of the field may have changed (another country picked, or the
 * answer read anew after the founder's switch changed): what she typed while the money is the same, and nothing
 * under another money. A number belongs to the money she typed it in (plans/182, rule 2: US$40 never silently
 * becomes A$40), so she types her price again.
 */
export const priceInMoney = (typed: ProfileForm["price"], was: string | null, now: string | null): ProfileForm["price"] => (was === now ? typed : "");

/** The price field's label in the money the field is in; the server's one label where it names no money. */
export const priceLabelOf = (hosting: AppHosting, priceCurrency: string | null): string => (priceCurrency && hosting.form.price.money?.labels[priceCurrency]) || hosting.form.price.label;

/**
 * The mark inside the price field, before the number ("$", "A$"; the founder, 28 December 2026): of the money that
 * the field is in. None with a server from before it.
 */
export function priceSignOf(hosting: AppHosting, priceCurrency: string | null): string {
  const money = hosting.form.price.money;
  const of = priceCurrency ?? money?.currency ?? "";
  return money?.signs && Object.hasOwn(money.signs, of) ? money.signs[of] : "";
}

/** The note under the country that is picked: its own money's note where the price is in that money, otherwise the country's usual one. */
export function countryNoteOf(hosting: AppHosting, country: string, priceCurrency: string | null): string | null {
  if (country === "") return null;
  // In her own money nothing is converted: the usual note, which names the currency Stripe converts into, is not hers.
  if (priceCurrency && priceCurrency !== "usd") return pick(hosting.form.price.money?.countryFees, country) ?? null;
  return pick(hosting.form.countryFees, country) ?? null;
}

const pick = <Value>(byCountry: Record<string, Value> | undefined, country: string): Value | undefined => (byCountry && Object.hasOwn(byCountry, country) ? byCountry[country] : undefined);

/**
 * The ONE line under the price field of someone who applies: what she gets of the price she typed, and the two
 * cuts that explain it, for the country she picked and the money her price is in. Null while no price stands in the
 * field (the founder, 29 December 2026), for a country with no line, and with a server from before it.
 */
export function feeLineOf(hosting: AppHosting, country: string, priceCurrency: string | null, typed: string): string | null {
  const lines = priceCurrency && priceCurrency !== "usd" ? hosting.form.price.money?.feeLines : hosting.form.feeLines;
  return feeLineTyped(pick(lines, country), typed);
}

/**
 * The same for a host who already has a price: her own line, for what stands in the field now. And her notes
 * without the one that says the same for her saved price (a server sends both, for an app from before).
 */
/**
 * What stands under the price field for what she typed, her price per hour (plans/194, part 2): "$1.67 per minute",
 * "Taken as $100.00 per hour." for a price that cannot be divided by four, or one red line for a price that is too
 * low or too high, in place of everything else under the field. Nothing with a server from before it.
 */
export function priceBoxOf(hosting: AppHosting, priceCurrency: string | null, typed: string): PriceBoxRead {
  const { box, limits, money } = hosting.form.price;
  const currency = priceCurrency ?? money?.currency ?? "usd";
  return priceBoxRead(box, typed, currency, limits && Object.hasOwn(limits, currency) ? limits[currency] : undefined);
}
/** The same under the price field of a change of country, for the money the new country brings. Nothing where no price is asked. */
export function movePriceBoxOf(hosting: AppHosting, country: string, typed: string): PriceBoxRead {
  const price = hosting.profile?.countryChange?.price;
  const currency = price?.byCountry && Object.hasOwn(price.byCountry, country) ? (price.byCountry[country].currency ?? null) : null;
  if (!asksPriceFor(hosting, country) || currency === null) return priceBoxRead(null, typed, "usd");
  return priceBoxRead(hosting.form.price.box, typed, currency, price?.limits && Object.hasOwn(price.limits, currency) ? price.limits[currency] : undefined);
}
export function ownFeeLineOf(hosting: AppHosting, typed: string): string | null {
  return feeLineTyped(hosting.form.price.line, typed);
}
export function priceNotesOf(hosting: AppHosting): string[] {
  const { line, notes, start } = hosting.form.price;
  const saved = feeLineTyped(line, start);
  return saved === null ? notes : notes.filter((note) => note !== saved);
}

/** The same on the card where a host changes her country: for the new price where one is asked, otherwise for the price she has. */
export function moveFeeLineOf(hosting: AppHosting, country: string, typed: string): string | null {
  const change = hosting.profile?.countryChange;
  return feeLineTyped(pick(change?.feeLines, country), asksPriceFor(hosting, country) ? typed : (change?.priceNow ?? ""));
}

/**
 * The country the form shows first for someone who applies: the server's guess of her own country, if it is one of
 * the list. Nothing for a host (her country is on her profile and is not sent with "Save profile").
 */
export function countryStartOf(hosting: AppHosting): string {
  const start = hosting.profile ? null : hosting.form.countryStart;
  return start && hosting.form.countries.some((one) => one.value === start) ? start : "";
}

/**
 * The form as it starts: for someone who applies, her name and a free address made from it (plans/181; a server
 * from before it sends none, and the field starts empty); the profile as it stands for a host.
 */
export function startOf(hosting: AppHosting): ProfileForm {
  const { profile, form, seller } = hosting;
  return { displayName: form.name.start, handle: profile ? "" : typeof form.handle.start === "string" ? form.handle.start : "", about: profile?.about ?? "", price: form.price.start, priceCurrency: moneyStartOf(hosting, countryStartOf(hosting)), country: countryStartOf(hosting), languages: profile?.languages ?? [], sellerKind: seller.chosen, agreed: false };
}

/**
 * Where "Continue" leads someone who has just made her profile (plans/181-steps-on-their-own-pages.md): to her
 * hours while her page lacks them, then to her accounts while it lacks one. (Her hours right after her price, the
 * founder, 27 December 2026; before that her accounts came first.) Asked on her profile screen and again on her
 * hours screen: there, "/hosting/calendar" means her hours are missing after all (taken away elsewhere), so she
 * stays (Astra's check). Null: nothing more here, back to the Hosting screen, where the button of step 3 stands.
 * (A server from before the two steps of plans/176 says nothing about what is missing: back to the Hosting screen.)
 */
export function guidedAfter(hosting: AppHosting): "/hosting/accounts" | "/hosting/calendar" | null {
  const missing = hosting.start?.two?.steps.find((one) => one.key === "page")?.missing ?? [];
  if (missing.includes("calendar")) return "/hosting/calendar";
  return missing.includes("accounts") && hosting.accounts ? "/hosting/accounts" : null;
}

/**
 * What the Hosting screen's one green button leads to while her page lacks something: her profile, then her hours,
 * then an account, whatever order the server names them in (a server from before 27 December 2026 names her
 * accounts first; Astra's check). An account only where there is an accounts part to open. Null: nothing to open.
 */
/**
 * Where the guided way ends: on "My page is ready:" when her page is open to everyone (the server then sends its
 * address to share), and on the Hosting screen when it is not yet.
 */
export function guidedEnd(hosting: AppHosting): "/hosting/live" | "/hosting" {
  return hosting.profile?.shareUrl ? "/hosting/live" : "/hosting";
}
export function firstMissing(missing: readonly string[], hasAccounts: boolean): "profile" | "calendar" | "accounts" | null {
  return (["profile", "calendar", "accounts"] as const).find((what) => missing.includes(what) && (what !== "accounts" || hasAccounts)) ?? null;
}

/** A language ticked or unticked. Past the most the server allows, a further tick does nothing: the server would refuse it. */
export function tickLanguage(chosen: readonly string[], code: string, most: number): string[] {
  if (chosen.includes(code)) return chosen.filter((one) => one !== code);
  return chosen.length >= most ? [...chosen] : [...chosen, code];
}

/** The documents the app showed, as they go back with a tick: each one's name and version, and nothing else. */
export const shownOf = (agreements: readonly AppAgreement[]) => agreements.map(({ name, version }) => ({ name, version }));

/** What "Create my host profile" sends. The tick decides whether any version goes along. */
/**
 * The rows of her call lengths under her price while she applies (plans/198-call-lengths-on-my-price.md): what the
 * server sent for them, with the price she is typing (none while it is wrong or missing) and its money, and the
 * boxes as they stand: hers once she changed one, the server's 15, 30 and 60 until then. Null for a host, and with a
 * server that sends no rows.
 */
export function applyLengthsOf(hosting: AppHosting, form: Pick<ProfileForm, "price" | "priceCurrency" | "lengths">, priceWrong: boolean) {
  const rows = hosting.profile === null ? hosting.form.lengths : undefined;
  if (!rows) return null;
  return {
    said: { ...rows, pricePer15Cents: priceWrong ? null : typedPer15Cents(form.price), currency: form.priceCurrency ?? hosting.form.price.money?.currency ?? "usd" },
    rows: form.lengths ?? rows.offered.map(String),
  };
}

/**
 * Her call lengths as they are sent (plans/198): the boxes that hold something, as numbers. An empty list when she
 * cleared every box, which the server refuses with its own sentence; the boxes take digits only.
 */
export const lengthsSent = (rows: readonly string[]): number[] => rows.filter((row) => row !== "").map(Number);

export function applyBody(form: ProfileForm, agreements: readonly AppAgreement[]): Record<string, unknown> {
  return { displayName: form.displayName, handle: form.handle, about: form.about, price: form.price, ...(form.priceCurrency ? { priceCurrency: form.priceCurrency } : {}), country: form.country, languages: form.languages, ...(form.lengths ? { lengths: lengthsSent(form.lengths) } : {}), sellerKind: form.sellerKind ?? undefined, agreed: form.agreed, agreements: form.agreed ? shownOf(agreements) : [] };
}

/** What "Save profile" sends: never the handle, which cannot be changed, or the country, which is changed on the website (plan 83). */
export function changeBody(form: ProfileForm): Record<string, unknown> {
  return { displayName: form.displayName, about: form.about, price: form.price, ...(form.priceCurrency ? { priceCurrency: form.priceCurrency } : {}), languages: form.languages, sellerKind: form.sellerKind ?? undefined };
}

/** The words beside the agreement's tick: the server's own start, then each document by its title. */
export const tickWords = (start: string, agreements: readonly AppAgreement[]) => `${start} ${agreements.map((one) => one.title).join(", ")}.`;

// ---------------------------------------------------------------------------
// Sending a picture (third piece)
// ---------------------------------------------------------------------------

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** A picture's bytes from the text the phone's picture chooser hands over (base64). Null for text that is none. */
export function bytesOf(base64: string): Uint8Array | null {
  const text = base64.replace(/[\r\n]/g, "");
  if (text.length === 0 || text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
  const padding = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0;
  const bytes = new Uint8Array((text.length / 4) * 3 - padding);
  let at = 0;
  for (let i = 0; i < text.length; i += 4) {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => (text[i + k] === "=" ? 0 : BASE64.indexOf(text[i + k])));
    const three = (a << 18) | (b << 12) | (c << 6) | d;
    if (at < bytes.length) bytes[at++] = (three >> 16) & 255;
    if (at < bytes.length) bytes[at++] = (three >> 8) & 255;
    if (at < bytes.length) bytes[at++] = three & 255;
  }
  return bytes;
}

/**
 * The file form the server's upload address takes: one file, in the field called "picture", as a
 * browser's form sends it. The picture's bytes go in exactly as the phone handed them over: the
 * app does not shrink or change a picture (the server makes its own copy, and recognises a
 * picture it has refused before by its bytes).
 */
/**
 * What kind of picture these bytes are, read from their first bytes. The phone's own word for it is
 * not relied on: an iPhone hands every chosen picture's bytes over as a JPEG and may still call
 * it by the kind the picture had before. Null for a kind not known here.
 */
export function kindOfPicture(picture: Uint8Array): string | null {
  const starts = (...bytes: number[]) => bytes.every((byte, at) => picture[at] === byte);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0x52, 0x49, 0x46, 0x46) && [0x57, 0x45, 0x42, 0x50].every((byte, at) => picture[8 + at] === byte)) return "image/webp";
  return null;
}

export function pictureForm(picture: Uint8Array, kind: string, random: () => number = Math.random): { bytes: Uint8Array; kind: string } {
  const boundary = `----connect${Array.from({ length: 24 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(random() * 36) % 36]).join("")}`;
  // (Only a plain kind goes into the form's own line; anything else is sent as "a file", and the server reads the bytes.)
  const safeKind = /^image\/[a-z0-9.+-]{1,20}$/.test(kind) ? kind : "application/octet-stream";
  const text = (words: string) => Uint8Array.from(Array.from(words, (letter) => letter.charCodeAt(0)));
  const head = text(`--${boundary}\r\nContent-Disposition: form-data; name="picture"; filename="picture"\r\nContent-Type: ${safeKind}\r\n\r\n`);
  const tail = text(`\r\n--${boundary}--\r\n`);
  const bytes = new Uint8Array(head.length + picture.length + tail.length);
  bytes.set(head, 0);
  bytes.set(picture, head.length);
  bytes.set(tail, head.length + picture.length);
  return { bytes, kind: `multipart/form-data; boundary=${boundary}` };
}

/**
 * Where the phone keeps one person's yes to having their photo checked by the companies the server
 * names. The phone's store only takes plain names, so the person's own id is also what is kept
 * there, whole: a yes counts only for the very person it names (`saidYes`).
 */
export const consentKey = (userId: string) => `connect.photo-yes.${userId.replace(/[^A-Za-z0-9._-]/g, "_")}`;
export const saidYes = (kept: string | null, userId: string) => kept !== null && kept !== "" && kept === userId;

// ---------------------------------------------------------------------------
// The payout account at Stripe (plans/45-phone-apps/14b-outside-pages.md)
// ---------------------------------------------------------------------------

/** Whether the server's answer about the payout account is whole. */
export function isPayouts(value: unknown): value is AppHostingPayouts {
  if (!isThing(value) || !isText(value.title) || !isText(value.words) || value.words === "" || !isTextOrNull(value.lastKnown) || !isTextOrNull(value.paused) || !isTextOrNull(value.button)) return false;
  // The accounts a host had before she moved to another country: absent from a server older than that.
  return value.earlier === undefined || (Array.isArray(value.earlier) && value.earlier.every((one) => isThing(one) && isText(one.id) && isText(one.words) && isText(one.button)));
}

/**
 * Whether an address is TikTok's own sign-in page: the only page the app opens for "Use my TikTok photo", whatever
 * the server's answer says. Locked (`https`), on TikTok's own name, with no name and password in it.
 */
export function isTikTokSignInPage(address: unknown): address is string {
  if (!isText(address)) return false;
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname === "www.tiktok.com" && url.pathname.startsWith("/v2/auth/authorize") && url.username === "" && url.password === "" && url.port === "";
  } catch {
    return false;
  }
}

/** The answer to "Use my TikTok photo": TikTok's page and the try to ask about afterwards, or one sentence. */
export function tikTokStart(data: unknown): { url: string; tryId: string } | { said: string } | null {
  if (!isThing(data)) return null;
  if (isTikTokSignInPage(data.url) && isText(data.tryId)) return { url: data.url, tryId: data.tryId };
  return isText(data.said) ? { said: data.said } : null;
}

/**
 * Whether a link into the app is the way back from Stripe's ID check that the one button "Confirm my ID and set up
 * payouts" started (plans/176-two-steps-to-start.md, part 3): `<scheme>://stay`, the fixed link of the website's
 * page /identity/done/stay. It opens no screen: the app stays where the button was pressed, which goes on to
 * Stripe's payout form. It carries nothing, and nothing is read from it.
 */
export function isStayReturn(scheme: string, url: string | null | undefined): boolean {
  if (typeof url !== "string" || !/^[a-z][a-z0-9+.-]*$/.test(scheme)) return false;
  const rest = url.startsWith(`${scheme}://stay`) ? url.slice(`${scheme}://stay`.length) : null;
  return rest !== null && (rest === "" || rest.startsWith("?") || rest.startsWith("/") || rest.startsWith("#"));
}

/**
 * Whether an address is Stripe's own page for setting up a payout account: the only page the app
 * opens for it, whatever the server's answer says. Locked (`https`), on Stripe's own name for
 * these pages, with no name and password in it.
 */
export function isStripePayoutPage(address: unknown): address is string {
  if (!isText(address)) return false;
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname === "connect.stripe.com" && url.username === "" && url.password === "" && url.port === "";
  } catch {
    return false;
  }
}
