import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppInsightsGraph } from "../../../src/lib/app-door/types";
import { numberSaid } from "../../../src/lib/home/insights-words";
import { BAR, barParts, endSide, GRAPH, graphBoxes, graphPoints, sentenceOf, sentenceWords } from "@/lib/insights-rules";
import { useLanguage } from "@/lib/language";
import { type, useColors } from "@/ui/theme";

/**
 * The one graph of a host's numbers (plans/161-post-results.md, part 5), as on the website: her followers of the
 * last 30 days as a line above, the requests of the same days as bars below it, each day in one column of both.
 * The lower, warm part of a bar is the requests counted for one of her posts. A change of her price is a small
 * diamond under its day, and one line under the graph. Under that: the sentence about her followers, which opens
 * her list of followers, and "25 requests ▪ 14 from posts · 6 from Available now". Over the drawing, right under
 * the title: "9 hours 30 minutes talked · $412.50 earned" (part 6), each amount standing out.
 *
 * The phone has no drawing tool for a line, so it is made of thin boxes, one from each day to the next, each turned
 * the way the line goes; a bar is two boxes. Every number and every sentence is the server's, and so is whether a
 * number over a bar has room on a phone. A part with nothing to show is not there: no line while nobody followed
 * her, no bars while nobody asked. To a screen reader the whole drawing is one picture, said in the server's words.
 */
