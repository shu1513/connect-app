"use client";

import { AboutPop } from "@/components/about-pop";
import { type FormEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { CountryField } from "@/app/host/country-field";
import { PriceField } from "@/components/price-field";
import { CallLengthsField } from "@/components/call-lengths-field";
import type { HoursWords } from "@/lib/home/hours-words";
import type { LENGTH_WORDS } from "@/lib/home/length-words";
import type { FeeLine } from "@/lib/home/fee-line";
import type { PriceBoxLines } from "@/lib/home/price-box";
import { warm } from "@/components/warm-ui";
import { addressStand, checkFirstPart, createFromStart, saveFromStart } from "./actions";

/** What the two screens say, in the reader's language: handed in by the page, nothing a person reads is written here. */
export type ProfileScreensSaid = {
  profileTitle: string;
  priceTitle: string;
  name: string;
  address: string;
  /** Beside the address, while she types: one word each. */
  addressFree: string;
  addressTaken: string;
  about: string;
  languages: string;
  languagesChoose: string;
  countryAsk: string;
  countryChoose: string;
  sellerQuestion: string;
  sellerPrivate: string;
  sellerBusiness: string;
  /** The small "i" beside the question: its name for a screen reader, the lines it opens, and the word for its ✕. */
  sellerAbout: { label: string; lines: ReadonlyArray<string>; close: string };
  /** Her call lengths under her price (plans/198-call-lengths-on-my-price.md): the words of her hours page's own rows. */
  lengths: Pick<HoursWords, "lengthsLabel" | "lengthsMinutes" | "lengthsMinutesWord" | "addLength" | "removeLength">;
  goOn: string;
  back: string;
  wentWrong: string;
};

/** What the fields hold. */
export type ProfileValues = { displayName: string; handle: string; about: string; languages: string[]; price: string; /** The money of her price (plans/182): the money of the country that is picked, "usd" where it has none of its own. */ priceCurrency: string; country: string; sellerKind: string; /** Her call lengths as the boxes hold them, one text per box (plans/198): what she typed, which may be no length yet. */ lengths: string[] };

type Part = "profile" | "price";
/** (`lengths` is missing in what a tab kept before plans/198: the page's own are shown then.) */
type Kept = Omit<ProfileValues, "lengths"> & { lengths?: string[]; part: Part };

const never = () => () => {};
const text = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * What this browser tab kept of a form that was not sent yet. Null when there is nothing, or nothing that can be
 * read. Read from the tab once and remembered (React asks for it again and again, and must be given the same
 * thing each time); what the form writes or removes afterwards is remembered here too, so that coming back to the
 * page without loading it anew shows the newest answers, not the first ones.
 */
let read: { key: string; kept: Kept | null } | null = null;
function keptIn(key: string): Kept | null {
  if (read?.key === key) return read.kept;
  let kept: Kept | null = null;
  try {
    const raw = window.sessionStorage.getItem(key);
    const sent: unknown = raw ? JSON.parse(raw) : null;
    if (sent && typeof sent === "object") {
      const was = sent as Record<string, unknown>;
      kept = {
        displayName: text(was.displayName),
        handle: text(was.handle),
        about: text(was.about),
        languages: Array.isArray(was.languages) ? was.languages.filter((one): one is string => typeof one === "string") : [],
        price: text(was.price),
        priceCurrency: text(was.priceCurrency) || "usd",
        country: text(was.country),
        sellerKind: text(was.sellerKind),
        ...(Array.isArray(was.lengths) ? { lengths: was.lengths.filter((one): one is string => typeof one === "string") } : {}),
        part: was.part === "price" ? "price" : "profile",
      };
    }
  } catch {
    // A browser that keeps nothing, or something that is not ours: the form starts as the page gave it.
  }
  read = { key, kept };
  return kept;
}

/**
 * "Set up my profile" and "My price" on `/start` (plans/181-steps-on-their-own-pages.md): one form, shown one part
 * at a time, so that "Back" keeps what she typed and nothing is stored on the server before her profile is made.
 * "Continue" on the first part asks the server whether that part is fine (an address someone else has is said
 * there, under its field); "Continue" on the second sends the whole form.
 *
 * Whether the address in the field can still be had stands inside the field, at its end, as one word ("Free" or
 * "Taken"): asked a moment after she stops typing, and once for the address the field starts with (the founder,
 * 27 December 2026). It is a help only: "Continue" asks again, and so does the step that makes her profile.
 *
 * `made`: her profile exists already (she came back with "Back"). The form then saves her changes; her page's
 * address and her country are not fields any more.
 *
 * What she typed is also kept in this browser tab until the form went through, so a refused form, or a reload,
 * does not empty it. Without the page's script both parts stand under each other and the form is sent as a whole.
 *
 * `children`: what stands above the second part's button: the Host Agreement, and for someone who connected
 * accounts before, the line that they will show on her page.
 */
/** Her profile is made (or she is a host already): nothing of the form is kept in this tab any more. On every screen of `/start`. */
export function ForgetStartDraft({ owner }: { owner: string }) {
  useEffect(() => {
    const key = `start-profile-2:${owner}`;
    read = { key, kept: null };
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Nothing was kept.
    }
  }, [owner]);
  return null;
}

