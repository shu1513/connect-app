import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import type { AppCustomerVideos } from "../../../src/lib/app-door/types";
import { videoAddress } from "../../../src/lib/home/customer-videos";
import { callDayWords } from "../../../src/lib/home/we-talked";
import { ask } from "@/lib/api";
import { isCustomerVideos, rowAddress } from "@/lib/customer-videos-rules";
import { useDateLocale, useLanguage } from "@/lib/language";
import { type, useColors } from "@/ui/theme";

/**
 * A customer's newest videos, for the host he books (plans/166-a-customers-videos-for-his-host.md, part 2), as on
 * the website (src/components/customer-videos.tsx): three at most, each with its picture, title and day; a press
 * opens the video at YouTube. Beside one booked call it asks by the call's number, on the screen about a person by
 * their mark; the server decides who is shown anything. With nothing to show it draws nothing at all.
 *
 * It asks each time the screen comes to the front, also when the whole app does (she comes back from YouTube), and
 * keeps nothing: an answer that is not a whole row takes away what stood there, so the row does not stay after he
 * switched it off.
 *
 * The row's title comes from the server in the asker's language; each video's day is written in the app's
 * language, the phone's own way of it (plans/171, piece 3t).
 */
export function CustomerVideos(props: { call: string } | { contact: string }) {
  const colors = useColors();
  const language = useLanguage();
  const locale = useDateLocale();
  const path = rowAddress(props);
  const [shown, setShown] = useState<{ path: string; row: AppCustomerVideos } | null>(null);
  /** Which asking is the newest: an older answer, or one for a screen that has gone, is not shown. */
  const newest = useRef(0);
  const inFront = useRef(false);
  const askNow = useCallback(() => {
    const mine = ++newest.current;
    void ask<unknown>(path).then((answer) => {
      if (mine !== newest.current) return;
      // No answer at all (no connection) leaves the screen as it is; every other answer is what is shown now.
      if (answer.ok) setShown(isCustomerVideos(answer.data) ? { path, row: answer.data } : null);
      else if (answer.code !== "unreachable") setShown(null);
    });
  }, [path]);
  useFocusEffect(
    useCallback(() => {
      inFront.current = true;
      askNow();
      return () => {
        inFront.current = false;
        newest.current += 1;
      };
    }, [askNow]),
  );
  // The whole app comes back to the front (she was at YouTube): the screen in front asks again.
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active" && inFront.current) askNow();
    });
    return () => listener.remove();
  }, [askNow]);
  const row = shown?.path === path ? shown.row : null;
  if (!row || row.videos.length === 0) return null;
  const now = new Date();
  return (
    <View style={styles.all}>
      <Text accessibilityRole="header" style={[styles.small, styles.bold, { color: colors.text }]}>
        {row.title}
      </Text>
      <View style={styles.row}>
        {row.videos.map((video) => {
          const address = videoAddress(video.key);
          return (
            <Pressable key={video.key} accessibilityRole="link" accessibilityLabel={video.title} disabled={!address} onPress={() => (address ? void Linking.openURL(address).catch(() => {}) : undefined)} style={styles.one}>
              {video.picture ? <Image source={{ uri: `data:image/jpeg;base64,${video.picture}` }} accessibilityIgnoresInvertColors style={[styles.picture, { backgroundColor: colors.edge }]} /> : <View style={[styles.picture, { backgroundColor: colors.edge }]} />}
              <Text numberOfLines={2} style={[styles.tiny, { color: colors.text }]}>
                {video.title}
              </Text>
              <Text style={[styles.tiny, { color: colors.soft }]}>{callDayWords(new Date(video.at), now, { language, locale })}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 6, marginTop: 8 },
  row: { flexDirection: "row", gap: 8 },
  // A third of the row each, also when there are fewer than three: one video is not drawn across the whole screen.
  one: { flexBasis: 0, flexGrow: 1, maxWidth: "32%", gap: 2 },
  picture: { width: "100%", aspectRatio: 16 / 9, borderRadius: 6 },
  small: { fontSize: type.small, lineHeight: 20 },
  tiny: { fontSize: 13, lineHeight: 18 },
  bold: { fontWeight: "700" },
});
