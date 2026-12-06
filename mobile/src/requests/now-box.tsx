import { usePathname } from "expo-router";
import { useState } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { useNow } from "@/lib/now";
import { NowRequests } from "@/requests/now-requests";
import { Button, Heading, Notice, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/** The screen that shows "available now". On it, the people asking are on the screen itself and need no box. */
const SCREEN = "/now";

/**
 * The box that comes up when someone asks a host for a call right now, over whatever screen is in front
 * (plans/89-available-now-everywhere.md, decision 15): who is asking, the countdown, and Accept, Decline, and
 * Decline and block, without a press on "Show it" first.
 *
 * It follows the list of people asking as the server last gave it, not the moment one arrived: someone she saw on
 * the "Available now" screen and has not answered is in the box when she moves to another screen. "Later" puts the
 * box aside for the people in it, and so does Android's back button; nothing is answered, and their time goes on.
 * A new person asking brings it up again. The way back to someone put aside is the card on the home screen.
 *
 * A decline that went through while its block did not keeps the box up, with what was said and "Try the block
 * again", until she has tried again or put it aside.
 */
export function NowBox() {
  const colors = useColors();
  const { read, said, blockAgain } = useNow();
  const path = usePathname();
  /** The people she has put aside with "Later", and a failed block she has put aside. */
  const [aside, setAside] = useState<string[]>([]);
  const now = read?.now ?? null;
  const list = now?.requests.list ?? [];
  const asking = list.some((request) => !aside.includes(request.id));
  const blockOwed = blockAgain !== null && !aside.includes(blockAgain);
  const open = now !== null && path !== SCREEN && (asking || blockOwed);
  const later = () => setAside([...list.map((request) => request.id), ...(blockAgain ? [blockAgain] : [])]);
  // (Came with calls now that are paid for afterwards, plans/85: a server from before it sends none.)
  const payAfter = Array.isArray(now?.payAfter) ? now.payAfter.filter((words): words is string => typeof words === "string" && words !== "") : [];

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={later}>
      <View style={styles.dim}>
        <View style={[styles.box, { backgroundColor: colors.page, borderColor: colors.line }]}>
          {now ? (
            <ScrollView contentContainerStyle={styles.inside}>
              <Heading>{list.length > 0 ? now.requests.heading : now.title}</Heading>
              {said ? <Notice>{said}</Notice> : null}
              {/* She is told before she takes a call that is paid for afterwards (plans/85, decisions 11 and 18): above "Accept". */}
              {list.length > 0
                ? payAfter.map((words, index) => (
                    <Words key={index} soft>
                      {words}
                    </Words>
                  ))
                : null}
              <NowRequests />
              <Button label={now.arrived.later} kind="plain" onPress={later} />
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: "rgba(0,0,0,0.5)" },
  box: { maxHeight: "90%", borderWidth: 1, borderRadius: 24, overflow: "hidden" },
  inside: { padding: 20, gap: 12 },
});
