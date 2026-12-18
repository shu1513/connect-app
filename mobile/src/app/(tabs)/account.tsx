import { router, useFocusEffect } from "expo-router";
import { Fragment, useCallback, useRef, useState } from "react";
import type { AppAccount, AppAccountDone } from "../../../../src/lib/app-door/types";
import { isAccount, saidAfterStep, startZone } from "@/lib/account-rules";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { APP_VERSION, SERVER, TEST_SCREENS } from "@/lib/config";
import { checkWords } from "@/lib/connection-rules";
import { deleteLink } from "@/lib/delete-rules";
import { useOpening } from "@/lib/opening";
import { pausedWords } from "@/lib/opening-rules";
import { zoneShown } from "@/lib/where-rules";
import { Photo } from "@/ui/photo";
import { Button, Card, Field, Heading, Loading, Notice, Page, Problem, TextLink, Tick, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { ZoneList } from "@/ui/zone-list";

/** The phone's own time zone, as the phone names it; null if it will not say. */
function phoneTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * Account (plans/45-phone-apps/18-the-account-page.md): the website's account page on a phone, in
 * the website's order. A person's details, photo, ratings and ID; the way to a new password, to
 * their memberships and to Hosting; reminders and calendar invitations by email; the people they blocked; signing out; and, while
 * the server says it is switched on, the way to "Delete your account" (part 19).
 *
 * Every sentence and every limit is the server's. A step is sent, the server's sentence about it
 * is shown, and the screen reads everything again: nothing here is worked out on the phone.
 *
 * Not here, and not in the answer this screen reads: anything about a project, a contribution, a
 * diary or a tip, and the switch for emails about hosts a person follows (those stay on the
 * website). What is switched on for the apps is not printed either: the app uses the switches,
 * and no screen says them (plans/45-phone-apps/09a, decision 4).
 *
 * The buttons that do not need the server's answer (memberships, Hosting, the connection check,
 * "Sign out") are always there, also when the account could not be read.
 */
