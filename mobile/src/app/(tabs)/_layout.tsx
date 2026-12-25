import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useEffect, useRef } from "react";
import { AppState, useWindowDimensions } from "react-native";
import { badgeWords, isPlace, messagesOn } from "@/lib/conversation-rules";
import { forgetHomeWord, sayOnHome } from "@/lib/home-word";
import { useDirection, useWords, wordsNow } from "@/lib/language";
import { askMessagesCount, forgetMessagesCount, useMessagesCount } from "@/lib/messages-count";
import { useOpening, useStart } from "@/lib/opening";
import { useColors } from "@/ui/theme";

/**
 * The places at the bottom of the app (plans/45-phone-apps/02-the-frame.md): Home, Search, Calls,
 * Messages, Account. A choice for phones: the website's top line also has Following and Hosting,
 * which are one touch from Home and from Account here.
 *
 * "Messages" (plans/45-phone-apps/17b-messages-between-two-people.md, decision 2) is there only
 * while the server says messages are on for the apps; a server that says nothing about it shows
 * four places, as before. The number on it is the server's: in how many conversations the other
 * person wrote something this person has not been shown. It is asked when the app opens or comes
 * to the front and whenever one of the places comes in front, which is also what happens after a
 * conversation's screen is left.
 *
 * Whenever one of the places comes in front, the opening question is asked again, quietly
 * (plans/61-walk-findings.md): a pause, its lifting, and the switches for "available now", messages
 * and "Delete my account" then show without the app being closed first. When "Messages" is taken
 * away while the app is open, the home screen says so once.
 *
 * An Android phone shows the names under all the icons, not only under the one that is open
 * (plans/75-easier-to-use.md, part 4), as an iPhone always does. At the phone's largest text sizes
 * it shows the icons without the names, which would be cut ("Mess…"); a screen reader still says
 * each name. (An iPhone does not enlarge these names.)
 *
 * The names are said in the language in effect (plans/171-the-app-in-your-language/02-a-customers-way.md, piece
 * 2b): "Home" and "Messages" are the website's top bar's own words, the others the apps' own.
 *
 * In a language written from the right (Arabic) the places run from the right: "Home" stands at the right
 * (plans/171, part 6, rule 9). The bar is the phone's own piece, so it is told the direction itself: the tab
 * library's own setting (`direction` of react-native-screens' tab host, handed through `unstable_nativeProps`).
 * It is told "ltr" or "rtl" outright, never left to the phone: the phone's own language may be read the other
 * way than the app's. The places are handed over in the same order as ever, so which place is which (its name,
 * the one in front, the number on "Messages", a link from outside) does not change.
 */
/** From this text size on (the phone's setting; 1 is the ordinary size), the names under the icons no longer fit. */
const LARGE_TEXT = 1.3;

export default function Places() {
  const colors = useColors();
  const on = messagesOn(useStart());
  const { refresh: askOpening } = useOpening();
  const { fontScale } = useWindowDimensions();
  const badge = badgeWords(useMessagesCount());
  const path = usePathname();
  const atPlace = isPlace(path);
  const words = useWords("app");
  const frame = useWords("frame");
  // "My calls": the list's own name, as the website says it (plans/177, part 2).
  const call = useWords("call");
  const direction = useDirection();

  useEffect(() => {
    if (!on) {
      forgetMessagesCount();
      return undefined;
    }
    if (atPlace) void askMessagesCount();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void askMessagesCount();
    });
    return () => listener.remove();
  }, [on, atPlace, path]);
  // These places are made anew when the signed-in person changes: the number of the person before is dropped with them.
  useEffect(
    () => () => {
      forgetMessagesCount();
      forgetHomeWord();
    },
    [],
  );

  // A place came in front (also on coming back from another screen): what the server says about this person and
  // the switches is read again. No timer and no push: only when a place is looked at.
  useEffect(() => {
    if (atPlace) void askOpening();
  }, [atPlace, path, askOpening]);

  // "Messages" was there and is taken away while the app is open: the person is sent home, and home says why, once.
  const wasOn = useRef(on);
  useEffect(() => {
    if (wasOn.current && !on) sayOnHome(wordsNow("app").messagesOff);
    wasOn.current = on;
  }, [on]);

  return (
    <NativeTabs unstable_nativeProps={{ direction }} labelVisibilityMode={fontScale > LARGE_TEXT ? "unlabeled" : "labeled"} backgroundColor={colors.surface} indicatorColor={colors.notice} iconColor={{ default: colors.soft, selected: colors.accent }} labelStyle={{ default: { color: colors.soft }, selected: { color: colors.accent } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{frame.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="home-outline" />} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>{words.placeSearch}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="search-outline" />} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calls">
        <NativeTabs.Trigger.Label>{call.myCalls}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="videocam-outline" />} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="messages" hidden={!on}>
        <NativeTabs.Trigger.Label>{frame.messages}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="chatbubble-outline" />} />
        <NativeTabs.Trigger.Badge hidden={badge === null}>{badge ?? undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>{words.account}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="person-outline" />} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
