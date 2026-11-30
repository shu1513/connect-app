import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useEffect } from "react";
import { AppState } from "react-native";
import { badgeWords, isPlace, messagesOn } from "@/lib/conversation-rules";
import { askMessagesCount, forgetMessagesCount, useMessagesCount } from "@/lib/messages-count";
import { useStart } from "@/lib/opening";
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
 */
export default function Places() {
  const colors = useColors();
  const on = messagesOn(useStart());
  const badge = badgeWords(useMessagesCount());
  const path = usePathname();
  const atPlace = isPlace(path);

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
  useEffect(() => () => forgetMessagesCount(), []);

  return (
    <NativeTabs backgroundColor={colors.surface} indicatorColor={colors.notice} iconColor={{ default: colors.soft, selected: colors.accent }} labelStyle={{ default: { color: colors.soft }, selected: { color: colors.accent } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="home-outline" />} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="search-outline" />} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calls">
        <NativeTabs.Trigger.Label>Calls</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="videocam-outline" />} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="messages" hidden={!on}>
        <NativeTabs.Trigger.Label>Messages</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="chatbubble-outline" />} />
        <NativeTabs.Trigger.Badge hidden={badge === null}>{badge ?? undefined}</NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="person-outline" />} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