export function InsightsGraph({ graph, onFollowers }: { graph: AppInsightsGraph; onFollowers: () => void }) {
  const colors = useColors();
  const language = useLanguage();
  // How wide the drawing is on this phone: known once it has a place on the screen.
  const [width, setWidth] = useState(0);
  const days = graph.days;
  const [first, last] = [days[0], days[days.length - 1]];
  const withLine = first.followers !== null;
  const points = withLine && width > 0 ? graphPoints(days.map((day) => day.followers ?? 0), width) : [];
  const most = Math.max(0, ...days.map((day) => day.requests));
  const numberAt = (end: "first" | "last") => {
    const at = end === "first" ? points[0] : points[points.length - 1];
    const over = endSide(points, end) === "over";
    return (
      // (The numbers inside the drawing keep their size: their room is measured. The sentences under the graph say them at the phone's text size.)
      <Text allowFontScaling={false} style={[styles.number, { color: colors.soft }, end === "first" ? styles.atLeft : styles.atRight, over ? { top: ROOM + at.y - 20 } : { top: ROOM + at.y + 6 }]}>
        {/* A number drawn alone: written the reader's way. */}
        {numberSaid((end === "first" ? first : last).followers ?? 0, language)}
      </Text>
    );
  };
  const diamond = <View style={[styles.diamond, { backgroundColor: colors.text }]} />;
  // What stands beside the bold number of requests, each with a dot in front of it (see `under` below).
  const beside = [graph.fromPosts ? { words: graph.fromPosts, mark: true } : null, graph.fromNow ? { words: graph.fromNow, mark: false } : null].flatMap((one) => one ?? []);
  const totals = graph.totals ?? [];
  const about = graph.about ?? null;
  return (
    <View style={styles.all}>
      {totals.length > 0 ? (
        // Each part is read out on its own, and the small "i" after the last one is a button of its own: a press says
        // what the numbers count, in the phone's own box. It stands in the row, so it follows the last words wherever
        // the line breaks.
        <View style={styles.under}>
          <View style={styles.row}>
            {totals.map((one, at) => {
              // The part as one sentence in her language, its amount standing out wherever that language puts it.
              // A server from before piece 3u of plans/171 sends the amount and its word alone: written one after the other, as before.
              const parts = sentenceOf(one.said) ?? [{ bold: one.amount }, ` ${one.word}`];
              return (
                <View key={at} accessible accessibilityLabel={sentenceWords(parts)} style={styles.part}>
                  <Text style={[styles.dot, { color: colors.soft }]}>·</Text>
                  <Text style={[styles.words, { color: colors.text }]}>
                    {parts.map((part, index) =>
                      typeof part === "string" ? (
                        part
                      ) : (
                        <Text key={index} style={styles.bold}>
                          {part.bold}
                        </Text>
                      ),
                    )}
                  </Text>
                </View>
              );
            })}
            {about ? (
              <Pressable accessibilityRole="button" accessibilityLabel={about.label} onPress={() => askAt(graph.title, about.lines.join("\n\n"))} hitSlop={14} style={styles.about}>
                <View style={[styles.aboutMark, { borderColor: colors.soft }]}>
                  <Text allowFontScaling={false} style={[styles.aboutLetter, { color: colors.soft }]}>
                    i
                  </Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
      {/* With neither a line nor a bar, only the line above is there (part 6). */}
      {withLine || most > 0 ? (
        <View accessible accessibilityRole="image" accessibilityLabel={graph.said} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.graph}>
          {withLine ? (
            <View style={styles.drawing}>
              {graphBoxes(points).map((box, at) => (
                <View key={at} style={[styles.box, { backgroundColor: colors.open, left: box.left, top: ROOM + box.top, width: box.width, transform: [{ rotate: `${box.turn}rad` }] }]} />
              ))}
              {points.length > 0 ? numberAt("first") : null}
              {points.length > 0 ? numberAt("last") : null}
            </View>
          ) : null}
          {most > 0 ? (
            <View style={styles.days}>
              {days.map((day, at) => {
                const { whole, warm } = barParts(day.requests, day.fromPosts, most);
                return (
                  // Room for the tallest bar and the number over it. The line under the bars is each column's own, so it runs unbroken.
                  <View key={at} style={[styles.column, { borderBottomColor: colors.edge }]}>
                    {day.requests > 0 ? (
                      <>
                        {day.crowded ? null : (
                          <Text allowFontScaling={false} style={[styles.count, { color: colors.soft }]} numberOfLines={1}>
                            {day.requests}
                          </Text>
                        )}
                        <View style={[styles.bar, { height: whole }]}>
                          <View style={{ height: whole - warm, backgroundColor: colors.open }} />
                          <View style={{ height: warm, backgroundColor: colors.accentDeep }} />
                        </View>
                      </>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}
          {graph.prices.length > 0 ? (
            // A narrow room of its own for the marks of a price change, each under its day.
            <View style={styles.marks}>
              {days.map((day, at) => (
                <View key={at} style={styles.markCell}>
                  {/* One mark a day, also for a day with two changes: a day's column has no room for two. Each change has its own line below. */}
                  {day.prices > 0 ? diamond : null}
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.ends}>
            <Text style={[styles.day, { color: colors.soft }]}>{first.label}</Text>
            <Text style={[styles.day, { color: colors.soft }]}>{last.label}</Text>
          </View>
        </View>
      ) : null}
      {/* (Only with the graph: its own sentence is what reads a change out.) */}
      {(withLine || most > 0 ? graph.prices : []).map((price, at) => (
        // (Not read out here: the graph's own sentence above already says each change.)
        <View key={at} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.price}>
          {diamond}
          <Text style={[styles.words, { color: colors.soft }]}>{price.line}</Text>
        </View>
      ))}
      {graph.followers ? (
        <Pressable accessibilityRole="link" onPress={onFollowers} hitSlop={8}>
          <Text style={[styles.words, styles.bold, { color: colors.text }]}>{graph.followers}</Text>
        </Pressable>
      ) : null}
      {graph.requests ? (
        <View accessible accessibilityLabel={[graph.requests, ...beside.map((one) => one.words)].join(", ")} style={styles.under}>
          {/* Each part brings its own dot in front, and the row is pulled toward its start by a dot's width: no line begins with a dot. */}
          <View style={styles.row}>
            <View style={styles.part}>
              <Text style={[styles.dot, { color: colors.soft }]}>·</Text>
              <Text style={[styles.words, styles.bold, { color: colors.text }]}>{graph.requests}</Text>
            </View>
            {beside.map((one, at) => (
              <View key={at} style={styles.part}>
                <Text style={[styles.dot, { color: colors.soft }]}>·</Text>
                {one.mark ? <View style={[styles.swatch, { backgroundColor: colors.accentDeep }]} /> : null}
                <Text style={[styles.words, { color: colors.soft }]}>{one.words}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The room kept over and under the line for the numbers at its ends. */
const ROOM = 22;
/** How wide the dot between two parts is, with the room on both of its sides. */
const DOT = 16;

const styles = StyleSheet.create({
  all: { gap: 6 },
  // A graph: time runs from the left in every language (plans/171, part 6, rule 2), so everything inside this box is placed from the left.
  graph: { direction: "ltr" },
  drawing: { height: GRAPH.height + 2 * ROOM },
  box: { position: "absolute", height: GRAPH.stroke, borderRadius: GRAPH.stroke / 2 },
  number: { position: "absolute", fontSize: 12, lineHeight: 14 },
  // (Inside the graph's box: the first day's number at the left, the last day's at the right.)
  atLeft: { left: 0 },
  atRight: { right: 0 },
  days: { flexDirection: "row" },
  column: { flex: 1, minWidth: 0, height: BAR + 14, justifyContent: "flex-end", alignItems: "center", borderBottomWidth: 1, paddingHorizontal: 1 },
  // Wider than its column on purpose, and centred over it.
  count: { fontSize: 9, lineHeight: 10, minWidth: 28, textAlign: "center" },
  bar: { alignSelf: "stretch", marginTop: 2, borderTopLeftRadius: 2, borderTopRightRadius: 2, overflow: "hidden" },
  marks: { flexDirection: "row", height: 12, marginTop: 4, alignItems: "center" },
  markCell: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  diamond: { width: 7, height: 7, transform: [{ rotate: "45deg" }] },
  ends: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  day: { fontSize: 12, lineHeight: 16 },
  price: { flexDirection: "row", alignItems: "center", columnGap: 8 },
  words: { flexShrink: 1, fontSize: type.small, lineHeight: 22 },
  bold: { fontWeight: "700" },
  under: { overflow: "hidden" },
  about: { height: 22, justifyContent: "center", marginStart: 10 },
  aboutMark: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  aboutLetter: { fontSize: 12, lineHeight: 14, fontWeight: "700", fontStyle: "italic" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginStart: -DOT },
  part: { flexDirection: "row", alignItems: "center", maxWidth: "100%" },
  dot: { width: DOT, textAlign: "center", fontSize: type.small, lineHeight: 22 },
  swatch: { width: 8, height: 8, borderRadius: 1, marginEnd: 4 },
});
