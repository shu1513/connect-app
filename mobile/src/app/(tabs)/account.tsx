import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Fragment, useCallback, useRef, useState } from "react";
import { AppState, Linking, Platform, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppAccount, AppAccountDone, AppConnectCalendarDone } from "../../../../src/lib/app-door/types";
import { CALENDAR_WAYS, calendarStart, isAccount, saidAfterStep, startZone, subscribeStart, type CalendarWay } from "@/lib/account-rules";
import { ask, unreachable as cannotReach } from "@/lib/api";
import { APP_VERSION, SERVER, TEST_SCREENS } from "@/lib/config";
import { deleteLink } from "@/lib/delete-rules";
import { useLanguage, useWords } from "@/lib/language";
import { useOpening } from "@/lib/opening";
import { pausedWords } from "@/lib/opening-rules";
import { zoneShown } from "@/lib/where-rules";
import { Photo } from "@/ui/photo";
import { TopPhoto } from "@/ui/top-photo";
import { Button, Card, Field, Heading, Loading, Notice, Page, Problem, QuietLink, TextLink, Tick, Words } from "@/ui/pieces";
import { ZoneList } from "@/ui/zone-list";
import { say } from "../../../../src/lib/home/say";

/** The phone's own time zone, as the phone names it; null if it will not say. */
function phoneTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * The try the person is at Google or Microsoft for, to connect their calendar, if any (the server's id of it). Kept
 * here, not in the screen: the way back from Google's page can draw this screen anew, and whichever drawing the
 * person is on when they are back asks what became of the try, once.
 */
let atGoogle: {
  tryId: string;
  /** Which calendar: the try is asked about at that service's address. */
  way: CalendarWay;
  /** Who pressed the button: nobody else's sign-in ever asks about this try. */
  owner: string;
  /** The question under way, so that two reasons to ask at the same moment ask once. */
  asking: ReturnType<typeof ask<AppConnectCalendarDone>> | null;
  /** How often the server has said that Google is still being asked. */
  waits: number;
  /**
   * An iPhone's sheet with Google's page is still up. The try is not asked about meanwhile: asking about a try
   * nobody has come back for ends it, and the person may be in the middle of Google's screen.
   */
  sheetUp: boolean;
} | null = null;
/** While Google is still being asked, the try is asked about again this often, for a minute at most (the server gives a return no longer). */
const ASK_AGAIN_MS = 3000;
const ASK_AGAIN_TIMES = 20;

/**
 * Account (plans/45-phone-apps/18-the-account-page.md): the website's account page on a phone, in
 * the website's order. A person's details, photo, ratings and ID; the way to a new password, to
 * their memberships and to Hosting; reminders and calendar invitations by email; "My calendar", where a Google
 * Calendar is connected without leaving the app (plans/145, part 3); the people they blocked; signing out; and, while
 * the server says it is switched on, the way to "Delete my account" (part 19).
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
  // The screen's own few words, in the language the server answers in (plans/171). Everything else here is the server's.
  const language = useLanguage();
  const app = useWords("app");
  const frame = useWords("frame");
  // "Test my connection" is the Hosting screen's word (the area "hosting"): a sentence stands once.
  const testConnection = useWords("hosting").testConnection;
  // "My social media accounts": the name the website's part has, and the screens it opens.
  const accountsTitle = useWords("accounts").title;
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
  /** Whether this screen is the one in front, and its timer for asking about a try at Google again. */
  const focused = useRef(false);
  /** The person was handed to Apple's Calendar and is not back yet. */
  const atApple = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    setProblem(answer.ok ? cannotReach() : answer.message);
    // Not for this person as things stand (signed out, "18 and terms" owed again, this copy too old). What was on
    // the screen (an email address, the people they blocked) goes at once, whether or not the opening question then
    // gets through; that question says where they belong.
    if (!answer.ok && answer.code !== "unreachable") {
      setAccount(null);
      void askOpening();
    }
    return false;
  }, [askOpening, nowCalled, myId]);

  /**
   * Back from Google's page: the server's sentence about that try (nothing when the calendar was connected: the
   * screen's own line says so), and everything read again. The try is forgotten only once the server has answered
   * with how it ended: with no connection it is asked about again on the next visit, and while Google is still
   * being asked, every few seconds. Says whether it read the screen (false: there was nothing to ask).
   */
  const backFromGoogle = useCallback(
    async function back(): Promise<boolean> {
      const mine = atGoogle;
      if (!mine) return false;
      // Somebody else is signed in on this phone by now: the try is not theirs to ask about.
      if (mine.owner !== myId) {
        atGoogle = null;
        return false;
      }
      if (mine.sheetUp) return false;
      const asking = (mine.asking ??= ask<AppConnectCalendarDone>(`${CALENDAR_WAYS[mine.way].door}/done`, { body: { tryId: mine.tryId } }));
      const answer = await asking;
      if (mine.asking === asking) mine.asking = null;
      const unreachable = !answer.ok && answer.code === "unreachable";
      const again = answer.ok && answer.data?.again === true && mine.waits < ASK_AGAIN_TIMES;
      if (atGoogle === mine && !unreachable && !again) atGoogle = null;
      await read();
      if (again) {
        // Nothing is said meanwhile. Asked again only by the screen in front, and only by one timer.
        if (atGoogle === mine && focused.current && !timer.current) {
          mine.waits += 1;
          timer.current = setTimeout(() => {
            timer.current = null;
            void back();
          }, ASK_AGAIN_MS);
        }
        return true;
      }
      setSaid(answer.ok ? (typeof answer.data?.said === "string" && answer.data.said !== "" ? answer.data.said : null) : unreachable ? app.notKnown : answer.message);
      return true;
    },
    [myId, read, app.notKnown],
  );

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      // With a try at Google under way, the try is asked about (which reads the screen too); otherwise the screen is read as always.
      void backFromGoogle().then((asked) => (asked ? undefined : read()));
      // An Android phone shows Google's page on top of the app, in the app's own window (`createTask: false` below),
      // so the app is in front again only when that page was closed. (An iPhone's sheet is part of the app: there
      // the step itself waits for the sheet to close.)
      const state = AppState.addEventListener("change", (now) => {
        if (now === "active" && atGoogle && Platform.OS !== "ios") void backFromGoogle();
        // Back from Apple's Calendar: the screen is read again, so "Subscribed" shows without a pull.
        if (now === "active" && atApple.current) {
          atApple.current = false;
          void read();
        }
      });
      // The page Google's sign-in ends on has a link back into the app. On an iPhone the sheet is still up when
      // that link is pressed: it is closed, and the step that waits for it then asks about the try.
      // Only that link (it leads to this very screen): another link into the app must not close Google's page
      // under the person's hands.
      const link = Linking.addEventListener("url", ({ url }) => {
        const toHere = /(^|[/:])account$/.test(url.replace(/[?#].*$/, "").replace(/\/+$/, ""));
        if (atGoogle && Platform.OS === "ios" && toHere) void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
      });
      return () => {
        focused.current = false;
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        state.remove();
        link.remove();
        // Leaving this place: an answer still on its way is no longer used.
        newest.current++;
      };
    }, [read, backFromGoogle]),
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
    const words = saidAfterStep(await ask<AppAccountDone>(`/api/app/account/${path}`, { body }), app.notKnown);
    // What was on the screen may no longer be so. If it cannot be read again, it is taken away: the screen then says
    // what the step answered, and offers to read again, and shows nothing from before as standing.
    if (!(await read(since))) setAccount(null);
    // Said once the screen shows how things stand now, so that the sentence and the screen agree.
    setSaid(words);
    setBusy(null);
  }

  /**
   * "Connect Google Calendar" or "Connect Outlook" (plans/145, parts 3 and 4; decision 7 of the plan's overview):
   * the server starts the try and names the service's own page, which opens in the phone's browser sheet. Only
   * ever an address of Google's or Microsoft's own sign-in (`calendarStart`). On an iPhone the step waits until the sheet is closed; an Android phone comes back to the
   * app by itself, and the question about the try is asked then. `notOpened`: the server's sentence for a phone
   * that opened nothing.
   */
  async function connectCalendar(notOpened: string, way: CalendarWay) {
    if (busy || !myId) return;
    setBusy(`${way}-calendar`);
    setSaid(null);
    const answer = await ask<unknown>(`${CALENDAR_WAYS[way].door}/start`, { body: {} });
    const started = answer.ok ? calendarStart(answer.data, way) : null;
    if (!started) {
      // Refused, not reached, or an answer that names no page of Google's: nothing was opened and nothing changed.
      if (!(await read())) setAccount(null);
      setSaid(answer.ok ? notOpened : answer.code === "unreachable" ? cannotReach() : answer.message);
      setBusy(null);
      return;
    }
    const mine = (atGoogle = { tryId: started.tryId, way, owner: myId, asking: null, waits: 0, sheetUp: Platform.OS === "ios" });
    // Only ever the phone's browser sheet, never its ordinary browser: the app must know when the page is closed.
    // (An iPhone answers when the sheet is closed; an Android phone as soon as the page is open.)
    const opened = await WebBrowser.openBrowserAsync(started.url, { createTask: false }).then(
      () => true,
      () => false,
    );
    mine.sheetUp = false;
    // What the try came to is said by `backFromGoogle`, now or when the person is back.
    if (!opened || Platform.OS === "ios") await backFromGoogle();
    if (!opened) setSaid(notOpened);
    setBusy(null);
  }

  /**
   * "Subscribe in Apple Calendar" (plans/145, part 5), on an iPhone or iPad only: the server names the address of
   * the person's own list, and the phone, handed it, asks "Subscribe?" in its Calendar. Only ever that address on
   * our own server (`subscribeStart`). Nothing is asked afterwards: the subscription counts once Apple's Calendar
   * has fetched the list, and this screen reads the account again whenever it is looked at.
   */
  async function subscribeApple(notOpened: string) {
    if (busy) return;
    setBusy("apple-calendar");
    setSaid(null);
    const answer = await ask<unknown>("/api/app/account/apple-calendar/start", { body: {} });
    const url = answer.ok ? subscribeStart(answer.data, SERVER) : null;
    const opened = url
      ? await Linking.openURL(url).then(
          () => true,
          () => false,
        )
      : false;
    if (opened) atApple.current = true;
    else setSaid(answer.ok ? notOpened : answer.code === "unreachable" ? cannotReach() : answer.message);
    setBusy(null);
  }

  /**
   * "Unlink", after the server's question ("Unlink Google Calendar?"), as beside a connected social account
   * (plans/137). Done, it says nothing: the line is gone, and the button is back.
   */
  function unlinkCalendar(unlink: { label: string; ask: string }) {
    askAt(unlink.ask, undefined, [
      { text: app.notNow, style: "cancel" },
      {
        text: unlink.label,
        style: "destructive",
        onPress: () =>
          void (async () => {
            if (busy) return;
            setBusy("google-calendar-unlink");
            setSaid(null);
            // One address unlinks whichever calendar is connected: a person has one.
            const answer = await ask<AppAccountDone>(`${CALENDAR_WAYS.google.door}/unlink`, { body: {} });
            if (!(await read())) setAccount(null);
            // Nothing is said for Google and Outlook; for Apple's Calendar the server has one sentence.
            setSaid(answer.ok ? answer.data.said || null : answer.code === "unreachable" ? app.notKnown : answer.message);
            setBusy(null);
          })(),
      },
    ]);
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
  // "My calendar" (plans/145, part 3): only where the server sends it. Every word is the server's.
  const yourCalendar = account?.yourCalendar ?? null;

  return (
    <Page
      title={app.account}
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
      {me?.paused ? <Notice>{pausedWords(start?.supportEmail ?? "", app, language).join("\n\n")}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {/* With the account on the screen, what could not be read is said beside it; without it, in its place. */}
      {account && problem ? <Notice>{problem}</Notice> : null}
      {!account ? problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading /> : null}

      {account && details ? (
        <>
          {/* Their photo at the top, with a small camera: pressing it opens the photo screen (the founder, 1 January 2027).
              A photo that was removed and reported has no screen to open: the sentence about it stands here instead. */}
          {account.photo.open ? (
            <TopPhoto photoId={own?.locked ? null : (own?.id ?? null)} name={details.name.value} label={account.photo.open} camera onPress={() => router.push("/photo")} />
          ) : own && !own.locked ? (
            // A paused account: the photo they have is still shown, with nothing to press (the server sends no way to change it).
            <Photo photoId={own.id} name={details.name.value} top />
          ) : null}
          {/* What a host was sent in place of her photo part until 15 December 2026: a sentence that leads to her Hosting screens. */}
          {account.photo.onHosting ? <TextLink label={account.photo.onHosting} onPress={() => router.push("/hosting/photo")} /> : null}
          {own?.locked ? <Words>{own.locked}</Words> : null}
          {/* Still said with the photo locked: who sees the accounts the person has connected (plans/132). */}
          {own?.locked && own.intro ? <Words soft>{own.intro}</Words> : null}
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
              label={choosing ? app.closeList : app.changeZone}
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

      {/* "Language" (plans/171): the language in effect under its own name, and the way to the list. Only while the
          server sends it, which is while there is a language to choose. */}
      {account?.language ? (
        <Card>
          <Heading>{account.language.title}</Heading>
          <Words>{account.language.name}</Words>
          <TextLink label={account.language.change} name={`${account.language.title}: ${account.language.change}`} onPress={() => router.push("/language")} />
        </Card>
      ) : null}

      {/* A person's own memberships: always here, whatever is switched on for the apps (plans/45-phone-apps/13-memberships.md, decision 2). */}
      {/* A person's two lists, as the website has them in its top line (plans/45-phone-apps/17-contacts-and-following.md). */}
      <Button label={app.following} kind="plain" onPress={() => router.push("/following")} />
      <Button label={app.contacts} kind="plain" onPress={() => router.push("/contacts")} />
      <Button label={app.memberships} kind="plain" onPress={() => router.push("/memberships")} />
      <Button label={app.cards} kind="plain" onPress={() => router.push("/cards")} />
      {/* "My social media accounts", for everyone, here and not under Hosting (the founder, 1 January 2027; plans/206):
          a host's screen has what is about her page too ("Use as my heading"), so she is led to hers. */}
      <Button label={accountsTitle} kind="plain" onPress={() => router.push(me?.host ? "/hosting/accounts" : "/accounts")} />
      {/* Hosting, for everyone: a host's profile and rules, and where someone who is not a host applies (plans/45-phone-apps/14-becoming-a-host.md). */}
      <Button label={app.hosting} kind="plain" onPress={() => router.push("/hosting")} />
      {/* A host's own membership and her members, for someone with a host profile: there whatever is switched on for the apps, so that she can always see whom she takes payments from, and stop (plans/45-phone-apps/13b-a-hosts-memberships.md). */}
      {me?.host ? <Button label={app.hostMembership} kind="plain" onPress={() => router.push("/host-membership")} /> : null}
      {/* The connection check on a screen of its own, for any time (plans/45-phone-apps/09c-the-connection-check.md, decision 3). */}
      <Button label={testConnection} kind="plain" onPress={() => router.push("/connection-check")} />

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

          {/* No sentence explains the button (the founder, 17 December 2026). "Unlink" is small grey words, not a button. */}
          {yourCalendar ? (
            <Card>
              <Heading>{yourCalendar.title}</Heading>
              {yourCalendar.line ? (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Words>{yourCalendar.line}</Words>
                  </View>
                  {yourCalendar.unlink ? <QuietLink label={yourCalendar.unlink.label} says={yourCalendar.unlink.ask.replace("?", "")} busy={busy === "google-calendar-unlink"} disabled={busy !== null} onPress={() => unlinkCalendar(yourCalendar.unlink!)} /> : null}
                </View>
              ) : null}
              {yourCalendar.connect ? <Button label={yourCalendar.connect} kind="plain" busy={busy === "google-calendar"} disabled={busy !== null} onPress={() => void connectCalendar(yourCalendar.notOpened, "google")} /> : null}
              {yourCalendar.outlook?.connect ? <Button label={yourCalendar.outlook.connect} kind="plain" busy={busy === "outlook-calendar"} disabled={busy !== null} onPress={() => void connectCalendar(yourCalendar.outlook!.notOpened, "outlook")} /> : null}
              {/* Apple's Calendar is on Apple's devices only: an Android phone has nothing that opens the list. */}
              {Platform.OS === "ios" && yourCalendar.apple?.connect ? <Button label={yourCalendar.apple.connect} kind="plain" busy={busy === "apple-calendar"} disabled={busy !== null} onPress={() => void subscribeApple(yourCalendar.apple!.notOpened)} /> : null}
            </Card>
          ) : null}

          {/* Only when somebody is blocked (the founder, 21 December 2026: less to read). */}
          {account.blocked.list.length > 0 || account.blocked.none ? (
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
          ) : null}
        </>
      ) : null}

      <Button label={frame.signOut} kind="plain" busy={leaving} onPress={() => void leave()} />
      {notOut ? <Notice>{app.signOutFailed}</Notice> : null}
      {/* The last button, only while the server says deleting is switched on; until then, the website's sentence about closing an account. */}
      {toDelete ? <Button label={toDelete} kind="plain" onPress={() => router.push("/delete-account")} /> : account ? <Words soft>{account.close}</Words> : null}
      <Words soft>
        {say(app.version, { version: APP_VERSION }, language)}{TEST_SCREENS ? ` Server: ${SERVER || "not set"}.` : ""}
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
