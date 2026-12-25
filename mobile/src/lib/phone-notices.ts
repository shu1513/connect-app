/**
 * Notifications on this phone (plans/45-phone-apps/12-notifications.md, third piece): Android's
 * channels, what is shown while the app is at the front, asking for permission, this phone's
 * registration with the server, and where a touched notification leads.
 *
 * What a notification is about is never known here. It carries an id of its own and nothing
 * else; when it is touched, the server is asked where it leads, for whoever is signed in, and the
 * screen it names asks the server itself.
 *
 * What the app says here by itself follows the app's language (the area "phone-notice-app",
 * plans/171, part 5, piece 5m): the little box before the phone's own question, the names of
 * Android's channels, the sentence for a notification that is over. What a notification from the
 * server says is the server's, in the language of the account.
 *
 * **No real address yet.** Connect has no project at the outside service and no Apple or Google
 * account, so this copy cannot fetch the address notifications are sent to. In a test build a
 * made-up address stands in, so that registering, touching and signing out can be tried; any
 * other copy registers nothing. Fetching the real address goes into `addressOfThisPhone` once
 * those accounts exist (and `enableRemoteNotifications` in app.json is switched on).
 */
import * as Notifications from "expo-notifications";
import { AndroidImportance, SchedulableTriggerInputTypes } from "expo-notifications";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppNoticeOpened, AppPhoneRegistered } from "../../../src/lib/app-door/types";
import { ask } from "./api";
import { PLATFORM, TEST_SCREENS } from "./config";
import { languageNow, wordsNow } from "./language";
import { afterFreshSignIn, CHANNELS, isKeptPhone, isNoticeOpened, isUrgent, isUuid, leadsTo, makeId, mayAsk, nextStep, noticeIdOf, NOW_SOUND, type KeptPhone } from "./phone-notice-rules";
import { forgetTheRing } from "./straight-in";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { whySaid, type AskedAs } from "../../../src/lib/home/phone-notice-app-words";

/** This phone's registration, as the phone keeps it. */
const KEPT_KEY = "connect.phone";
/** That the app has asked this phone for permission once (the camera check's "Join" shares it). */
const ASKED_KEY = "connect.notices-asked";
/** The made-up address of a test build. */
const STAND_IN_KEY = "connect.phone-stand-in";

/** Marks a notification the app makes for itself, only to sound once while it is at the front. */
const OWN_SOUND = "sound";

// While the app is at the front. Someone asking for a call now is shown like every other notification, but
// without its sound: no half a minute of ringing over a screen the host is looking at. (Where the app's own look
// has already put the request on the screen, lib/now.tsx, the phone has vibrated and sounded once, plainly.)
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const own = (notification.request.content.data as { own?: unknown } | undefined)?.own === OWN_SOUND;
    if (own) return { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: true, shouldSetBadge: false };
    return { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: !isUrgent(notification), shouldSetBadge: false };
  },
});

/**
 * Android's channels, made when the app starts, before anything could be sent: a
 * notification that names a channel the phone does not have is not shown. (An iPhone has none.)
 *
 * Their names show in the phone's own settings, and follow the app's language: made again when the
 * language in effect changes (the app's frame asks). A channel is known by its id, which never
 * changes. For one the phone already has, Android takes the new name and leaves everything else as
 * the person set it: the package's own note says that only a channel's name and description can be
 * changed once it was made (expo-notifications, setNotificationChannelAsync).
 */
export async function makeChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNELS.urgent, { name: wordsNow("phone-notice-app").channelNow, importance: AndroidImportance.MAX, sound: NOW_SOUND, vibrationPattern: [0, 400, 200, 400] });
    // "My calls" is the call screens' word, and "Messages" the name of the place at the bottom: each stands once.
    await Notifications.setNotificationChannelAsync(CHANNELS.ordinary, { name: wordsNow("call").myCalls, importance: AndroidImportance.DEFAULT });
    // A channel of its own for a new message from a host or a customer, so a person can quieten it by itself.
    await Notifications.setNotificationChannelAsync(CHANNELS.messages, { name: wordsNow("frame").messages, importance: AndroidImportance.DEFAULT });
  } catch {
    // Tried again the next time the app starts.
  }
}

