import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import * as WebBrowser from "expo-web-browser";
import { AccessibilityInfo, AppState, Platform } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppChoice, AppHosting, AppHostingDone } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { useWatch } from "@/lib/here";
import { applyBody, applyLengthsOf, asksPriceFor, changeBody, countryBody, countryNoteOf, feeLineOf, moveFeeLineOf, movePriceBoxOf, ownFeeLineOf, priceBoxOf, priceNotesOf, guidedAfter, isHosting, isStripePayoutPage, moneyStartOf, priceInMoney, priceKeptOf, priceLabelOf, priceSignOf, startOf, tickLanguage, type ProfileForm, addressStandOf, worthAskingAbout } from "@/lib/hosting-rules";
import { pressParts, pressSaid, readSaid, tickSaid } from "@/lib/hosting-tick";
import { useLanguage, useWords } from "@/lib/language";
import { LengthRows } from "@/hosting/length-rows";
import { PressLine } from "@/hosting/press-line";
import { SellerChoice } from "@/hosting/seller-choice";
import { useSigns } from "@/ui/signs";
import { useOpening } from "@/lib/opening";
import { openOutside, openWebsite } from "@/lib/website";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { APP_NAME } from "../../../../src/lib/home/app-name";
import { cardRow } from "../../../../src/lib/home/host-card-words";
import { say } from "../../../../src/lib/home/say";

/**
 * The host profile's form (plans/45-phone-apps/14-becoming-a-host.md): applying to host, and
 * changing a profile there is. One form for both; what it asks, allows and says is the server's.
 *
 * Applying asks once more before it sends, because the handle cannot be changed afterwards, and the
 * country only until the first request or booking (plan 83). Until then a host changes a wrong country
 * here, in a card of its own, with one more question before it is sent. After that the same card starts a move
 * to another country: Stripe's form for a second payout account opens in the phone's browser sheet, and nothing
 * changes until Stripe has checked it (plans/83, part 2). The Host Agreement is opened on the website, in the phone's browser, and the name
 * and version the server gave go back with the tick. If the server says that the documents have
 * changed, they are read again and the tick is cleared.
 *
 * While someone applying types her handle, one word stands inside the field, at its end: "Free" or "Taken" (the
 * founder, 27 December 2026). The server is asked a moment after she stops typing, and once for the handle the
 * field starts with; the word is the server's. A help only: applying checks the handle again.
 */
