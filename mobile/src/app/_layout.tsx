import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { I18nManager, Linking, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useCardReturns } from "@/lib/card";
import { PLATFORM, STORE_PAGE } from "@/lib/config";
import { deletionOn } from "@/lib/delete-rules";
import { useKeptFeed } from "@/lib/kept-feed";
import { greetingFor } from "@/lib/kept-feed-rules";
import { NowProvider } from "@/lib/now";
import { InvitationBox } from "@/memberships/invitation-box";
import { KeptFeedCards } from "@/posts/home-feed";
import { NowBox } from "@/requests/now-box";
import { OpeningProvider, useOpening } from "@/lib/opening";
import { useLanguage, useWords } from "@/lib/language";
import { storeWords } from "@/lib/opening-rules";
import { makeChannels, useTouchedNotices } from "@/lib/phone-notices";
import { whereFor } from "@/lib/where-rules";
import { AskArea } from "@/ui/ask-box";
import { Loading, Page, Problem, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { directionOf } from "../../../src/lib/home/languages";
import { say } from "../../../src/lib/home/say";

/**
 * "Left" and "right" in a style mean left and right on every phone (plans/171, part 6). A phone whose own language
 * is Arabic would otherwise have React Native swap the two by itself, whatever language the APP is read in: the
 * app's direction is the language in effect (the `direction` below), which `start` and `end` follow. What is left
 * as "left" or "right" on purpose (the picture of a call) then stands where it stands for everyone.
 */
I18nManager.swapLeftAndRightInRTL(false);

/**
 * The frame every screen sits in (plans/45-phone-apps/02-the-frame.md). Before any screen is
 * shown the app asks the server its first question. Until the answer is in it says so; if the
 * server cannot be reached it says that and offers to try again; if this copy is too old it says
 * that and offers no way on.
 *
 * Once the answer is in, it decides which part of the app is open
 * (plans/45-phone-apps/03-signing-in.md): the first screens for someone not signed in, the "18 or
 * older and terms" step, or the app itself. The other parts are not there to go to, by a link
 * either.
 */
export default function RootLayout() {
  const dark = useColorScheme() === "dark";
  const language = useLanguage();
  // Android's notification channels, before anything could be sent to this phone (lib/phone-notices.ts). Their names
  // are in the app's language, so they are made again when it changes: a channel the phone has takes the new name.
  useEffect(() => void makeChannels(), [language]);
  // A language written from right to left (Arabic) lays every screen out from the right (plans/171).
  const direction = directionOf(language);
  return (
    <SafeAreaProvider>
      <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
        <StatusBar style={dark ? "light" : "dark"} />
        <View style={{ flex: 1, direction }}>
          {/* The little box that asks or tells something is drawn over whatever screen is in front (plans/172). */}
          <AskArea>
            <OpeningProvider>
              <Opened />
            </OpeningProvider>
          </AskArea>
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Opened() {
  const { opening, askAgain } = useOpening();
  const colors = useColors();
  // A bank's approval page hands the person back to the app by a link; Stripe's kit is told (an iPhone needs it).
  useCardReturns();
  // A touched notification is followed for the person whose screens are open, and for nobody else (lib/phone-notices.ts).
  useTouchedNotices(opening.kind !== "ready" ? undefined : whereFor(opening.start) === "home" ? (opening.start.me?.id ?? null) : null);
  // The feed the phone kept from the last visit (plans/119-kept-feed-on-the-phone.md). While the first question is
  // on its way it is on the screen in place of the turning wheel: to look at only, with nothing to press.
  const kept = useKeptFeed();
  const language = useLanguage();
  const words = useWords("app");
  // The greeting over the feed the phone kept is the home screen's own (plans/171, part 2, piece 2c).
  const homeWords = useWords("home");
  const openingWords = say(words.opening, { app: APP_NAME }, language);
  const store = storeWords(PLATFORM, words);
  if (opening.kind === "ready") {
    const where = whereFor(opening.start);
    const me = opening.start.me;
    // A host who may use "available now" in the app: only for her does the app ask about it by itself (lib/now.tsx).
    const hosting = where === "home" && me?.host?.status === "approved" && !me.paused && opening.start.switches.availableNow;
    return (
      // "Available now" is kept above the screens: it is on while the app is at the front, whichever screen is
      // shown (plans/45-phone-apps/11-available-now.md). Like the screens, it is made anew for each person.
      <NowProvider key={me?.id ?? "nobody"} hosting={hosting}>
      {/* Every screen belongs to whoever is signed in. When that becomes someone else, every screen is made anew, so
          nothing one person was shown (calls, notes, photos) can still stand on the next person's screen. */}
      <Stack key={me?.id ?? "nobody"} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
        {/* The app itself, and the screens only someone signed in has: asking for a call, a request, a host's list of requests, "available now", a call's page, the call itself, what follows a call, the report form, the ID check, the connection check. */}
        <Stack.Protected guard={where === "home"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="book/[handle]" />
          <Stack.Screen name="bookings/[id]" />
          {/* Memberships, the member's side: the list, one membership, and booking from its time. */}
          <Stack.Screen name="memberships/index" />
          <Stack.Screen name="memberships/[id]" />
          <Stack.Screen name="member-book/[handle]" />
          {/* Memberships, the host's side: her membership with her members, and what a change to it would do. */}
          <Stack.Screen name="host-membership/index" />
          <Stack.Screen name="host-membership/change" />
          {/* Hosting: what a person still needs, their profile and its form, and the rules a host sets. */}
          <Stack.Screen name="hosting/index" />
          <Stack.Screen name="hosting/profile" />
          <Stack.Screen name="hosting/accounts" />
          {/* "My social media accounts" of someone with no host profile, from the Account screen (plans/206). */}
          <Stack.Screen name="accounts" />
          <Stack.Screen name="hosting/live" />
          <Stack.Screen name="hosting/photo" />
          <Stack.Screen name="hosting/payouts" />
          <Stack.Screen name="hosting/earnings" />
          <Stack.Screen name="hosting/ready" />
          <Stack.Screen name="hosting/followers" />
          <Stack.Screen name="hosting/insights" />
          <Stack.Screen name="hosting/owed/[id]" />
          <Stack.Screen name="hosting/disputes/[id]" />
          <Stack.Screen name="hosting/calendar" />
          {/* A person's two lists: the people they have had calls with, and the hosts they follow. */}
          <Stack.Screen name="contacts" />
          {/* "Invite Sam": the calendar of her hours, when they have no room for one more member (plans/163). */}
          <Stack.Screen name="invite-hours" />
          <Stack.Screen name="following" />
          <Stack.Screen name="requests" />
          <Stack.Screen name="propose/[id]" />
          <Stack.Screen name="now" />
          <Stack.Screen name="calls/[id]" />
          {/* The call itself: no swiping back out of it by accident (the buttons on the screen leave it). */}
          <Stack.Screen name="room/[id]" options={{ gestureEnabled: false }} />
          {/* The screen after "End call now": no swipe back into the room that was just left. */}
          <Stack.Screen name="ended" options={{ gestureEnabled: false }} />
          {/* The screen after a call: its times, its receipts, the rating. */}
          <Stack.Screen name="results" />
          <Stack.Screen name="report" />
          {/* One conversation between a host and a customer. (The list is the place "Messages" at the bottom.) */}
          <Stack.Screen name="conversations/[id]" />
          <Stack.Screen name="identity" />
          <Stack.Screen name="connection-check" />
          {/* The Account screen's two own screens: the photo of someone with no host profile, and a new password. */}
          <Stack.Screen name="photo" />
          <Stack.Screen name="password" />
          {/* "Language", from the Account screen: the languages to choose from (plans/171). */}
          <Stack.Screen name="language" />
        </Stack.Protected>
        <Stack.Protected guard={where === "welcome"}>
          <Stack.Screen name="(welcome)" />
        </Stack.Protected>
        {/* "Delete my account": for someone signed in, while the server says it is switched on. Also at the "18 and
            terms" step, which lets this one screen through and no other: a person who came back only to delete does
            not have to accept new terms first (plans/45-phone-apps/19-deleting-your-account.md). */}
        <Stack.Protected guard={where !== "front" && deletionOn(opening.start)}>
          <Stack.Screen name="delete-account" />
        </Stack.Protected>
        <Stack.Protected guard={where === "front"}>
          <Stack.Screen name="(front)" />
        </Stack.Protected>
        <Stack.Screen name="dev" />
        <Stack.Screen name="+not-found" />
      </Stack>
      {/* Someone asking a host for a call right now: a box over whatever screen is in front (plans/89-available-now-everywhere.md). */}
      <NowBox />
      {/* An invitation to a host's membership comes up once, over whatever screen is in front, for someone who is signed in (plans/124). */}
      {/* Its key must differ from the screens' key above: two pieces side by side with one key are mixed up by React. */}
      {where === "home" && me ? <InvitationBox key={`invitation:${me.id}`} /> : null}
      </NowProvider>
    );
  }
  if (opening.kind === "asking" && kept) {
    return (
      <Page title={greetingFor(homeWords, kept.firstName, language)}>
        <Words soft>{openingWords}</Words>
        <KeptFeedCards feed={kept.feed} />
      </Page>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.page }}>
      {opening.kind === "asking" ? <Loading words={openingWords} /> : null}
      {opening.kind === "unreachable" ? <Problem words={opening.message} onRetry={askAgain} /> : null}
      {/* With a store page built in: a button that opens it. While the app is in no store: one sentence that says the
          new version is not there yet (plans/61-walk-findings.md). "Try again" asks the server once more, so an app left
          open here carries on as soon as it may. */}
      {opening.kind === "update" ? (
        <Problem
          words={opening.message}
          more={STORE_PAGE ? undefined : store.notYet}
          also={STORE_PAGE ? { label: store.open, onPress: () => void Linking.openURL(STORE_PAGE).catch(() => {}) } : undefined}
          onRetry={askAgain}
        />
      ) : null}
    </SafeAreaView>
  );
}