// ---------------------------------------------------------------------------
// Asking for permission
// ---------------------------------------------------------------------------

/** Whether the app has asked this phone before. A phone that cannot say counts as asked: better not to ask than to ask twice. */
export async function noticesAskedBefore(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(ASKED_KEY)) === "1";
  } catch {
    return true;
  }
}

export async function noteNoticesAsked(): Promise<void> {
  await SecureStore.setItemAsync(ASKED_KEY, "1").catch(() => {});
}

async function allowed(): Promise<boolean> {
  return Notifications.getPermissionsAsync().then(
    (now) => now.granted,
    () => false,
  );
}

/**
 * One of the moments at which the app asks (decision 6): a host switching "available now"
 * on, a customer who has just sent a request, and a person who has just sent their first message. One sentence on why, then the phone's own
 * question, once; after that the answer is the person's. Whatever the answer, and whatever goes
 * wrong here, the step the person was taking goes on.
 */
export async function askForNotices(who: AskedAs, me: string): Promise<void> {
  // One question at a time, whoever asks: two moments at once must not both pass the look below.
  if (asking) return;
  asking = true;
  try {
    const now = await Notifications.getPermissionsAsync();
    if (!mayAsk({ granted: now.granted, canAskAgain: now.canAskAgain, askedBefore: await noticesAskedBefore() })) return;
    // In the app's language. "Continue" is the sign-in screens' word.
    const words = wordsNow("phone-notice-app");
    await new Promise<void>((resolve) => askAt(words.title, whySaid(words, who, languageNow()), [{ text: wordsNow("sign-in").goOn, onPress: () => resolve() }]));
    await noteNoticesAsked();
    phoneAsking = true;
    const got = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }).finally(() => {
      phoneAsking = false;
    });
    if (got.granted) void syncPhone(me);
  } catch {
    // The phone could not be asked: nothing was refused, and nothing is registered.
  } finally {
    asking = false;
  }
}
let asking = false;
/**
 * True only while the phone's own permission question is open. On Android that question puts the app in the
 * "background" although the person has not left it: lib/now.tsx must not take that for leaving.
 */
let phoneAsking = false;
export function phoneIsAsking(): boolean {
  return phoneAsking;
}

// ---------------------------------------------------------------------------
// This phone's registration
// ---------------------------------------------------------------------------

async function readKept(): Promise<KeptPhone | null> {
  try {
    const kept: unknown = JSON.parse((await SecureStore.getItemAsync(KEPT_KEY)) ?? "null");
    return isKeptPhone(kept) ? kept : null;
  } catch {
    return null;
  }
}

/** Gives back whether the phone really kept it. */
async function writeKept(kept: KeptPhone | null): Promise<boolean> {
  try {
    if (kept) await SecureStore.setItemAsync(KEPT_KEY, JSON.stringify(kept));
    else await SecureStore.deleteItemAsync(KEPT_KEY);
    return true;
  } catch {
    return false;
  }
}

/** The address notifications for this phone are sent to, or null: see the note at the top of this file. */
async function addressOfThisPhone(): Promise<string | null> {
  if (!TEST_SCREENS) return null;
  try {
    const kept = await SecureStore.getItemAsync(STAND_IN_KEY);
    if (isUuid(kept)) return kept;
    const made = makeId();
    await SecureStore.setItemAsync(STAND_IN_KEY, made);
    return made;
  } catch {
    return null;
  }
}

/** One at a time, in the order asked: a registration and an ending never cross. */
let turn: Promise<void> = Promise.resolve();

/**
 * Brings this phone's registration in line with who is signed in (null: nobody). Called after
 * every answer to the app's opening question, when someone signs out, and after permission was
 * given. An ending that could not be sent is kept on the phone and sent the next time; ending
 * needs no sign-in. Never throws.
 *
 * The phone makes up its registration's id and writes it down BEFORE it asks the server, and the
 * server gives the row that id. So whatever becomes of the answer (lost on the way, the app
 * closed in that moment), the phone can still name the registration when it has to be ended.
 */
