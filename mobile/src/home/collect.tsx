import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import type { useHomeCollect } from "@/home/use-collect";
import { useWords } from "@/lib/language";
import { Button, Card, Notice, TextLink, Words } from "@/ui/pieces";
import { useColors } from "@/ui/theme";

/**
 * "Collect earnings" on a host's home screen, right after her calendar (plans/186-collect-on-home.md; the founder,
 * 28 December 2026: "a direct button right there to collect"), as on the website: the ready amount, what it is
 * from as the way to the screen that lists it, what a press would do, and the button. Only while a press would be
 * taken; in every other case nothing is here, and "My earnings" says why.
 *
 * A press asks once more, in the box, as on "My earnings": a touch by mistake must not move money. After the
 * answer, what the server said stands where the box was ("$12.13 sent to your Stripe payout account, after the
 * $0.25 payout fee."), with the way to "My earnings".
 *
 * Every amount and every sentence is the server's.
 */
export function HomeCollect({ offer, said, sending, collect }: Pick<ReturnType<typeof useHomeCollect>, "offer" | "said" | "sending" | "collect">) {
  const colors = useColors();
  const toEarnings = useWords("hosting").app.earnings;
  // The collection the question is about: a new reading brings a new number, and is asked about anew.
  const [asking, setAsking] = useState<string | null>(null);
  return (
    <>
      {said ? (
        <>
          <Notice>{said}</Notice>
          {/* Everything about her money stands on "My earnings": the way there, after a press of any outcome. */}
          <TextLink label={toEarnings} onPress={() => router.push("/hosting/earnings")} />
        </>
      ) : null}
      {offer ? (
        <Card>
          <Words>
            <Text style={{ fontWeight: "700" }}>{offer.from.stressed}</Text>
            {offer.from.before}
            {offer.from.things ? (
              <Text accessibilityRole="link" style={{ color: colors.accent, textDecorationLine: "underline" }} onPress={() => router.push("/hosting/ready")}>
                {offer.from.things}
              </Text>
            ) : null}
            {offer.from.after}
          </Words>
          <Words>{offer.collect.words}</Words>
          {asking === offer.collect.id ? (
            <>
              {offer.collect.sure ? <Words>{offer.collect.sure}</Words> : null}
              <Button label={offer.collect.yes ?? offer.collect.button} busy={sending} onPress={() => void collect(offer.collect)} />
              <Button label={offer.collect.no} kind="plain" disabled={sending} onPress={() => setAsking(null)} />
            </>
          ) : (
            <Button label={offer.collect.button} onPress={() => setAsking(offer.collect.id)} />
          )}
        </Card>
      ) : null}
    </>
  );
}
