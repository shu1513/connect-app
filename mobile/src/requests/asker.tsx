import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppAnswer } from "../../../src/lib/app-door/types";
import { amountCut, callsBeforeParts } from "../../../src/lib/home/host-requests-words";
import { plainWords } from "@/lib/book-rules";
import { dateOnly, localTime, ratingWords } from "@/lib/home-rules";
import { useLanguage, useWords } from "@/lib/language";
import { shownAccounts } from "@/lib/shown-accounts";
import { Photo } from "@/ui/photo";
import { type, useColors } from "@/ui/theme";

/**
 * The person asking a host for a call, as the host may know them
 * (plans/45-phone-apps/07-a-hosts-requests.md): the photo if she is handed one, the name, how
 * other hosts rated them, and whether their ID is confirmed. What may be said is decided on the
 * server. A request whose two people may no longer act (an account closed or paused, or a block
 * between them) is not on a list at all, and its own page names nobody.
 *
 * "ID confirmed" is the app's own to say, in the language in effect (plans/171, part 3, piece 3o; the area
 * "host-requests").
 */
export function Asker({ name, photoId, accounts, rating, ratingWords: none, idConfirmed, line, amount }: { name: string; photoId: string | null; /** The accounts they connected, as the server sent them (see `Accounts`). */ accounts?: unknown; rating: { average: number; count: number } | null; ratingWords: string | null; idConfirmed: boolean; line?: string; /** The amount of money the line names, as it is written there: drawn in green. */ amount?: string | null }) {
  const colors = useColors();
  // The small words many screens say alike (the countdown, "ago", a person's average), in the language in effect (plans/171, piece 2a).
  const small = useWords("small");
  const language = useLanguage();
  const said = useWords("host-requests");
  const rated = rating || none ? ratingWords(small, rating, none ?? "", language) : null;
  // The amount of money in the line, in green so that it stands out (the founder, 29 December 2026).
  const cut = line ? amountCut(line, amount) : null;
  return (
    <View style={styles.row}>
      <Photo photoId={photoId} name={name} small />
      <View style={styles.words}>
        <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
        <Accounts accounts={accounts} />
        {line ? (
          <Text style={[styles.small, { color: colors.text }]}>
            {cut ? (
              <>
                {cut[0]}
                <Text style={{ color: colors.good, fontWeight: "700" }}>{cut[1]}</Text>
                {cut[2]}
              </>
            ) : (
              line
            )}
          </Text>
        ) : null}
        {rated ? <Text style={[styles.small, { color: colors.soft }]}>{rated}</Text> : null}
        {idConfirmed ? <Text style={[styles.small, { color: colors.good }]}>{said.idConfirmed}</Text> : null}
      </View>
    </View>
  );
}

/**
 * "3 calls before, the last on Nov 16, 2026" (plans/100): how often she has talked with this person, and when last.
 * One sentence in the language in effect, with the day written on the phone's own clock wherever the language puts it.
 */
export function CallsBefore({ calls, lastCallAt }: { calls: number; lastCallAt: string | null }) {
  const colors = useColors();
  const said = useWords("host-requests");
  const language = useLanguage();
  return <Text style={[styles.small, { color: colors.soft }]}>{callsBeforeParts(said, calls, lastCallAt, language).map((part) => (typeof part === "string" ? part : "time" in part ? dateOnly(part.time) : part.bold))}</Text>;
}

/**
 * The accounts a customer or follower has connected, as the host they asked for a call (or follow) is shown them
 * (plans/132-hosts-see-a-customers-accounts.md; the founder, 15 December 2026: "Hosts see the name"): the network and
 * "@name", one under the other, each leading to that account, as on a host's page. The server decides who is handed
 * them, by the rule of the photo; nothing is drawn for someone with none.
 *
 * An account the server sent without an address is said in words, with no link: a request to call right now.
 * Leaving the app for the account's page would switch "Available now" off, and the request with it.
 */
export function Accounts({ accounts }: { accounts: unknown }) {
  const colors = useColors();
  return (
    <>
      {shownAccounts(accounts).map(({ url, ...account }) =>
        url === null ? (
          <Text key={`${account.label}:${account.name}`} style={[styles.small, { color: colors.text }]}>
            {account.label} @{account.name}
          </Text>
        ) : (
          <Pressable key={`${account.label}:${account.name}`} accessibilityRole="link" accessibilityLabel={`${account.label} @${account.name}`} onPress={() => void Linking.openURL(url).catch(() => {})} style={styles.account}>
            <Text style={[styles.small, { color: colors.text, textDecorationLine: "underline", textDecorationColor: colors.accent }]}>
              {account.label} @{account.name}
            </Text>
          </Pressable>
        ),
      )}
    </>
  );
}

/**
 * Asks once more before a request is accepted, in the server's own words with the time written in
 * the phone's time zone: a touch by mistake would make a commitment. Declining is not asked about.
 *
 * `still`: the screen's watch, taken as the question is put (`useWatch`). The question stays up
 * even when another screen comes to the front beneath it (a link opened meanwhile), so a "yes"
 * only counts while the screen it was asked on is still the one in front.
 */
export function askBeforeAccepting(answer: AppAnswer, still: () => boolean, onYes: () => void): void {
  // Accepting is not offered (the server sent no "Accept"): there is nothing to ask about.
  if (answer.accept === null) return;
  askAt(answer.accept, plainWords(answer.sure, localTime), [
    { text: answer.no, style: "cancel" },
    {
      text: answer.yes,
      onPress: () => {
        if (still()) onYes();
      },
    },
  ]);
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  words: { flex: 1, gap: 2 },
  name: { fontSize: type.body, fontWeight: "700", lineHeight: 22 },
  small: { fontSize: type.small, lineHeight: 20 },
  account: { minHeight: 28, justifyContent: "center", alignSelf: "flex-start" },
});
