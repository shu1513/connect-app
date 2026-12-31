import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useRef, useState } from "react";
import { AppState, StyleSheet, View } from "react-native";
import type { AppHostMembership, AppHostOfferChange } from "../../../../src/lib/app-door/types";
import { ask, unreachable } from "@/lib/api";
import { plainWords } from "@/lib/book-rules";
import { localTime } from "@/lib/home-rules";
import { monthTotalWords } from "../../../../src/lib/home/membership-total";
import { afterStep, changePath, formKey, isHostMembership, isHostOfferChange, staysAfter, timeBeside, timeChosen, timeSaid, totalCurrencyOf, totalSaidOf, typedFrom, type StepOutcome, type Typed } from "@/lib/host-membership-rules";
import { useWatch } from "@/lib/here";
import { useWords } from "@/lib/language";
import { MemberRow } from "@/memberships/member-row";
import { useMemberSteps } from "@/memberships/member-steps";
import { useOpening } from "@/lib/opening";
import { IdNeeded } from "@/requests/id-needed";
import { askAt } from "@/ui/ask-box";
import { BackLink, Button, Card, Field, Heading, Loading, NotFound, Notice, Page, Problem, QuietLink, TextLink, Tick, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

const PATH = "/api/app/host/membership";
const CHANGE = "/api/app/host/membership/change";

/**
 * A host's own membership and her members (plans/45-phone-apps/13b-a-hosts-memberships.md): how
 * her offer stands, the form with its one button, and each member with where they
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
 *
 * The form's one button, "Create membership", "Offer membership" or "Save" (plans/193-membership-row-in-place.md; the founder, 30 December
 * 2026: no screen between): the server is asked what the change would do, and where it answers that the change
 * touches nobody, it is saved at once. A change that touches somebody is shown first, on the screen of its points.
 * "Switch off membership" is a small word at the foot of the screen, and asks first, in the server's sentences.
 *
 * What the screen says by itself is the area "host-membership-app", in the reader's language (plans/171, part 4,
 * piece 4d): the line under "Not found", and the two buttons that move along the server's list of times.
 */
export default function HostMembershipScreen() {
  const { refresh: askOpening } = useOpening();
  const own = useWords("host-membership-app");
  const [page, setPage] = useState<AppHostMembership | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  /** What there is to say about what was just tried. */
  const [said, setSaid] = useState<string | null>(null);
  /** What became of the last step is not known: said as that, with "Look again". */
  const [unsure, setUnsure] = useState(false);
  const [pulling, setPulling] = useState(false);
  /** A step of her own offer that is on its way: the form's button, or "Switch off". */
  const [working, setWorking] = useState<"offer" | "off" | null>(null);
  /** What she has typed into the form, and what the server's form stood at when she began (host-membership-rules.ts, formKey). */
  const [typed, setTyped] = useState<Typed | null>(null);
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
        setProblem(answer.ok ? unreachable() : answer.message);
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

  // Her steps with one member (memberships/member-steps.ts): what became of each is shown here.
  const steps = useMemberSteps({
    acting,
    begin: () => {
      ++newest.current;
      setSaid(null);
      setUnsure(false);
    },
    done: (next) => {
      show(next);
      setSaid(next.notice);
    },
    refused: (message, stays) => {
      if (stays) {
        // Refused, in the server's own sentence. Nothing was done; the screen is read again, so it shows how things really stand.
        setSaid(message);
        void read();
      } else {
        setPage(null);
        setProblem(message);
        void askOpening();
      }
    },
    // Said as "not known", never as done and never as refused. The screen reads how things stand, and the step is not sent again.
    notKnown: () => {
      setUnsure(true);
      void read(true);
    },
  });

  /** What became of saving her offer, shown as every step here is: done, refused in the server's sentence, or "not known", which is never sent again. */
  function settle(outcome: StepOutcome) {
    if (outcome.kind === "done") {
      show(outcome.page);
      setSaid(outcome.page.notice);
    } else if (outcome.kind === "refused") {
      if (staysAfter(outcome.code)) {
        setSaid(outcome.message);
        void read();
      } else {
        setPage(null);
        setProblem(outcome.message);
        void askOpening();
      }
    } else {
      // No answer, or one that cannot be read (a question is no answer to a save either): it may have been saved.
      setUnsure(true);
      void read(true);
    }
  }

  /** Sends one save of her offer, with the values and the mark a reading gave, as they came. Once. */
  async function save(body: { on: boolean; priceCents: number; minutes: number; mark: string }) {
    const outcome = afterStep(await ask<unknown>(CHANGE, { body }));
    acting.current = false;
    setWorking(null);
    settle(outcome);
  }

  /**
   * The form's one button. The server is asked what the change would do. Where it says the change touches nobody,
   * it is saved at once; why it cannot be saved, or that nothing changes, is said here. Everything else goes to the
   * screen of that change, which shows its points with "Save this change".
   */
  const watch = useWatch();
  async function offer(params: { on: string; price: string; minutes: string }) {
    const toPoints = () => router.push({ pathname: "/host-membership/change", params });
    const path = changePath(params);
    if (!path) return toPoints();
    if (acting.current) return;
    acting.current = true;
    ++newest.current;
    setWorking("offer");
    setSaid(null);
    setUnsure(false);
    // (She may leave while the server is asked: the screen of points is then not opened over wherever she went.)
    const here = watch();
    const answer = await ask<AppHostOfferChange>(path);
    const found = answer.ok && isHostOfferChange(answer.data) ? answer.data : null;
    if (found?.kind === "ok" && found.atOnce === true && found.save.on) {
      const { on, priceCents, minutes, mark } = found.save;
      return save({ on, priceCents, minutes, mark });
    }
    acting.current = false;
    setWorking(null);
    if (found?.kind === "cannot_save") setSaid(found.problem);
    else if (found?.kind === "nothing") setSaid(found.words);
    else if (here()) toPoints();
  }

  /** "Switch off membership": the server's question first, and its "yes" sends what the question came with. */
  function switchOff(asking: NonNullable<NonNullable<AppHostMembership["change"]>["switchOffAsk"]>) {
    askAt(asking.sure.title, plainWords(asking.sure.words, (iso) => localTime(iso)), [
      { text: asking.sure.no, style: "cancel" },
      {
        text: asking.sure.yes,
        style: "destructive",
        onPress: () => {
          if (acting.current) return;
          acting.current = true;
          ++newest.current;
          setWorking("off");
          setSaid(null);
          setUnsure(false);
          void save(asking.save);
        },
      },
    ]);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (gone) return <NotFound words={own.nothingHere} onBack={back} />;
  if (!page) return problem ? <Problem words={problem} onRetry={() => void read()} onBack={back} /> : <Loading />;
  const { change, members } = page;
  const idle = steps.busy === null && working === null;
  const offAsk = change?.switchOffAsk ?? null;
  // The way to hours for members only: with a membership, or before she has offered one (the server names that one apart, for the apps from before it).
  const hoursWay = page.memberHours ?? page.memberHoursBefore ?? null;
  // What a month costs a member, said while she types (plans/123). Shown only: the next screen is the server's own figures.
  // Not with the tick off: switching off keeps the price and the time she has, whatever the fields hold.
  // Its two sentences come with the form, as said to her (the area "membership-total" is not one the apps carry).
  const totalSaid = change ? totalSaidOf(change) : null;
  // A server from before plans/192 sends no "Switch off" at all: its tick is then drawn as it always was, so that a
  // membership can still be switched off there (Astra's check).
  const older = change !== null && change.switchOff === undefined;
  const total = change && typed && (typed.on || !older) ? monthTotalWords({ typedPrice: typed.price, minutes: typed.minutes, timeWords: timeChosen(change.time.choices, typed.minutes) ?? "", regularPricePer15Cents: change.regularPricePer15Cents ?? null, currency: totalCurrencyOf(change) }, totalSaid?.words, totalSaid?.language) : null;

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
          {older ? <Tick label={change.on.label} checked={typed.on} onChange={(on) => setTyped({ ...typed, on })} /> : null}
          {/* The price as she types it. (Not while her offer is being sent: the answer would put the fields back to what was sent, over what she typed since.) Nothing here judges it: the next screen says what the server makes of it. */}
          {/* "Member price" over the field, the money's sign in it, and "per hour" under it (the founder, 30 December 2026; she types her price per hour, plans/194, part 4). A server from before sends the whole label alone. */}
          <Field label={change.price.short ?? change.price.label} accessibilityLabel={change.price.label} start={change.price.sign} value={typed.price} onChangeText={(price) => setTyped({ ...typed, price })} editable={working === null} keyboardType="decimal-pad" maxLength={12} autoCorrect={false} />
          {change.price.per ? <Words soft>{change.price.per}</Words> : null}
          <Words>{change.time.label}</Words>
          <Heading>{timeChosen(change.time.choices, typed.minutes) ?? timeSaid(change.time.choices[0])}</Heading>
          {/* The time is chosen from the server's list, one place along it at a time. */}
          <View style={styles.row}>
            <Button label={own.lessTime} kind="plain" disabled={working !== null} onPress={() => setTyped({ ...typed, minutes: timeBeside(change.time.choices, typed.minutes, -1) })} />
            <Button label={own.moreTime} kind="plain" disabled={working !== null} onPress={() => setTyped({ ...typed, minutes: timeBeside(change.time.choices, typed.minutes, 1) })} />
          </View>
          {total ? (
            <View accessibilityLiveRegion="polite">
              <Words>{total}</Words>
            </View>
          ) : null}
          {/* The way to hours for members only, before she offers too (the founder, 30 December 2026): her calendar, with the box for new hours open and "Members only" chosen. What she typed here stays while she is there. */}
          {hoursWay ? (
            <>
              <Button label={hoursWay.button} kind="plain" disabled={!idle} onPress={() => router.push({ pathname: "/hosting/calendar", params: { members: "1" } })} />
              {hoursWay.line ? <Words soft>{hoursWay.line}</Words> : null}
            </>
          ) : null}
          <Button label={change.button} busy={working === "offer"} disabled={!idle || page.idNeeded !== null} onPress={() => void offer({ on: !older || typed.on ? "1" : "0", price: typed.price, minutes: String(typed.minutes) })} />
          <Words soft>{change.small}</Words>
          {/* From a server before plans/193: "Switch off" under the form, leading to the screen that says what it changes. */}
          {change.switchOff && !change.switchOffAsk ? <QuietLink label={change.switchOff} disabled={!idle} onPress={() => router.push({ pathname: "/host-membership/change", params: { on: "0", price: change.price.value, minutes: String(change.time.value) } })} /> : null}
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
              <MemberRow row={row} steps={steps} />
            </Card>
          ))}
          {members.small ? <Words soft>{members.small}</Words> : null}
        </>
      ) : null}
      {/* Switching off, tucked away at the foot of the screen (the founder, 30 December 2026): a small word, and a question first. */}
      {offAsk ? <QuietLink label={offAsk.button} busy={working === "off"} disabled={!idle} onPress={() => switchOff(offAsk)} /> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  locked: { opacity: 0.4 },
});