export function syncPhone(me: string | null): Promise<void> {
  signedIn = me;
  turn = turn.then(() => sync(me)).catch(() => {});
  return turn;
}
/** Who the app last said is signed in and at home in it (null: nobody), noted the moment it says so and not when its step's turn comes. */
let signedIn: string | null = null;

async function sync(me: string | null): Promise<void> {
  // At most an ending and then a registration (somebody else has signed in on this phone).
  for (let round = 0; round < 2; round++) {
    const kept = await readKept();
    const step = nextStep(kept, me, me !== null && (await allowed()));
    if (step === "nothing") return;
    if (step === "end" && kept) {
      // Noted first: if the app is closed before the server has heard, the ending is still owed when it opens again.
      if (!kept.ending) await writeKept({ ...kept, ending: true });
      const ended = await ask<{ ended?: unknown }>("/api/app/phones/end", { body: { phone: kept.phone, address: kept.address } });
      // Only the server's own "ended" takes the owed ending away.
      if (!ended.ok || ended.data?.ended !== true) return;
      await writeKept(null);
      continue;
    }
    // A try the server never answered is made again as it was; otherwise a new one is written down first.
    const address = kept?.address ?? (await addressOfThisPhone());
    if (!address || me === null) return;
    const mine: KeptPhone = kept ?? { phone: makeId(), address, userId: me, confirmed: false, ending: false };
    if (!kept && !(await writeKept(mine))) return;
    const registered = await ask<AppPhoneRegistered>("/api/app/phones", { body: { address, platform: PLATFORM, phone: mine.phone } });
    if (registered.ok && isUuid(registered.data?.phone)) await writeKept({ ...mine, phone: registered.data.phone, confirmed: true });
    return;
  }
}

/**
 * After a new password (plans/45-phone-apps/18-the-account-page.md). The server has ended every
 * sign-in of this person and given this phone a fresh one, and a registration counts only for the
 * sign-in it was made in: left alone, this phone would get no notification any more, and would
 * not notice, since it holds a confirmed registration for the same person. So what the phone
 * keeps becomes a new registration with an id of its own, written down before the server is asked,
 * and the ordinary step registers the phone in the fresh sign-in. If that answer is lost, the
 * next step asks again under the same id.
 *
 * Asked for the moment the password was changed, whatever screen is in front by then. When its
 * turn comes it looks who is signed in: if that person has signed out meanwhile (or somebody else
 * has signed in), it does nothing, and the ordinary step for whoever is there now does its work.
 * Never throws.
 */
export function registerPhoneAfresh(me: string): Promise<void> {
  turn = turn
    .then(async () => {
      if (signedIn !== me) return;
      const renewed = afterFreshSignIn(await readKept(), me, makeId());
      // If the phone could not write the new registration down, the step below would see "all is well" and do nothing: tried again at the next new password.
      if (renewed && !(await writeKept(renewed))) return;
      await sync(me);
    })
    .catch(() => {});
  return turn;
}

/** For the test screen: what this phone keeps about its registration. */
export const keptPhone = readKept;

// ---------------------------------------------------------------------------
// A touched notification
// ---------------------------------------------------------------------------

/**
 * Asks the server where a touched notification leads, and goes there. Anything but a whole answer
 * leads to one sentence that says nothing of what it was. `who` touched it, and `still`: their
 * screens are still the ones that are open. An answer that comes back after they have gone is
 * dropped: nothing of theirs is shown or opened on the next person's screens.
 */
async function follow(notice: string | null, who: string, still: () => boolean): Promise<void> {
  const kept = await readKept();
  const mine = kept && kept.confirmed && !kept.ending && kept.userId === who ? kept : null;
  const answer = notice && mine ? await ask<AppNoticeOpened>("/api/app/phones/notice", { body: { phone: mine.phone, notice } }) : null;
  if (!still()) return;
  if (!answer || !answer.ok || !isNoticeOpened(answer.data)) {
    askAt(APP_NAME, answer && !answer.ok && answer.code === "unreachable" ? answer.message : wordsNow("phone-notice-app").over);
    return;
  }
  // (A touch on a notification is another way in than the ring: the call it leads to shows "Join". plans/151, part 3.)
  forgetTheRing();
  const leads = leadsTo(answer.data);
  if ("words" in leads) askAt(APP_NAME, leads.words);
  else if ("call" in leads) router.push({ pathname: "/results", params: { call: leads.call } });
  else if ("person" in leads) router.push({ pathname: "/contacts", params: { person: leads.person } });
  else if ("kept" in leads) router.push({ pathname: "/book/[handle]", params: { handle: leads.handle, kept: leads.kept } });
  else if ("handle" in leads) router.push({ pathname: "/h/[handle]", params: { handle: leads.handle } });
  else if ("id" in leads) router.push({ pathname: leads.to, params: { id: leads.id } });
  else router.push(leads.to);
}

