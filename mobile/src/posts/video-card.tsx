import { type ReactNode, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import type { AppVideo } from "../../../src/lib/app-door/types";
import { SERVER } from "@/lib/config";
import { dateOnly } from "@/lib/home-rules";
import { PLAYER_BASE, playerMove, playerPage } from "@/lib/post-rules";
import { openOutside } from "@/lib/website";
import { type, useColors } from "@/ui/theme";

/**
 * One of a host's videos (plans/103-new-videos-as-posts.md, part 3), as on the website: its picture with a play
 * button, its title, the network and the day. There is no link to its own page at the network (the founder,
 * 9 December 2026): a video is watched here, by a press on play.
 *
 * The picture comes from Connect's own server. Nothing is asked of the network until play is pressed; then the
 * network's own player takes the picture's place. Only one video plays at a time: which one is the list's to say.
 * A player this copy of the app does not know is not shown inside the app; play then opens the video's own page.
 */
export function VideoCard({ video, playing, onPlay, children, plain = false }: { video: AppVideo; playing: boolean; onPlay: () => void; /** What stands under the day: "Report", or "Hide". */ children?: ReactNode; /** Under a top line that already says the network and when (plans/144, part 4): only the player and the title. */ plain?: boolean }) {
  const colors = useColors();
  const [noPicture, setNoPicture] = useState(false);
  const page = playerPage(video.player);
  return (
    <View style={styles.gap}>
      <View style={styles.frame}>
        {playing && page ? (
          <WebView
            source={{ html: page, baseUrl: PLAYER_BASE }}
            // Every address the window is asked to go to is decided below, and nowhere else.
            originWhitelist={["*"]}
            onShouldStartLoadWithRequest={(request) => {
              const move = playerMove(request.url, request.isTopFrame !== false);
              if (move === "outside") void openOutside(request.url);
              return move === "stay";
            }}
            setSupportMultipleWindows={false}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            style={styles.fill}
          />
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={video.play} onPress={() => (page ? onPlay() : void openOutside(video.address))} style={styles.fill}>
            {noPicture ? null : <Image source={{ uri: `${SERVER}${video.picture}` }} style={styles.fill} resizeMode="cover" onError={() => setNoPicture(true)} accessibilityIgnoresInvertColors />}
            <View style={styles.middle} pointerEvents="none">
              <View style={styles.round}>
                <View style={styles.triangle} />
              </View>
            </View>
          </Pressable>
        )}
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{video.words}</Text>
      {plain ? null : (
        <Text style={[styles.small, { color: colors.soft }]}>
          {video.network}, {dateOnly(video.publishedAt)}
        </Text>
      )}
      {children ? <View style={styles.links}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 4 },
  frame: { aspectRatio: 16 / 9, borderRadius: 8, overflow: "hidden", backgroundColor: "#292524" },
  fill: { flex: 1, backgroundColor: "#292524" },
  middle: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center" },
  // The "play" sign points to the right in every language (plans/171, part 6, rule 3): "left" stays, and the sign
  // names its own direction, so that "left" is the left whatever the phone has made of the screen around it.
  triangle: { direction: "ltr", marginLeft: 5, width: 0, height: 0, borderTopWidth: 10, borderBottomWidth: 10, borderLeftWidth: 16, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: "#ffffff" },
  title: { fontSize: type.body, fontWeight: "600", lineHeight: 22, marginTop: 4 },
  small: { fontSize: type.small, lineHeight: 20 },
  links: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20 },
});