export default function AccountPlace() {
  const { opening, refresh: askOpening, leave: signOutHere, nowCalled } = useOpening();
  const start = opening.kind === "ready" ? opening.start : null;
  const me = start?.me ?? null;
  const myId = me?.id ?? null;
  const toDelete = deleteLink(start);
  const [account, setAccount] = useState<AppAccount | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  // What is typed or chosen on the screen and not yet saved (null: as the server has it).
  const [name, setName] = useState<string | null>(null);
  const [zone, setZone] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [reminders, setReminders] = useState<boolean | null>(null);
  const [calendar, setCalendar] = useState<boolean | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [notOut, setNotOut] = useState(false);
  const newest = useRef(0);
  /** Counts up with everything the person types or chooses here, so that a reading can tell whether anything was typed while it was under way. */
  const edits = useRef(0);

  /**
   * Reads how things stand. Gives back whether a whole answer came. `since`: the count of edits when the press
   * that led to this reading was made (for a reading by itself: when it began).
   */
  const read = useCallback(async (since: number = edits.current): Promise<boolean> => {
    const mine = ++newest.current;
    const answer = await ask<AppAccount>("/api/app/account");
    if (mine !== newest.current) return true;
    if (answer.ok && isAccount(answer.data)) {
      setAccount(answer.data);
      setProblem(null);
      // What was typed and not saved gives way to what the server now says. Unless something was typed or chosen
      // meanwhile (a new name, while the reminders were being saved): that stays on the screen.
      if (edits.current === since) {
        setName(null);
        setZone(null);
        setChoosing(false);
        setReminders(null);
        setCalendar(null);
      }
      // The rest of the app shows the name and time zone the server has just confirmed. The opening question is not
      // asked again for it. (Only for the person this reading was asked as: see `withDetails`.)
      if (myId) nowCalled(myId, { name: answer.data.details.name.value, timeZone: answer.data.details.zone.saved });
      return true;
    }
    setProblem(answer.ok ? UNREACHABLE : answer.message);
    // Not for this person as things stand (signed out, "18 and terms" owed again, this copy too old). What was on
    // the screen (an email address, the people they blocked) goes at once, whether or not the opening question then
    // gets through; that question says where they belong.
    if (!answer.ok && answer.code !== "unreachable") {
      setAccount(null);
      void askOpening();
    }
    return false;
  }, [askOpening, nowCalled, myId]);

  useFocusEffect(
    useCallback(() => {
      void read();
      return () => {
        // Leaving this place: an answer still on its way is no longer used.
        newest.current++;
      };
    }, [read]),
  );

  /** Sends one step, says the server's sentence about it, and reads everything again. */
  async function step(key: string, path: string, body: Record<string, unknown>) {
    if (busy) return;
    setBusy(key);
    setSaid(null);
    // What is typed from here on, while this step is under way, is not taken off the screen by the reading that follows it.
    const since = edits.current;
    // An answer that cannot be read, or that never came, is "not known": the step may have been done. A refusal is
    // the server's own sentence.
    const words = saidAfterStep(await ask<AppAccountDone>(`/api/app/account/${path}`, { body }));
    // What was on the screen may no longer be so. If it cannot be read again, it is taken away: the screen then says
    // what the step answered, and offers to read again, and shows nothing from before as standing.
    if (!(await read(since))) setAccount(null);
    // Said once the screen shows how things stand now, so that the sentence and the screen agree.
    setSaid(words);
    setBusy(null);
  }

  /** Ends this phone's session on the server and wipes what the phone kept. The first screens open at once. */
  async function leave() {
    setLeaving(true);
    setNotOut(!(await signOutHere()));
    setLeaving(false);
  }

  const details = account?.details ?? null;
  const shownZone = details ? (zone ?? startZone(details.zone.saved, phoneTimeZone(), details.zone.zones)) : "";
  const own = account?.photo.own ?? null;
  const remindersOn = reminders ?? account?.notifications.reminders.on ?? false;
  // "Email me calendar invitations for my calls" (plans/145, part 1). A server from before it sends no such switch, and none is shown.
  const calendarSwitch = account?.notifications.calendar ?? null;
  const calendarOn = calendar ?? calendarSwitch?.on ?? false;

  return (
    <Page
      title="Account"
      said={said}
      refreshing={pulling}
      onRefresh={() => {
        // Not while a step is under way: its own reading must be the newest, so that it is the one that counts.
        if (busy) return;
        setPulling(true);
        // The opening question too: the pause notice and the "Delete my account" link follow it (plans/61-walk-findings.md).
        void askOpening();
        void read().finally(() => setPulling(false));
      }}
    >
      {/* A paused account: the fixed sentences of part 09a, as on the home screen. Never the stored reason. */}
      {me?.paused ? <Notice>{pausedWords(start?.supportEmail ?? "").join("\n\n")}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {/* With the account on the screen, what could not be read is said beside it; without it, in its place. */}
      {account && problem ? <Notice>{problem}</Notice> : null}
      {!account ? problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading /> : null}

      {account && details ? (
        <>
          <Card>
            <Heading>{details.title}</Heading>
            <Field
              label={details.name.label}
              value={name ?? details.name.value}
              onChangeText={(typed) => {
                edits.current++;
                setName(typed);
              }}
              autoComplete="name" textContentType="name"
              maxLength={details.name.max}
            />
            <Words>
              {details.zone.label}: {zoneShown(shownZone, details.zone.common)}
            </Words>
            <TextLink
              label={choosing ? "Close the list" : "Change your time zone"}
              onPress={() => {
                edits.current++;
                setChoosing(!choosing);
              }}
            />
            {choosing ? (
              <ZoneList
                common={details.zone.common}
                zones={details.zone.zones}
                value={shownZone}
                onTouch={() => {
                  edits.current++;
                }}
                onPick={(one) => {
                  edits.current++;
                  setZone(one);
                  setChoosing(false);
                }}
              />
            ) : null}
            <Button label={details.save} busy={busy === "details"} disabled={busy !== null} onPress={() => void step("details", "details", { name: name ?? details.name.value, timeZone: shownZone })} />
          </Card>

          <Card>
            <Heading>{account.photo.title}</Heading>
            {/* What a host was sent in place of her photo part until 15 December 2026: a sentence that leads to her Hosting screens. She has her photo part here now. */}
            {account.photo.onHosting ? <TextLink label={account.photo.onHosting} onPress={() => router.push("/hosting/photo")} /> : null}
            {own?.locked ? <Words>{own.locked}</Words> : null}
            {/* Still said with the photo locked: who sees the accounts the person has connected (plans/132). */}
            {own?.locked && own.intro ? <Words soft>{own.intro}</Words> : null}
            {own && !own.locked ? (
              <>
                <Photo photoId={own.id} name={details.name.value} />
                <Sentence parts={own.from} />
              </>
            ) : null}
            {account.photo.open ? <Button label={account.photo.open} kind="plain" onPress={() => router.push("/photo")} /> : null}
          </Card>

          <Card>
            <Heading>{account.ratings.title}</Heading>
            <Words soft>{account.ratings.words}</Words>
            {account.ratings.lines.map((line) => (
              <Words key={line}>{line}</Words>
            ))}
          </Card>

          <Card>
            <Heading>{account.identity.title}</Heading>
            <Words>{account.identity.words}</Words>
            {account.identity.button ? <Button label={account.identity.button} kind="plain" onPress={() => router.push("/identity")} /> : null}
            <Words soft>{account.identity.small}</Words>
          </Card>

          <Card>
            <Heading>{account.password.title}</Heading>
            <Button label={account.password.button} kind="plain" onPress={() => router.push("/password")} />
          </Card>
        </>
      ) : null}

      {/* A person's own memberships: always here, whatever is switched on for the apps (plans/45-phone-apps/13-memberships.md, decision 2). */}
      {/* A person's two lists, as the website has them in its top line (plans/45-phone-apps/17-contacts-and-following.md). */}
      <Button label="Hosts you follow" kind="plain" onPress={() => router.push("/following")} />
      <Button label="People you have talked to" kind="plain" onPress={() => router.push("/contacts")} />
      <Button label="Your memberships" kind="plain" onPress={() => router.push("/memberships")} />
      <Button label="Your cards" kind="plain" onPress={() => router.push("/cards")} />
      {/* Hosting, for everyone: a host's profile and rules, and where someone who is not a host applies (plans/45-phone-apps/14-becoming-a-host.md). */}
      <Button label="Hosting" kind="plain" onPress={() => router.push("/hosting")} />
      {/* A host's own membership and her members, for someone with a host profile: there whatever is switched on for the apps, so that she can always see whom she takes payments from, and stop (plans/45-phone-apps/13b-a-hosts-memberships.md). */}
      {me?.host ? <Button label="Hosting: your membership" kind="plain" onPress={() => router.push("/host-membership")} /> : null}
      {/* The connection check on a screen of its own, for any time (plans/45-phone-apps/09c-the-connection-check.md, decision 3). */}
      <Button label={checkWords("app").start} kind="plain" onPress={() => router.push("/connection-check")} />

      {account ? (
        <>
          <Card>
            <Heading>{account.notifications.title}</Heading>
            <Words soft>{account.notifications.words}</Words>
            <Tick
              label={account.notifications.reminders.label}
              checked={remindersOn}
              onChange={(on) => {
                edits.current++;
                setReminders(on);
              }}
            />
            <Words soft>{account.notifications.reminders.also}</Words>
            <Button label={account.notifications.save} kind="plain" busy={busy === "reminders"} disabled={busy !== null} onPress={() => void step("reminders", "reminders", { on: remindersOn })} />
            {/* The second switch, with a step of its own, as on the website's page. */}
            {calendarSwitch ? (
              <>
                <Tick
                  label={calendarSwitch.label}
                  checked={calendarOn}
                  onChange={(on) => {
                    edits.current++;
                    setCalendar(on);
                  }}
                />
                <Button label={account.notifications.save} kind="plain" busy={busy === "calendar"} disabled={busy !== null} onPress={() => void step("calendar", "calendar", { on: calendarOn })} />
              </>
            ) : null}
          </Card>

          <Card>
            <Heading>{account.blocked.title}</Heading>
            {account.blocked.none ? <Words soft>{account.blocked.none}</Words> : null}
            {account.blocked.list.map((person) => (
              <Fragment key={person.id}>
                <Words>{person.name}</Words>
                <Button label={account.blocked.unblock} kind="plain" busy={busy === `unblock:${person.id}`} disabled={busy !== null} onPress={() => void step(`unblock:${person.id}`, "unblock", { id: person.id })} />
              </Fragment>
            ))}
          </Card>
        </>
      ) : null}

      <Button label="Sign out" kind="plain" busy={leaving} onPress={() => void leave()} />
      {notOut ? <Notice>Signing out did not work on this phone. Please try again.</Notice> : null}
      {/* The last button, only while the server says deleting is switched on; until then, the website's sentence about closing an account. */}
      {toDelete ? <Button label={toDelete} kind="plain" onPress={() => router.push("/delete-account")} /> : account ? <Words soft>{account.close}</Words> : null}
      <Words soft>
        App version {APP_VERSION}.{TEST_SCREENS ? ` Server: ${SERVER || "not set"}.` : ""}
      </Words>
      {TEST_SCREENS ? (
        <Card>
          <Heading>Test screens</Heading>
          <Words soft>Only in a test build.</Words>
          <Button label="Check the kits" kind="plain" onPress={() => router.push("/dev/kit-check")} />
          <Button label="The look" kind="plain" onPress={() => router.push("/dev/look")} />
          <Button label="Notifications" kind="plain" onPress={() => router.push("/dev/notices")} />
        </Card>
      ) : null}
    </Page>
  );
}