export function ProfileScreens(props: {
  said: ProfileScreensSaid;
  start: ProfileValues;
  /** The part to open on. */
  part: Part;
  /** Open on `part` whatever the tab kept: a form that was refused comes back on the part with the field to put right. */
  forced?: boolean;
  made: boolean;
  /** Whose form this is: what the tab keeps is kept under it, so it is never shown to another account. */
  owner: string;
  /** "creatorblvd.com/@": what stands before the field of her page's address. */
  addressStart: string;
  limits: { nameMin: number; nameMax: number; aboutMax: number; handleMin: number; handleMax: number; languagesMost: number };
  /**
   * The money of her price (plans/182, part 4): the money by the country she picks (a country that is not in it
   * is US dollars), the label and the limits by money, and the line under her price for a price in her own money.
   */
  money: { byCountry: Record<string, string>; labels: Record<string, string>; limits: Record<string, { min: number; max: number }>; feeLines: Record<string, FeeLine>; box: PriceBoxLines };
  languageList: readonly { code: string; name: string }[];
  countries: readonly { code: string; name: string }[];
  /** Under her country, for a price in US dollars abroad: the currency she is paid in. */
  countryFees: Record<string, string>;
  /** The one line under her price, by country, for a price in US dollars: what she gets of what she typed, and the two cuts. */
  feeLines: Record<string, FeeLine>;
  /** The area "lengths", for a length written in words under its box. */
  lengthWords: typeof LENGTH_WORDS;
  children?: ReactNode;
}) {
  // ("-2": the price in a kept form is per hour since plans/194, part 2. A form kept before that, with a price for 15 minutes, is not read back.)
  const key = `start-profile-2:${props.owner}`;
  // Only a form for a profile that is not made yet is kept, and only such a one is read back.
  const read = useSyncExternalStore(never, () => (props.made ? null : keptIn(key)), () => null);
  // A country this tab kept that is no longer on the list (the founder closed its switch in between) is not kept: the
  // list would show another country while the money and the line under the price were still the old one's.
  const kept = read && !props.countries.some((country) => country.code === read.country) ? { ...read, country: props.start.country } : read;
  // (Drawn anew once what the tab kept is known, and for another account: the fields start with what is theirs.)
  return <Screens key={`${props.owner}:${kept ? "kept" : "given"}`} {...props} start={kept ? { ...kept, lengths: kept.lengths ?? props.start.lengths } : props.start} part={props.forced ? props.part : (kept?.part ?? props.part)} storeKey={key} />;
}

