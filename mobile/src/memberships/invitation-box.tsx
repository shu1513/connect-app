import { router, usePathname } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import type { AppInvitationPop as Invitation, AppMembershipList } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { invitationIn, mayShowOn, shownFrom, withShown } from "@/lib/invitation-pop-rules";
import { askAside, AskArea } from "@/ui/ask-box";
import { Button, Heading } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { useColors } from "@/ui/theme";
import { InvitationMessage } from "./invitation-message";

/** How often the app asks, while it is at the front, whether its person has been invited. */
const ASK_MS = 15_000;
/** Where the phone keeps which invitations it has shown: each is shown once. */
const SHOWN_KEY = "connect.invitations-shown";

async function shownOnThisPhone(): Promise<string[]> {
  try {
    return shownFrom(await SecureStore.getItemAsync(SHOWN_KEY));
  } catch {
    return [];
  }
}

/**
 * An invitation to a host's membership, shown once in a box at the top of the screen (not in the middle, and with
 * nothing greyed out: plans/172-no-centre-pop-ups.md), over
 * whatever screen is in front (plans/124-invite-after-a-call.md; the founder, 14 December 2026:
 * "The goal is for the customer to see right away the invite while it is still fresh just from the
 * call."). The app asks when it opens, when it comes back to the front, and every few seconds
 * while it is at the front.
 *
 * The box never comes up during a call: an invitation that arrives then waits until the call's
 * screen is left. Its two buttons (the founder, 30 December 2026; plans/195-invite-with-a-message.md): "Accept" opens
 * the invitation's own screen, with the terms and "Join"; "Decline" ends the invitation. Android's back button and a
 * touch beside the box only close it. Closed either way, it does not come back on this phone: an invitation that
 * was not declined stays on the home screen, on the host's page and in the list of memberships. What the host wrote
 * with it stands first, signed with her name. Every word in it is the server's.
 *
 * It is made anew for each person who signs in (the frame gives it a key), so nobody is shown
 * someone else's invitation.
 */
export function InvitationBox() {
  const colors = useColors();
  const path = usePathname();
  /** An invitation that is to be shown; it waits here while a call's screen is in front. */
  const [found, setFound] = useState<Invitation | null>(null);

  useEffect(() => {
    let there = true;
    let asking = false;
    const look = async () => {
      if (asking || AppState.currentState !== "active") return;
      asking = true;
      // The list of memberships carries it: no address of its own.
      const answer = await ask<AppMembershipList>("/api/app/memberships");
      asking = false;
      const invitation = answer.ok ? invitationIn(answer.data) : null;
      if (!there) return;
      // The server says "none": an invitation that was waiting here (or is on the screen) was taken back, ran out,
      // or is held back while a call runs. It is not shown.
      if (answer.ok && !invitation) setFound(null);
      if (!invitation) return;
      if ((await shownOnThisPhone()).includes(invitation.inviteId)) return;
      if (there) setFound((was) => (was?.inviteId === invitation.inviteId ? was : invitation));
    };
    void look();
    const timer = setInterval(() => void look(), ASK_MS);
    const front = AppState.addEventListener("change", (state) => (state === "active" ? void look() : undefined));
    return () => {
      there = false;
      clearInterval(timer);
      front.remove();
    };
  }, []);

  const where = found ? mayShowOn(path, found.membershipId) : "wait";
  const open = found !== null && where === "show";
  // Shown (or read on its own screen): the phone remembers it, so it does not come up again.
  const remembered = useRef<string | null>(null);
  useEffect(() => {
    if (!found || where === "wait" || remembered.current === found.inviteId) return;
    remembered.current = found.inviteId;
    void shownOnThisPhone()
      .then((list) => SecureStore.setItemAsync(SHOWN_KEY, withShown(list, found.inviteId)))
      .catch(() => {})
      // Already reading it on its own screen: there is nothing left to show, also after that screen is left.
      .then(() => (where === "seen" ? setFound((was) => (was?.inviteId === found.inviteId ? null : was)) : undefined));
  }, [found, where]);

  const close = () => setFound(null);
  const [declining, setDeclining] = useState(false);
  /** "Decline": the invitation ends. The box closes whatever the server answers: one that could not be ended stays on the home screen. */
  const decline = async () => {
    if (!found || declining) return;
    setDeclining(true);
    await ask<unknown>(`/api/app/memberships/${found.membershipId}/decline-invitation`, { body: { invite: found.inviteId } });
    setDeclining(false);
    setFound(null);
  };
  const see = () => {
    if (!found) return;
    const id = found.membershipId;
    setFound(null);
    router.push({ pathname: "/memberships/[id]", params: { id } });
  };

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => (askAside() ? undefined : close())}>
      <SafeAreaProvider>
      {/* (A notice that comes while this box is up is drawn inside it: the phone lays this box over everything else.) */}
      <AskArea>
      <SafeAreaView edges={["top", "bottom"]} style={styles.around}>
        {/* Nothing is greyed out, so the screen looks as it is: a touch on it closes the box, and declines nothing. (Not read out.) */}
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} importantForAccessibility="no" />
        <View accessibilityViewIsModal style={[styles.box, styles.lift, { backgroundColor: colors.page, borderColor: colors.line }]}>
          {/* (With very large text on a small phone the box is taller than the screen: what is in it then scrolls.) */}
          {found ? (
            <ScrollView contentContainerStyle={styles.inside}>
              <Heading>{found.title}</Heading>
              {found.message ? <InvitationMessage words={found.message.words} from={found.message.from} /> : null}
              <Sentence parts={found.words} />
              <Button label={found.accept} disabled={declining} onPress={see} />
              <Button label={found.decline} kind="plain" busy={declining} onPress={() => void decline()} />
            </ScrollView>
          ) : null}
        </View>
      </SafeAreaView>
      </AskArea>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // It opens by itself, so nothing was pressed: at the top of the screen, with nothing greyed out (plans/172-no-centre-pop-ups.md).
  around: { flex: 1, justifyContent: "flex-start", padding: 12 },
  lift: { shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  box: { flexShrink: 1, borderWidth: 1, borderRadius: 24 },
  inside: { padding: 20, gap: 12 },
});