export default function HostProfileScreen() {
  const signs = useSigns();
  const { refresh: askOpening } = useOpening();
  // What this screen says by itself about her profile, in the reader's language (plans/171, piece 3d); the rest is the server's.
  // The tick for the Host Agreement is the server's whole sentence (piece 3c); so is nearly all of the card "Change my country" (piece 3h).
  const own = useWords("host-profile");
  const country = useWords("country");
  const noPage = useWords("payouts").noPage;
  const listed = useWords("host-card");
  const closeList = useWords("app").closeList;
  // "Continue": the word of the sign-in screens (a sentence stands once).
  const goOn = useWords("sign-in").goOn;
  const language = useLanguage();
  const [page, setPage] = useState<AppHosting | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** What was sent was a new profile: "Continue" then leads on to what her page still lacks (plans/181). */
  const [applied, setApplied] = useState(false);
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState<"countries" | "languages" | "newCountry" | null>(null);
  /** The country a host has chosen in "Change my country", not sent yet. */
  const [newCountry, setNewCountry] = useState("");
  // Her price in US dollars, typed in the card for a change of country where the picked country asks for it (plans/182, part 11).
  const [newPrice, setNewPrice] = useState("");
  // A move is rare: its paragraph, its list and its button wait behind the one line, as on the website (the founder, 21 December 2026).
  // (Its arrow stays "▸" when open: with "▾" Android measured this long line too narrow and cut its last word off, seen on the test phone.)
  const [moveOpen, setMoveOpen] = useState(false);
  /** A sending is under way, as of this moment: the question "are you sure?" answers later than it was put. */
  const busy = useRef(false);
  const newest = useRef(0);
  const watch = useWatch();
  /** The form and the documents as they are at this moment: what a press sends, however long ago its question was put. */
  const latest = useRef<{ form: ProfileForm | null; page: AppHosting | null }>({ form: null, page: null });
  /** The form that was last on the screen was the one for applying. */
  const wasApplying = useRef(false);
  /** The last answer that arrived from the server: what the form on the screen was drawn from. */
  const served = useRef<AppHosting | null>(null);
  /** The server has answered that her new profile is made: the rest of the app was already told. */
  const confirmed = useRef(false);
  useEffect(() => {
    latest.current = { form, page };
    if (page) wasApplying.current = page.profile === null;
  }, [form, page]);

  /** Reads what the form says and allows. `keep`: what was typed stays (after a refusal), only the tick is cleared. */
  const read = useCallback(
    async (keep = false): Promise<boolean> => {
      const mine = ++newest.current;
      const answer = await ask<AppHosting>("/api/app/hosting");
      if (mine !== newest.current) return true;
      if (answer.ok && isHosting(answer.data)) {
        const fresh = answer.data;
        // A new profile is found here: after the server's own answer to "Create my host profile", or, when that
        // answer was lost, by this reading alone. Either way she is told that it is on file and led on with
        // "Continue" (plans/181); the form becomes the one for changing it, and the rest of the app learns that
        // she is a host now (once: after the server's own answer it was told already).
        if (wasApplying.current && fresh.profile !== null) {
          const words = fresh.profile.words;
          wasApplying.current = false;
          setForm(startOf(fresh));
          if (!confirmed.current) void askOpening();
          setApplied(true);
          setDone((now) => now ?? words);
        } else {
          // (The answer before this one: what the price field was drawn from. The last one that arrived, also when
          // a reading in between failed and took the page away.)
          const before = served.current;
          setForm((now) => {
            if (!(keep && now)) return startOf(fresh);
            const country = fresh.form.countries.some((one) => one.value === now.country) ? now.country : "";
            // The money of her price follows her country, as the server names it now (plans/182, part 4).
            const priceCurrency = moneyStartOf(fresh, country);
            // (A host's typing is kept unless a change of country wrote her a new price; someone who applies keeps hers while the money of her country is the same.)
            return { ...now, agreed: false, country, price: fresh.profile ? priceKeptOf(before, fresh, now.price) : priceInMoney(now.price, now.priceCurrency, priceCurrency), priceCurrency };
          });
        }
        served.current = fresh;
        setPage(fresh);
        setProblem(null);
        return true;
      }
      setProblem(answer.ok ? unreachable() : answer.message);
      if (!answer.ok && answer.code !== "unreachable") void askOpening();
      return false;
    },
    [askOpening],
  );

  useFocusEffect(
    useCallback(() => {
      // Coming back to this screen keeps what was typed (the website's page was only being read).
      void read(true);
      // Back in the app from Stripe's form for a move: an iPhone's browser sheet is closed if it is still up, and
      // the server, which asks Stripe, says where the move stands.
      const listener = AppState.addEventListener("change", (now) => {
        // (Not for someone who is applying: there is no move, and a read would clear the tick she has just made.)
        if (now !== "active" || wasApplying.current) return;
        if (Platform.OS === "ios") void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
        void read(true);
      });
      return () => listener.remove();
    }, [read]),
  );

  // "Free" or "Taken" for the handle in the field. Every letter typed, and a refusal when she applies, takes the
  // word away and makes an answer still on its way count for nothing (`standTurn`).
  const [stand, setStand] = useState<{ stand: "free" | "taken"; said: string } | null>(null);
  const standTurn = useRef(0);
  const dropStand = () => {
    standTurn.current += 1;
    setStand(null);
  };
  const handleTyped = page && form && page.profile === null ? form.handle : null;
  const handleMin: unknown = page?.form.handle.min;
  const askedOnce = useRef(false);
  useEffect(() => {
    if (handleTyped === null) return;
    // At once only for the handle the field starts with; after that a moment after the last letter.
    const first = !askedOnce.current;
    askedOnce.current = true;
    if (!worthAskingAbout(handleTyped, handleMin)) return;
    const turn = standTurn.current;
    const timer = setTimeout(
      () =>
        void ask<unknown>("/api/app/hosting/address", { body: { handle: handleTyped } }).then((answer) => {
          const now = answer.ok ? addressStandOf(answer.data) : null;
          if (turn !== standTurn.current || !now) return;
          setStand(now);
          // An iPhone's screen reader does not say a word that comes by itself; Android's does (the word is marked for it).
          if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(now.said);
        }),
      first ? 0 : 400,
    );
    return () => clearTimeout(timer);
  }, [handleTyped, handleMin]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/hosting"));
  if (done) {
    // After a new profile the app leads on, as the website's small screens do: her hours, then her accounts, then the
    // Hosting screen, where the button of step 3 stands. (This screen makes way for the next: "back" from there is
    // the Hosting screen, not a form that is sent already.) Where "Continue" leads is known once the screen has
    // read how things stand with her new profile: until then the button waits, and a reading that failed can be
    // tried again.
    const fresh = applied && page?.profile ? page : null;
    const next = fresh ? guidedAfter(fresh) : null;
    return (
      <Page>
        <Title>{own.title}</Title>
        <Notice>{done}</Notice>
        {!applied ? (
          <Button label={own.backToHosting} onPress={back} />
        ) : fresh ? (
          <Button label={goOn} onPress={() => (next ? router.replace({ pathname: next, params: { guided: "1" } }) : router.dismissTo("/hosting"))} />
        ) : problem ? (
          <Problem words={problem} onRetry={() => void read(true)} />
        ) : (
          <Button label={goOn} busy disabled onPress={() => undefined} />
        )}
      </Page>
    );
  }
  if (!page || !form) {
    return (
      <Page>
        <BackLink onBack={back} />
        <Title>{own.title}</Title>
        {said ? <Notice>{said}</Notice> : null}
        {problem ? <Problem words={problem} onRetry={() => void read(true)} /> : <Loading />}
      </Page>
    );
  }

  const applying = page.profile === null;
  const countryChange = page.profile?.countryChange ?? null;
  const move = page.profile?.move ?? null;
  const { form: rules, agreements, seller } = page;
  // Nothing is typed or ticked while a sending is under way: what goes to the server is what is on the screen.
  const change = (part: Partial<ProfileForm>) => (sending ? undefined : setForm((now) => (now ? { ...now, ...part } : now)));
  const labelOf = (choices: AppChoice[], value: string) => choices.find((one) => one.value === value)?.label ?? "";
  const countryNote = form ? countryNoteOf(page, form.country, form.priceCurrency) : null;
  // Under the price field while she types (plans/194, part 2): the price per minute, "Taken as …", or one red line
  // for a price that is too low or too high, which stands alone.
  const priceBox = form ? priceBoxOf(page, form.priceCurrency, form.price) : null;
  const feeLine = !form || priceBox?.red ? null : applying ? feeLineOf(page, form.country, form.priceCurrency, form.price) : ownFeeLineOf(page, form.price);
  // Her call lengths under her price while she applies, each with the price of such a call (plans/198).
  const lengths = form ? applyLengthsOf(page, form, Boolean(priceBox?.red)) : null;
  const pressLine = applying ? pressSaid(rules, own.create, agreements) : null;
  const pressLineParts = applying ? pressParts(rules, own.create, agreements) : null;

  /** `pressed`: for a new profile, the documents that stood on the screen at the press, and whether the line stood there. */
  async function send(pressed?: { agreements: AppHosting["agreements"]; byButton: boolean }) {
    // What is typed on the screen at this moment, not what was there when the question was put. What she accepts
    // is the other way round: the documents as they stood when she pressed the button, never ones that a new
    // reading put on the screen while the question was open (the server refuses a version that is not current).
    const { form: typed, page: shown } = latest.current;
    if (busy.current || !typed || !shown) return;
    // (Her call lengths go as the boxes show them, also when she changed none: what she sees is what is saved.)
    busy.current = true;
    setSending(true);
    setSaid(null);
    // Where the line above the button stood and no tick, pressing the button is the yes (plans/181, part 2).
    const answer = await ask<AppHostingDone>(`/api/app/hosting/${applying ? "apply" : "profile"}`, { body: applying ? applyBody({ ...typed, lengths: applyLengthsOf(shown, typed, false)?.rows, ...(pressed?.byButton ? { agreed: true } : {}) }, pressed?.agreements ?? shown.agreements) : changeBody(typed) });
    if (answer.ok && typeof answer.data?.said === "string") {
      // A profile's state decides what the rest of the app offers: someone who has just applied is a host from now on.
      void askOpening();
      setDone(answer.data.said);
      // After a new profile she is told at once, and the screen reads how things stand now: what "Continue" leads
      // to depends on it.
      if (shown.profile === null) {
        confirmed.current = true;
        setApplied(true);
        void read(true);
      }
    } else {
      // The refusal has the last word: a "Free" from a moment ago does not stay beside it.
      dropStand();
      setSaid(answer.ok ? unreachable() : answer.message);
      // The tick is cleared at once: it was for the documents as they were shown. What is allowed and which
      // documents are current is read again (what was typed stays); until that has worked, nothing can be sent.
      setForm((now) => (now ? { ...now, agreed: false } : now));
      if (!(await read(true))) setPage(null);
    }
    busy.current = false;
    setSending(false);
  }

  /** A host changes a wrong country (plans/83, part 1). The server decides whether she still may. Her price in US dollars goes with it where the card asked for it (plans/182, part 11). */
  async function sendCountry(body: { country: string; price?: string }) {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setSaid(null);
    const still = watch();
    const answer = await ask<AppHostingDone>("/api/app/hosting/country", { body });
    setSaid(answer.ok && typeof answer.data?.said === "string" ? answer.data.said : answer.ok ? unreachable() : answer.message);
    setNewCountry("");
    setNewPrice("");
    setOpen(null);
    // A host with customers and money starts a move: Stripe's own form for her new payout account opens.
    if (answer.ok) await openStripe(answer.data?.url, still);
    // Her country, and with it her payout setup, may have changed: this screen and the rest of the app read again.
    void askOpening();
    if (!(await read(true))) setPage(null);
    busy.current = false;
    setSending(false);
  }

  /** Opens Stripe's own form for a move, if that is what the server gave: only ever an address of Stripe's own. */
  async function openStripe(address: unknown, still: () => boolean) {
    if (!isStripePayoutPage(address) || !still()) return;
    if (!(await openOutside(address, still))) setSaid(noPage);
  }

  /** "Continue at Stripe" (asks for a fresh link: a link works once) and "Cancel the move". */
  async function moveStep(step: "move-link" | "move-cancel") {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setSaid(null);
    const still = watch();
    const answer = await ask<AppHostingDone>(`/api/app/hosting/${step}`, { body: {} });
    if (answer.ok && typeof answer.data?.said === "string") {
      if (answer.data.said !== "") setSaid(answer.data.said);
      await openStripe(answer.data.url, still);
    } else setSaid(answer.ok ? unreachable() : answer.message);
    void askOpening();
    if (!(await read(true))) setPage(null);
    busy.current = false;
    setSending(false);
  }

  const press = () => {
    if (!applying) return void send();
    // What stood on the screen at this press goes with the question, and is what the second press sends.
    const pressed = { agreements, byButton: pressLine !== null };
    askAt(own.createAsk, rules.forGood, [
      { text: own.notYet, style: "cancel" },
      { text: own.create, onPress: () => void send(pressed) },
    ]);
  };

  return (
    <Page said={said}>
      <BackLink onBack={back} />
      <Title>{own.title}</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {/* A new host's form carries no explaining sentences, as the website's screens (the founder, 27 December 2026): none above it, none under her handle, her languages, her price or her country. Only what someone who connected accounts as a customer must read stands above it. */}
      {applying && rules.intro.trim() !== "" ? <Words soft>{rules.intro}</Words> : null}

      {/* Her display name is asked only of someone applying (plans/204-one-display-name.md). Afterwards it is changed
          on her Account screen, like her photo. */}
      {applying ? <Field label={own.nameApply} value={form.displayName} onChangeText={(displayName) => change({ displayName })} editable={!sending} maxLength={rules.name.max} /> : null}

      {applying ? (
        <>
          <Field label={own.handle} value={form.handle} onChangeText={(handle) => {
              dropStand();
              change({ handle });
            }}
            editable={!sending}
            maxLength={rules.handle.max}
            autoCapitalize="none"
            autoCorrect={false}
            end={stand ? { words: stand.said, tone: stand.stand === "free" ? "good" : "danger" } : undefined}
          />
        </>
      ) : (
        <>
          <Words soft>{say(own.addressFixed, { app: APP_NAME, handle: page.profile?.handle ?? "" }, language)}</Words>
          <Card>
            <Heading>{say(own.basedIn, { country: page.profile?.country ?? "" }, language)}</Heading>
            {countryChange ? (
              <>
                {/* A move says what it is for first ("I have moved to another country"); a wrong pick's button says it already. */}
                {countryChange.open !== countryChange.button ? <TextLink label={`${signs.fold(false)} ${countryChange.open}`} onPress={() => setMoveOpen(!moveOpen)} /> : null}
                {moveOpen || countryChange.open === countryChange.button ? (
                  <>
                <Words soft>{countryChange.hint}</Words>
                <Words>{newCountry ? labelOf(countryChange.countries, newCountry) : countryChange.choose}</Words>
                {/* The currency she is paid in, for a price in US dollars abroad, as soon as she picks (the server's sentence). */}
                {newCountry && countryChange.notes?.[newCountry] ? <Words>{countryChange.notes[newCountry]}</Words> : null}
                {/* A country that cannot be paid in the money of her price asks for her price in the money it brings (plans/189; US dollars with an older server): one field, the server's label (plans/182, part 11). */}
                {asksPriceFor(page, newCountry) ? <Field label={countryChange.price?.byCountry?.[newCountry]?.label ?? countryChange.price?.label ?? ""} start={countryChange.price?.byCountry?.[newCountry]?.sign ?? countryChange.price?.sign} value={newPrice} onChangeText={(price) => (sending ? undefined : setNewPrice(price))} editable={!sending} keyboardType="decimal-pad" problem={movePriceBoxOf(page, newCountry, newPrice).red ?? undefined} /> : null}
                {/* Under it as she types, as under her own price field (plans/194, part 2). */}
                {movePriceBoxOf(page, newCountry, newPrice).perMinute ? <Words>{movePriceBoxOf(page, newCountry, newPrice).perMinute}</Words> : null}
                {movePriceBoxOf(page, newCountry, newPrice).takenAs ? <Words soft>{movePriceBoxOf(page, newCountry, newPrice).takenAs}</Words> : null}
                {/* What she gets of her price there, and the two cuts: for the new price once she has typed one, otherwise for the price she has. */}
                {!movePriceBoxOf(page, newCountry, newPrice).red && moveFeeLineOf(page, newCountry, newPrice) ? <Words soft>{moveFeeLineOf(page, newCountry, newPrice)}</Words> : null}
                <TextLink label={open === "newCountry" ? closeList : own.choose} onPress={() => setOpen(open === "newCountry" ? null : "newCountry")} />
                {open === "newCountry"
                  ? countryChange.countries.map((one) => (
                      <Tick
                        key={one.value}
                        label={one.label}
                        checked={newCountry === one.value}
                        onChange={() => {
                          if (sending) return;
                          // (A price typed for one country is not left standing under another country's money: plans/189.
                          // Between two countries of one money, Belgium and Germany, it stays.)
                          if (countryChange.price?.byCountry?.[one.value]?.label !== countryChange.price?.byCountry?.[newCountry]?.label) setNewPrice("");
                          setNewCountry(one.value);
                          setOpen(null);
                        }}
                      />
                    ))
                  : null}
                <Button
                  label={countryChange.button}
                  kind="plain"
                  disabled={sending || newCountry === "" || (asksPriceFor(page, newCountry) && newPrice.trim() === "")}
                  onPress={() =>
                    // (Whole sentences, one after the other: the country she picked, what the server says about it, and what the press does.)
                    askAt(countryChange.sure, [say(country.sureCountry, { country: countryChange.named?.[newCountry] ?? labelOf(countryChange.countries, newCountry) }, language), ...(countryChange.notes?.[newCountry] ? [countryChange.notes[newCountry]] : []), countryChange.hint].join(" "), [
                      { text: own.notYet, style: "cancel" },
                      { text: countryChange.button, onPress: () => void sendCountry(countryBody(page, newCountry, newPrice)) },
                    ])
                  }
                />
                  </>
                ) : null}
              </>
            ) : move ? (
              <>
                <Words>{page.profile?.countryFixed ?? ""}</Words>
                {move.goOn ? <Button label={move.goOn} kind="plain" disabled={sending} onPress={() => void moveStep("move-link")} /> : null}
                <TextLink
                  label={move.cancel}
                  onPress={() =>
                    askAt(move.cancel, move.cancelSure, [
                      { text: own.notYet, style: "cancel" },
                      { text: move.cancel, style: "destructive", onPress: () => void moveStep("move-cancel") },
                    ])
                  }
                />
              </>
            ) : (
              // (A server older than this change says nothing here: the website was the place then, and still is one.)
              <Words soft>{page.profile?.countryFixed ?? say(country.onWebsite, { app: APP_NAME }, language)}</Words>
            )}
          </Card>
        </>
      )}

      <Field label={say(own.about, { max: rules.about.max }, language)} value={form.about} onChangeText={(about) => change({ about })} editable={!sending} maxLength={rules.about.max} multiline />

      <Card>
        <Heading>{own.languages}</Heading>
        {/* The names in a row as a host's card says them ("English, German"): the same sentence joins them. */}
        {form.languages.length > 0 ? <Words>{cardRow(listed, form.languages.map((code) => labelOf(rules.languages, code)), language)}</Words> : applying ? null : <Words>{rules.languagesNone}</Words>}
        <TextLink label={open === "languages" ? closeList : say(own.languagesOpen, { most: rules.languagesMost }, language)} onPress={() => setOpen(open === "languages" ? null : "languages")} />
        {open === "languages" ? rules.languages.map((one) => <Tick key={one.value} label={one.label} checked={form.languages.includes(one.value)} onChange={() => change({ languages: tickLanguage(form.languages, one.value, rules.languagesMost) })} />) : null}
      </Card>

      {/* Her country first (the founder, 29 December 2026): the money of her price follows it. */}
      {applying ? (
        <Card>
          <Heading>{own.countryAsk}</Heading>
          <Words>{form.country ? labelOf(rules.countries, form.country) : own.countryChoose}</Words>
          <TextLink label={open === "countries" ? closeList : own.choose} onPress={() => setOpen(open === "countries" ? null : "countries")} />
          {open === "countries"
            ? rules.countries.map((one) => (
                <Tick
                  key={one.value}
                  label={one.label}
                  checked={form.country === one.value}
                  onChange={() => {
                    // The money of her price follows the country she picks; a number typed in another money does not stay.
                    const priceCurrency = moneyStartOf(page, one.value);
                    change({ country: one.value, priceCurrency, price: priceInMoney(form.price, form.priceCurrency, priceCurrency) });
                    setOpen(null);
                  }}
                />
              ))
            : null}
          {/* A country abroad whose price is in US dollars: the currency she is paid in, as soon as it is picked. */}
          {countryNote ? <Words>{countryNote}</Words> : null}
        </Card>
      ) : null}

      {/* The money of her price is never asked (the founder, 28 December 2026): the label and the mark in the field name it (plans/182, part 4). */}
      <Field label={priceLabelOf(page, form.priceCurrency)} start={priceSignOf(page, form.priceCurrency)} value={form.price} onChangeText={(price) => change({ price })} editable={!sending} keyboardType="decimal-pad" problem={priceBox?.red ?? undefined} />
      {priceBox?.perMinute ? <Words>{priceBox.perMinute}</Words> : null}
      {priceBox?.takenAs ? <Words soft>{priceBox.takenAs}</Words> : null}
      {/* The call lengths she offers, 15, 30 and 60 minutes to begin with (plans/198-call-lengths-on-my-price.md; the founder, 31 December 2026). */}
      {lengths ? (
        <>
          <Words>{lengths.said.label}</Words>
          <LengthRows lengths={lengths.said} rows={lengths.rows} onRows={(rows) => change({ lengths: rows })} disabled={sending} />
        </>
      ) : null}
      {/* Once a price stands in the field: what she gets of it, and the two cuts that explain it (the founder, 29 December 2026). */}
      {feeLine ? <Words soft>{feeLine}</Words> : null}
      {/* (Her own top price is not said twice: not while the red line says the very same sentence.) */}
      {applying
        ? null
        : priceNotesOf(page)
            .filter((note) => note !== priceBox?.red)
            .map((note) => <Words key={note}>{note}</Words>)}

      <Card>
        <SellerChoice seller={seller} chosen={form.sellerKind} onChoose={(sellerKind) => change({ sellerKind })} />
      </Card>

      {applying ? (
        <Card>
          {/* No box is ticked (the founder, 26 December 2026): one line above the button names it, and the document's name in it is the link (27 December). A server from before sends no such line: each document's link and the tick, as before. */}
          {pressLineParts ? (
            <PressLine parts={pressLineParts} agreements={agreements} />
          ) : (
            <>
              {agreements.map((one) => (
                <TextLink key={one.name} label={readSaid(one)} onPress={() => void openWebsite(one.href)} />
              ))}
              <Tick label={tickSaid(rules, agreements)} checked={form.agreed} onChange={(agreed) => change({ agreed })} />
            </>
          )}
        </Card>
      ) : null}

      {/* A screen reader that jumps to the button hears what pressing it accepts. */}
      <Button label={applying ? own.create : own.save} says={pressLine ? `${own.create}. ${pressLine}` : undefined} busy={sending} disabled={Boolean(page.paused)} onPress={press} />
    </Page>
  );
}