function Screens({ said, start, part: firstPart, made, owner, addressStart, limits, money, languageList, countries, countryFees, feeLines, lengthWords, children, storeKey }: Parameters<typeof ProfileScreens>[0] & { storeKey: string }) {
  /** False until the page's script runs: until then both parts show, and the form is sent as a whole. */
  const scripted = useSyncExternalStore(never, () => true, () => false);
  const [part, setPart] = useState<Part>(firstPart);
  /** Names the two choices "As an individual (most common)" / "As a business" by their question. */
  const sellerAsked = useId();
  const [languages, setLanguages] = useState<string[]>(start.languages);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // The money of her price follows the country she picks, by itself: she is never asked for one (the founder, 28
  // December 2026). A host there is keeps the money her price is in.
  const moneyOf = (code: string) => (Object.hasOwn(money.byCountry, code) ? money.byCountry[code] : "usd");
  const firstMoney = made ? start.priceCurrency : moneyOf(start.country);
  const [currency, setCurrency] = useState(firstMoney);
  // A number belongs to the money she typed it in (plans/182, rule 2: US$40 never silently becomes A$40). When
  // another country brings another money, the field is drawn anew and empty, and she types her price in it. The
  // same for a number this tab kept under another money than its country has now (the founder's switch changed
  // in between).
  // Once the money has changed, the price the form started with is not put back either, also on the way back
  // to the first money: every change of money leaves the field empty (CodeRabbit's review).
  const [moneyChanged, setMoneyChanged] = useState(false);
  const priceShown = !moneyChanged && start.priceCurrency === firstMoney ? start.price : "";
  // (What the tab keeps reads the money from here, not from the form: the form's own change is told to `keep`
  // before the field is drawn anew for another country.)
  const moneyNow = useRef(currency);
  // Her call lengths as the boxes hold them: the rows are drawn anew with the price field when another country
  // brings another money, and start again with these.
  const [lengthRows, setLengthRows] = useState(start.lengths);
  // The country she is in: the line under her price is her country's.
  const [country, setCountry] = useState(start.country);
  const linesNow = currency === "usd" ? feeLines : money.feeLines;
  function pickCountry(code: string) {
    setCountry(code);
    if (moneyOf(code) !== moneyNow.current) setMoneyChanged(true);
    moneyNow.current = moneyOf(code);
    setCurrency(moneyNow.current);
  }
  const form = useRef<HTMLFormElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** Whether the address in the field can still be had, as the server last said for what is typed now. Null: nothing to say. */
  const [stand, setStand] = useState<"free" | "taken" | null>(null);
  /** Counts what was typed: an answer for an address she has typed over since is not shown. */
  const typedCount = useRef(0);
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The room kept for the word inside the field is the word's own width, as for "Show" in a password field.
  const standWord = useRef<HTMLSpanElement>(null);
  const [standRoom, setStandRoom] = useState(0);
  // (Measured again when the first part comes back into sight: while it is hidden the word has no width.)
  useLayoutEffect(() => {
    setStandRoom(stand ? (standWord.current?.offsetWidth ?? 0) : 0);
  }, [stand, part, said.addressFree, said.addressTaken]);
  const handleField = useRef<HTMLInputElement>(null);
  /** What was said of the address no longer holds, and an answer still on its way is not shown. */
  function dropStand() {
    typedCount.current += 1;
    if (waiting.current) clearTimeout(waiting.current);
    waiting.current = null;
    setStand(null);
  }

  /** Asks whether an address is free, `after` that many milliseconds without another letter. One too short to be an address is not asked about. */
  function askStand(handle: string, after: number) {
    const mine = ++typedCount.current;
    if (waiting.current) clearTimeout(waiting.current);
    waiting.current = null;
    if (made || handle.trim().length < limits.handleMin) return;
    waiting.current = setTimeout(() => {
      // An answer that failed says nothing: "Continue" asks again.
      void addressStand({ owner, handle }).then(
        // Shown only for what stands in the field now: not for an address typed over since, nor for one she typed
        // before this page had come alive.
        (answer) => (mine === typedCount.current && handleField.current?.value === handle ? setStand(answer === "free" || answer === "taken" ? answer : null) : undefined),
        () => undefined,
      );
    }, after);
  }
  // The address the field starts with (made from her name, or what this tab kept) is asked about once, at once.
  const startHandle = useRef(start.handle);
  const askFirst = useRef(askStand);
  useEffect(() => {
    // (What stands in the field, which on a slow page she may have typed over already.)
    askFirst.current(handleField.current?.value ?? startHandle.current, 0);
    const count = typedCount;
    return () => {
      count.current += 1;
      if (waiting.current) clearTimeout(waiting.current);
    };
  }, []);

  /** `rows`: her call lengths, where a row was added or taken away (the form does not hold the new rows yet); otherwise they are read from the form. */
  function keep(next: Part = part, rows?: string[]) {
    if (made || !form.current) return;
    // (The price is kept only while the field on the page is the one of the money that is kept with it: right
    // after another country brought another money, the field still holds the old number until it is drawn anew.)
    const sent = new FormData(form.current);
    const kept: Kept = { displayName: text(sent.get("displayName")), handle: text(sent.get("handle")), about: text(sent.get("about")), languages: sent.getAll("languages").map(text), price: moneyNow.current === currency ? text(sent.get("price")) : "", priceCurrency: moneyNow.current, country: text(sent.get("country")), sellerKind: text(sent.get("sellerKind")), lengths: rows ?? sent.getAll("length").map(text), part: next };
    read = { key: storeKey, kept };
    try {
      window.sessionStorage.setItem(storeKey, JSON.stringify(kept));
    } catch {
      // A browser that keeps nothing: the form works without it.
    }
  }

  function show(next: Part) {
    setPart(next);
    keep(next);
    // The new part's name is read out, and the page stands at its top.
    requestAnimationFrame(() => title.current?.focus());
  }

  /** The browser's own check of one part's fields (the form as a whole is not checked by the browser: a part that is not shown could not say what is wrong with it). */
  function partFine(within: HTMLDivElement | null): boolean {
    for (const field of within?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select") ?? []) if (!field.reportValidity()) return false;
    return true;
  }

  async function goOn() {
    if (!partFine(first.current)) return;
    setProblem(null);
    if (!made && form.current) {
      const sent = new FormData(form.current);
      // An address typed over while the answer is on its way was not the one checked: she presses "Continue" again.
      const typedBefore = typedCount.current;
      setAsking(true);
      // The answer is a sentence in her language, or nothing: the first part is fine.
      const wrong = await checkFirstPart({ owner, handle: text(sent.get("handle")), displayName: text(sent.get("displayName")), about: text(sent.get("about")), languages: sent.getAll("languages").map(text) }).catch(() => said.wentWrong);
      setAsking(false);
      if (typedCount.current !== typedBefore) return;
      if (wrong) {
        // "Continue" has the last word: a "Free" from a moment ago does not stay beside its refusal.
        dropStand();
        return setProblem(wrong);
      }
    }
    show("price");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // On the first part every way of sending the form (its button, Enter in a field) is "Continue".
    if (part === "profile") {
      event.preventDefault();
      void goOn();
    } else if (!partFine(second.current)) event.preventDefault();
  }

  const hide = (which: Part) => (scripted && part !== which ? { display: "none" } : undefined);
  const chosen = languageList.filter((one) => languages.includes(one.code));

  return (
    <form ref={form} action={made ? saveFromStart : createFromStart} onSubmit={onSubmit} onChange={() => keep()} noValidate={scripted} className="space-y-4" data-start-form={made ? "save" : "create"}>
      {scripted && part === "price" && (
        <p className="text-sm">
          <button type="button" className={warm.startBack} onClick={() => show("profile")} data-start-back="profile">
            ‹ {said.back}
          </button>
        </p>
      )}
      {/* Whose form this is: it goes back with it, so that a tab left open while someone else signed in in this browser writes nothing to that other account. */}
      <input type="hidden" name="owner" value={owner} />
      <h1 ref={title} tabIndex={-1} className={`${warm.title} outline-none`} data-start-screen={scripted ? part : "profile"}>
        {scripted && part === "price" ? said.priceTitle : said.profileTitle}
      </h1>

      <div ref={first} className="space-y-4" style={hide("profile")}>
        <label className="block text-sm">
          {said.name}
          <input dir="auto" name="displayName" type="text" defaultValue={start.displayName} required minLength={limits.nameMin} maxLength={limits.nameMax} />
        </label>
        {/* Her page's address: a field only until her profile is made. It starts with one made from her name that is free. */}
        {!made && (
          <div className="text-sm">
            <label htmlFor="start-handle">{said.address}</label>
            <div className={warm.startAddress}>
              <span dir="ltr">{addressStart}</span>
              <div dir="ltr" className={warm.startAddressField}>
                <input
                  ref={handleField}
                  id="start-handle"
                  dir="ltr"
                  name="handle"
                  type="text"
                  defaultValue={start.handle}
                  required
                  minLength={limits.handleMin}
                  maxLength={limits.handleMax}
                  pattern="[A-Za-z0-9_]+"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-describedby={problem ? "start-problem start-address-stand" : "start-address-stand"}
                  style={standRoom ? { paddingRight: standRoom } : undefined}
                  onChange={(event) => {
                    // What was said about the address she had typed before is no longer true of this one.
                    setStand(null);
                    setProblem(null);
                    askStand(event.target.value, 400);
                  }}
                />
                {/* Always there, so that a screen reader is told when the word comes. */}
                <span ref={standWord} id="start-address-stand" role="status" className={warm.startAddressStand} data-address-stand={stand ?? "none"}>
                  {stand === "free" ? said.addressFree : stand === "taken" ? said.addressTaken : ""}
                </span>
              </div>
            </div>
          </div>
        )}
        <label className="block text-sm">
          {said.about}
          <textarea dir="auto" name="about" rows={3} maxLength={limits.aboutMax} defaultValue={start.about} />
        </label>
        {/* The list folds behind one line that names what is ticked. The server checks the number: one to five. */}
        <details className={`${warm.startLanguages} text-sm`} open={chosen.length === 0} data-language-picker>
          <summary>{chosen.length > 0 ? `${said.languages}: ${chosen.map((one) => one.name).join(", ")}` : said.languagesChoose}</summary>
          <fieldset className="mt-2 grid grid-cols-2 gap-x-4">
            <legend className="sr-only">{said.languages}</legend>
            {languageList.map((one) => {
              const on = languages.includes(one.code);
              return (
                <label key={one.code} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="languages"
                    value={one.code}
                    checked={on}
                    disabled={scripted && !on && languages.length >= limits.languagesMost}
                    onChange={(event) => setLanguages((now) => (event.target.checked ? [...now, one.code] : now.filter((code) => code !== one.code)))}
                  />
                  {one.name}
                </label>
              );
            })}
          </fieldset>
        </details>
        {problem && (
          <p id="start-problem" role="alert" className="text-sm text-red-700" data-start-problem>
            {problem}
          </p>
        )}
        {scripted && (
          <button type="submit" disabled={asking} className="w-full" data-start-continue="profile">
            {said.goOn}
          </button>
        )}
      </div>

      <div ref={second} className="space-y-4" style={hide("price")}>
        {!scripted && <h2 className={warm.title}>{said.priceTitle}</h2>}
        {/* Her country first (the founder, 29 December 2026): the money of her price follows it. It is asked once: afterwards it is changed on the Hosting page (plans/83). */}
        {!made && (
          <label className="block text-sm">
            {said.countryAsk}
            <CountryField choose={said.countryChoose} countries={countries} start={start.country} fees={currency === "usd" ? countryFees : {}} className="" onPick={pickCountry} />
          </label>
        )}
        {/* Under the field, once a price stands in it: what she gets of it, and the two cuts that explain it. Between
            the per-minute line and that sentence: the call lengths she offers, each with the price of such a call
            (plans/198-call-lengths-on-my-price.md; the founder, 31 December 2026). They start with 15, 30 and 60. */}
        <PriceField
          labels={money.labels}
          currency={currency}
          price={priceShown}
          limits={money.limits}
          feeLine={Object.hasOwn(linesNow, country) ? linesNow[country] : null}
          box={money.box}
          between={(pricePer15Cents) => (
            <CallLengthsField
              saved={[]}
              typed={lengthRows}
              onRows={(rows) => {
                setLengthRows(rows);
                keep(part, rows);
              }}
              pricePer15Cents={pricePer15Cents}
              currency={currency}
              className=""
              words={said.lengths}
              lengths={lengthWords}
            />
          )}
        />
        {/* The question alone names the two choices: the "i" and its little box stand beside it, not inside a
            legend, so a screen reader never reads them as part of the question (Astra's check). (Positioned: the
            box hangs under the question, and greys out nothing.) */}
        <fieldset className="relative text-sm" aria-labelledby={sellerAsked}>
          <div className="flex w-full items-center gap-1" data-seller-question>
            <span id={sellerAsked}>{said.sellerQuestion}</span>
            <AboutPop label={said.sellerAbout.label} lines={said.sellerAbout.lines} close={said.sellerAbout.close} />
          </div>
          {/* The two choices beside each other where there is room (the founder, 27 December 2026). */}
          <div className="flex flex-wrap gap-x-6" data-seller-choices>
            <label className="mt-2 flex items-center gap-2">
              <input type="radio" name="sellerKind" value="private" required defaultChecked={start.sellerKind === "private"} />
              <span>{said.sellerPrivate}</span>
            </label>
            <label className="mt-2 flex items-center gap-2">
              <input type="radio" name="sellerKind" value="business" required defaultChecked={start.sellerKind === "business"} />
              <span>{said.sellerBusiness}</span>
            </label>
          </div>
        </fieldset>
        {children}
        <Send label={said.goOn} />
      </div>
    </form>
  );
}

/** The second part's button: it cannot be pressed twice while the form is on its way. */
function Send({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="w-full" data-start-continue="price">
      {label}
    </button>
  );
}
