import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useRef, useState } from "react";
import { Alert, AppState, StyleSheet, View } from "react-native";
import type { AppHostMember, AppHostMembership, AppSure } from "../../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { plainWords } from "@/lib/book-rules";
import { useWatch } from "@/lib/here";
import { localTime } from "@/lib/home-rules";
import { monthTotalWords } from "../../../../src/lib/home/membership-total";
import { afterStep, formKey, isHostMembership, staysAfter, timeBeside, timeChosen, typedFrom, type Typed } from "@/lib/host-membership-rules";
import { useOpening } from "@/lib/opening";
import { IdNeeded } from "@/requests/id-needed";
import { BackLink, Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

const PATH = "/api/app/host/membership";

/** A host's steps with one member. Each is answered with her membership as it stands afterwards. */
type Step = "pause" | "undo-pause" | "end" | "take-back-offer" | "offer-more" | "cancel-more" | "offer-less";

/**
 * A host's own membership and her members (plans/45-phone-apps/13b-a-hosts-memberships.md): how
 * her offer stands, the form that asks what a change would do, and each member with where they
 * stand and the buttons the server sends for them, and no others. Every sentence, figure and
 * button is the server's, the same as on the website's Hosting page; the app adds nothing up and
 * holds no rule about money or time. What is there depends on what is switched on for the apps:
 * seeing her members, "Pause" and "End membership" always are.
 *
 * A step that cannot be undone is asked about once more, in the server's sentence, which names the
 * member. The "yes" goes to the member of the row that was pressed, and for "Pause" it carries the
 * month and the effect the question was about, exactly as they came. After any step the screen
 * shows what the server says happened: done, refused in the server's own words, or "not known",
 * which is said as exactly that. After "not known" the screen only reads how things stand; it
 * never sends the step a second time by itself.
 */
export default function HostMembershipScreen() {
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [page, setPage] = useState<AppHostMembership | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /** What there is to say about what was just tried. */
  const [said, setSaid] = useState<string | null>(null);
  /** What became of the last step is not known: said as that, with "Look again". */
  const [unsure, setUnsure] = useState(false);
  /** The button that is at work, by its step and its row. */
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  /** What she has typed into the form, and what the server's form stood at when she began (host-membership-rules.ts, formKey). */
  const [typed, setTyped] = useState<Typed | null>(null);
  /** "Offer more time" is open for this member, with the time chosen in its list. */
  const [offering, setOffering] = useState<{ id: string; minutes: number; less?: boolean } | null>(null);
  const typedFor = useRef<string | null>(null);
  /** Only the answer to the newest reading is used; a step takes a number as it begins. */
  const newest = useRef(0);
  const acting = useRef(false);

  /** Puts her membership on the screen as the server sent it. */
  const show = useCallback((next: AppHostMembership) => {
    setPage(next);
    setProblem(null);
    setGone(false);
    // What she typed stays while the server's form stands as it did; a form that stands otherwise starts from the server's values.
    const key = next.change ? formKey(next.change) : null;
    if (key !== typedFor.current) {
      typedFor.current = key;
      setTyped(next.change ? typedFrom(next.change) : null);
    }
  }, []);

  /**
   * Reads her membership. `afterNotKnown`: the reading the screen makes by itself right after a step whose outcome
   * is not known. It shows how things stand, and leaves the "could not confirm" sentence where it is; a reading
   * the person asks for takes it away.
   */
  const read = useCallback(
    async (afterNotKnown = false) => {
      if (acting.current) return;
      const mine = ++newest.current;
      const answer = await ask<AppHostMembership>(PATH);
      if (mine !== newest.current) return;
      if (answer.ok && isHostMembership(answer.data)) {
        show(answer.data);
        if (!afterNotKnown) setUnsure(false);
      } else if (!answer.ok && answer.code === "not_found") {
        // Someone who is no host.
        setPage(null);
        setGone(true);
      } else if (!answer.ok && answer.code !== "unreachable") {
        // Not for this person as things stand: the sentence, and the opening question says where they belong.
        setPage(null);
        setGone(false);
        setProblem(answer.message);
        void askOpening();
      } else {
        // Not reached, or an answer that cannot be read. What is on the screen stays; a failed reading says nothing about a step.
        setGone(false);
        setProblem(answer.ok ? UNREACHABLE : answer.message);
      }
    },
    [askOpening, show],
  );

  // While the screen is in front: now, and on coming back to the app.
  useFocusEffect(
    useCallback(() => {
      void read();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void read();
      });
      return () => listener.remove();
    }, [read]),
  );

  async function pull() {
    setPulling(true);
    await read();
    setPulling(false);
  }

  /** Asks once more, in the server's words. A "yes" only counts while this screen is still the one in front. */
  function confirm(sure: AppSure, yes: () => void) {
    const still = watch();
    Alert.alert(sure.title, plainWords(sure.words, (iso) => localTime(iso)), [
      { text: sure.no, style: "cancel" },
      { text: sure.yes, style: "destructive", onPress: () => (still() ? yes() : undefined) },
    ]);
  }

  /**
   * One step with one member. `row` is the row that was pressed: its id is the one the step goes to, also after a
   * question, whatever the list looks like by then. If the server finds that the step needs a question first
   * (things have changed since the screen was read), nothing is done: the question is asked, and the step sent
   * again with the answer and with what that question was about.
   */
  async function act(step: Step, row: AppHostMember, body: Record<string, unknown>, button: string = step) {
    if (acting.current) return;
    acting.current = true;
    ++newest.current;
    setBusy(`${button}:${row.id}`);
    setSaid(null);
    setUnsure(false);
    // A question the server sends back is asked only on the screen the press was made on.
    const still = watch();
    const outcome = afterStep(await ask<unknown>(`${PATH}/members/${row.id}/${step}`, { body }));
    acting.current = false;
    setBusy(null);
    if (outcome.kind === "ask") {
      const { ask: question, pause } = outcome.ask;
      if (!still()) return;
      confirm(question, () => void act(step, row, { ...(pause ?? {}), sure: true }, button));
      return;
    }
    if (outcome.kind === "done") {
      // (A list that was open for an offer is closed: the row no longer has it, and a later one starts afresh.)
      setOffering(null);
      show(outcome.page);
      setSaid(outcome.page.notice);
      return;
    }
    if (outcome.kind === "refused") {
      if (staysAfter(outcome.code)) {
        // Refused, in the server's own sentence. Nothing was done; the screen is read again, so it shows how things really stand.
        setSaid(outcome.message);
        void read();
      } else {
        setPage(null);
        setProblem(outcome.message);
        void askOpening();
      }
      return;
    }
    // No answer, or one that cannot be read: the step may have been carried out. Said as "not known", never as done
    // and never as refused. The screen reads how things stand, and the step is not sent again.
    setUnsure(true);
    void read(true);
  }

  /** "Pause after this month" or "Pause now": with its question first where the server sent one, and always with the month and the effect the row showed. */
  function pause(row: AppHostMember) {
    if (!row.pause) return;
    const { month, effect, offer, sure } = row.pause;
    if (sure) confirm(sure, () => void act("pause", row, { month, effect, offer, sure: true }));
    else void act("pause", row, { month, effect, offer });
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) {
    return (
      <Page title="Not found">
        <Words soft>There is nothing here for this account.</Words>
        <Button label="Back" kind="plain" onPress={back} />
      </Page>
    );
  }
  if (!page) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;
  const { change, members } = page;
  const idle = busy === null;
  // What a month costs a member, said while she types (plans/123). Shown only: the next screen is the server's own figures.
  // Not with the tick off: switching off keeps the price and the time she has, whatever the fields hold.
  const total = change && typed?.on ? monthTotalWords({ typedPrice: typed.price, minutes: typed.minutes, timeWords: timeChosen(change.time.choices, typed.minutes) ?? "", regularPricePer15Cents: change.regularPricePer15Cents ?? null }) : null;
  const at = (button: string, row: AppHostMember) => busy === `${button}:${row.id}`;

  return (
    <Page refreshing={pulling} onRefresh={() => void pull()} said={unsure ? page.notKnown : said}>
      <BackLink onBack={back} />
      <Title>{page.title}</Title>
      {problem ? <Notice>{problem}</Notice> : null}
      {unsure ? <Notice>{page.notKnown}</Notice> : said ? <Notice>{said}</Notice> : null}
      {unsure ? <Button label={page.lookAgain} kind="plain" onPress={() => void read()} /> : null}

      {page.closed ? <Words soft>{page.closed}</Words> : null}
      {page.lines.map((line, index) =>
        line.alert ? (
          <Notice key={index}>{plainWords(line.words, (iso) => localTime(iso))}</Notice>
        ) : (
          <Fragment key={index}>
            <Sentence parts={line.words} soft={line.soft === true} />
            {/* Beside the count of her open invitations: the way to her list of people, where they are seen and taken back. */}
            {line.contacts ? <TextLink label={line.contacts} onPress={() => router.push("/contacts")} /> : null}
          </Fragment>
        ),
      )}

      {/* The form is greyed out for a host who has not passed the identity check, with the way to it above (plans/82, part 2). */}
      {change && typed && page.idNeeded ? <IdNeeded needed={page.idNeeded} /> : null}
      {change && typed ? (
        // Greyed out, it takes no touch and is not offered to a screen reader either: the line above says why.
        <View style={page.idNeeded ? styles.locked : null} pointerEvents={page.idNeeded ? "none" : "auto"} accessibilityElementsHidden={page.idNeeded !== null} importantForAccessibility={page.idNeeded ? "no-hide-descendants" : "auto"}>
        <Card>
          <Tick label={change.on.label} checked={typed.on} onChange={(on) => setTyped({ ...typed, on })} />
          {/* The price as she types it. Nothing here judges it: the next screen says what the server makes of it. */}
          <Field label={change.price.label} value={typed.price} onChangeText={(price) => setTyped({ ...typed, price })} keyboardType="decimal-pad" maxLength={12} autoCorrect={false} />
          <Words>{change.time.label}</Words>
          <Heading>{timeChosen(change.time.choices, typed.minutes) ?? change.time.choices[0].words}</Heading>
          {/* The time is chosen from the server's list, one place along it at a time. */}
          <View style={styles.row}>
            <Button label="Less time" kind="plain" onPress={() => setTyped({ ...typed, minutes: timeBeside(change.time.choices, typed.minutes, -1) })} />
            <Button label="More time" kind="plain" onPress={() => setTyped({ ...typed, minutes: timeBeside(change.time.choices, typed.minutes, 1) })} />
          </View>
          {total ? (
            <View accessibilityLiveRegion="polite">
              <Words>{total}</Words>
            </View>
          ) : null}
          {/* The way to hours for members only: her calendar, with the box for new hours open and "Members only" chosen. */}
          {page.memberHours ? (
            <>
              <Button label={page.memberHours.button} kind="plain" disabled={!idle} onPress={() => router.push({ pathname: "/hosting/calendar", params: { members: "1" } })} />
              {page.memberHours.line ? <Words soft>{page.memberHours.line}</Words> : null}
            </>
          ) : null}
          <Button label={change.button} disabled={!idle || page.idNeeded !== null} onPress={() => router.push({ pathname: "/host-membership/change", params: { on: typed.on ? "1" : "0", price: typed.price, minutes: String(typed.minutes) } })} />
          <Words soft>{change.small}</Words>
        </Card>
        </View>
      ) : null}

      {members ? (
        <>
          <Heading>{members.title}</Heading>
          {members.none ? <Words soft>{members.none}</Words> : null}
          {members.rows.map((row) => (
            <Card key={row.id}>
              <Heading>{row.paused ? `${row.name} (${row.paused})` : row.name}</Heading>
              {row.terms ? <Sentence parts={row.terms} soft /> : null}
              {row.lines.map((line, index) => (
                <Sentence key={index} parts={line} />
              ))}
              {row.undo ? (
                <>
                  <Button label={row.undo.button} kind="plain" busy={at("undo-pause", row)} disabled={!idle} onPress={() => void act("undo-pause", row, { stopped: row.undo!.stopped })} />
                  {row.undo.small ? <Words soft>{row.undo.small}</Words> : null}
                </>
              ) : null}
              {row.offer ? (
                <>
                  <Button label={row.offer.keep} kind="plain" busy={at("take-back-keep", row)} disabled={!idle} onPress={() => void act("take-back-offer", row, { offer: row.offer!.offerId, keep: true }, "take-back-keep")} />
                  <Button label={row.offer.pause} kind="plain" busy={at("take-back-pause", row)} disabled={!idle} onPress={() => void act("take-back-offer", row, { offer: row.offer!.offerId, keep: false }, "take-back-pause")} />
                </>
              ) : null}
              {/* The offer of more time (an older server sends neither part): hers to cancel, or to make from the list of times her hours have room for. */}
              {row.more ? <Button label={row.more.cancel} kind="plain" busy={at("cancel-more", row)} disabled={!idle} onPress={() => void act("cancel-more", row, { offer: row.more!.offerId })} /> : null}
              {row.offerLess && !(offering?.id === row.id && offering.less) ? <Button label={row.offerLess.button} kind="plain" disabled={!idle} onPress={() => setOffering({ id: row.id, minutes: row.offerLess!.choices[0]?.value ?? 0, less: true })} /> : null}
              {row.offerLess && offering?.id === row.id && offering.less ? (
                <>
                  <Words>{row.offerLess.label}</Words>
                  {row.offerLess.choices.map((one) => (
                    <Tick key={one.value} label={one.words} checked={offering.minutes === one.value} onChange={() => setOffering({ id: row.id, minutes: one.value, less: true })} />
                  ))}
                  {/* What a "no" means comes before the button that sends it. */}
                  <Words soft>{row.offerLess.what}</Words>
                  <Button label={row.offerLess.send} busy={at("offer-less", row)} disabled={!idle} onPress={() => void act("offer-less", row, { minutes: offering.minutes })} />
                </>
              ) : null}
              {row.offerMore && !(offering?.id === row.id && !offering.less) ? <Button label={row.offerMore.button} kind="plain" disabled={!idle} onPress={() => setOffering({ id: row.id, minutes: row.offerMore!.choices[0]?.value ?? 0 })} /> : null}
              {row.offerMore && offering?.id === row.id && !offering.less ? (
                row.offerMore.none ? (
                  <Words soft>{row.offerMore.none}</Words>
                ) : (
                  <>
                    <Words>{row.offerMore.label}</Words>
                    {row.offerMore.choices.map((one) => (
                      <Tick key={one.value} label={one.words} checked={offering.minutes === one.value} onChange={() => setOffering({ id: row.id, minutes: one.value })} />
                    ))}
                    <Button label={row.offerMore.send} busy={at("offer-more", row)} disabled={!idle} onPress={() => void act("offer-more", row, { minutes: offering.minutes })} />
                    <Words soft>{row.offerMore.what}</Words>
                  </>
                )
              ) : null}
              {row.pause ? <Button label={row.pause.button} kind="plain" busy={at("pause", row)} disabled={!idle} onPress={() => pause(row)} /> : null}
              {row.end ? <Button label={row.end.button} kind="danger" busy={at("end", row)} disabled={!idle} onPress={() => confirm(row.end!.sure, () => void act("end", row, { sure: true }))} /> : null}
            </Card>
          ))}
          {members.small ? <Words soft>{members.small}</Words> : null}
        </>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  locked: { opacity: 0.4 },
});