/**
 * In the app's frame. `who`: the signed-in person whose screens are open, null when nobody's
 * are (signed out, or still at "18 and terms"), undefined while the app does not know yet.
 *
 * A touch is followed only for someone whose screens are open. One made while nobody's are is
 * dropped, so that it is not followed later for whoever signs in next.
 */
export function useTouchedNotices(who: string | null | undefined): void {
  const followed = useRef<string | null>(null);
  const open = useRef(who);
  useEffect(() => {
    open.current = who;
    if (who === undefined) return;
    const touched = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const key = `${response.notification.request.identifier}:${response.notification.date}`;
      Notifications.clearLastNotificationResponse();
      if (who === null || followed.current === key) return;
      followed.current = key;
      // The app's own sound carries nothing and leads nowhere.
      if ((response.notification.request.content.data as { own?: unknown } | undefined)?.own === OWN_SOUND) return;
      void follow(noticeIdOf(response.notification.request.content.data), who, () => open.current === who);
    };
    // The touch that opened the app, if one did.
    touched(Notifications.getLastNotificationResponse());
    const listening = Notifications.addNotificationResponseReceivedListener(touched);
    return () => listening.remove();
  }, [who]);
}

// ---------------------------------------------------------------------------
// Someone asking for a call now
// ---------------------------------------------------------------------------

/** Takes "someone is asking for a call now" off the phone again, once the app has seen that nobody is asking any more. */
export async function clearUrgent(): Promise<void> {
  try {
    for (const shown of await Notifications.getPresentedNotificationsAsync()) if (isUrgent(shown)) await Notifications.dismissNotificationAsync(shown.request.identifier);
  } catch {
    // It goes when it is touched or swiped away.
  }
}

/**
 * A plain sound, once, for a request that arrives while the app is at the front (the screen
 * already shows it). Made as a notification of the app's own that is never shown: nothing else
 * installed in the app can play a sound. Silent on a phone that does not allow notifications.
 */
export async function soundOnce(): Promise<void> {
  try {
    if (!(await allowed())) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: APP_NAME, body: wordsNow("phone-notice-app").askingNow, sound: true, data: { own: OWN_SOUND } },
      trigger: Platform.OS === "android" ? { channelId: CHANNELS.ordinary } : null,
    });
  } catch {
    // The phone has vibrated, and the request is on the screen.
  }
}

// ---------------------------------------------------------------------------
// For the test screen only
// ---------------------------------------------------------------------------

/**
 * Makes the phone itself show a notification in a few seconds, as the outside service would
 * deliver it: the look, the sound and the channel can then be seen and heard without one. The
 * words are samples typed here, in English as the whole test screen is; the real ones are the server's.
 */
export async function showSample(kind: "urgent" | "ordinary" | "message", notice: string | null, seconds = 5): Promise<void> {
  const urgent = kind === "urgent";
  await Notifications.scheduleNotificationAsync({
    content: {
      title: APP_NAME,
      body: urgent ? "Someone is asking for a call now." : kind === "message" ? "You have a new message." : "You have a call soon.",
      sound: urgent ? NOW_SOUND : true,
      ...(urgent ? { interruptionLevel: "timeSensitive" as const } : {}),
      data: notice ? { notice } : {},
    },
    trigger: { type: SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: urgent ? CHANNELS.urgent : kind === "message" ? CHANNELS.messages : CHANNELS.ordinary },
  });
}

/** Lets the app ask for permission again, to try the two moments more than once. */
export async function forgetNoticesAsked(): Promise<void> {
  await SecureStore.deleteItemAsync(ASKED_KEY).catch(() => {});
}
