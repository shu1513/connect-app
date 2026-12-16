import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import type { AppIntroVideo } from "../../../src/lib/app-door/types";
import { SERVER } from "@/lib/config";
import { INTRO, introMessage, introPage } from "@/lib/intro-rules";
import { PLAYER_BASE, playerMove } from "@/lib/post-rules";
import { openOutside } from "@/lib/website";
import { Notice, Words } from "@/ui/pieces";

/**
 * A host's introduction video at the top of her page (plans/136-host-intro-video.md, part 3), as on the website:
 *
 * - It starts by itself, without sound, when her page opens. Sound is turned on with the player's own button.
 * - Where it does not start, the video's still picture stands there with a play button; a press plays it with sound.
 * - When it ends, the player is taken away and the picture is back, so that YouTube's suggested videos never show.
 * - When YouTube says the video cannot be played, the whole box goes; only she herself is told.
 *
 * The picture comes from Connect's own server. Nothing is ever laid over YouTube's player: the picture and its
 * button stand in its place only while there is no player.
 */
export function IntroVideo({ intro }: { intro: AppIntroVideo }) {
  // "auto": the player, started by the app without sound. "pressed": the player, started by a press, with sound.
  // "picture": the still picture with a play button. "gone": YouTube said it cannot be played.
  const [mode, setMode] = useState<"auto" | "pressed" | "picture" | "gone">("auto");
  const [noPicture, setNoPicture] = useState(false);
  const started = useRef(false);

  // A video that was to start by itself and has not: the picture comes back, with its play button.
  useEffect(() => {
    if (mode !== "auto") return;
    started.current = false;
    const wait = setTimeout(() => {
      if (!started.current) setMode((now) => (now === "auto" ? "picture" : now));
    }, INTRO.startWithinMs);
    return () => clearTimeout(wait);
  }, [mode]);

  // The player stops when another screen comes over this one: a covered player would go on playing, and sounding.
  useFocusEffect(useCallback(() => () => setMode((now) => (now === "gone" ? now : "picture")), []));

  if (mode === "gone") return intro.cannotPlay ? <Notice>{intro.cannotPlay}</Notice> : null;

  const page = mode === "picture" ? null : introPage(intro.videoKey, mode === "auto");
  return (
    <View style={styles.gap}>
      <View style={styles.frame}>
        {page ? (
          <WebView
            // A new window for each start: the one started by a press is not the one that was started silently.
            key={mode}
            source={{ html: page, baseUrl: PLAYER_BASE }}
            // Every address the window is asked to go to is decided below, and nowhere else.
            originWhitelist={["*"]}
            onShouldStartLoadWithRequest={(request) => {
              const move = playerMove(request.url, request.isTopFrame !== false);
              if (move === "outside") void openOutside(request.url);
              return move === "stay";
            }}
            onMessage={(event) => {
              const said = introMessage(event.nativeEvent.data);
              if (said === "started") started.current = true;
              else if (said === "ended" || said === "failed") setMode("picture");
              else if (said === "cannot") setMode("gone");
            }}
            setSupportMultipleWindows={false}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            style={styles.fill}
          />
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={intro.play} onPress={() => setMode("pressed")} style={styles.fill}>
            {noPicture ? null : <Image source={{ uri: `${SERVER}${intro.picture}` }} style={styles.fill} resizeMode="cover" onError={() => setNoPicture(true)} accessibilityIgnoresInvertColors />}
            <View style={styles.middle} pointerEvents="none">
              <View style={styles.round}>
                <View style={styles.triangle} />
              </View>
            </View>
          </Pressable>
        )}
      </View>
      <Words soft>{intro.note}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 4 },
  // (At least 200 points tall, which YouTube asks of a player; a phone's screen is always wider than that.)
  frame: { aspectRatio: 16 / 9, minHeight: 200, borderRadius: 8, overflow: "hidden", backgroundColor: "#292524" },
  fill: { flex: 1, backgroundColor: "#292524" },
  middle: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center" },
  triangle: { marginLeft: 5, width: 0, height: 0, borderTopWidth: 10, borderBottomWidth: 10, borderLeftWidth: 16, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: "#ffffff" },
});
