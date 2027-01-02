import { router } from "expo-router";
import { Text } from "react-native";
import type { useHomeCollect } from "@/home/use-collect";
import { CollectButtons } from "@/hosting/collect-buttons";
import { useWords } from "@/lib/language";
import { Card, Notice, TextLink, Words } from "@/ui/pieces";
import { Stressed } from "@/ui/sentence";
import { useColors } from "@/ui/theme";

/**
 * "Collect earnings" on a host's home screen, right after her calendar (plans/186-collect-on-home.md; the founder,
 * 28 December 2026: "a direct button right there to collect"), as on the website: the ready amount, what it is
 * from as the way to the screen that lists it, what a press would do, and the button. Only while a press would be
 * taken; in every other case nothing is here, and "My earnings" says why.
 *
 * A press asks once more, in the box, as on "My earnings" (`CollectButtons`): a touch by mistake must not move money. After the
 * answer, what the server said stands where the box was ("$12.13 sent to your Stripe payout account, after the
 * $0.25 payout fee."), with the way to "My earnings".
 *
 * Every amount and every sentence is the server's.
 */
export function HomeCollect({ offer, said, sending, off, collect }: Pick<ReturnType<typeof useHomeCollect>, "offer" | "said" | "sending" | "off" | "collect">) {
  const colors = useColors();
  const toEarnings = useWords("hosting").app.earnings;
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
            <Text style={{ fontWeight: "700" }}>
              {/* The amount alone is green (the founder, 1 January 2027), as on the website. */}
              <Stressed words={offer.from.stressed} green={offer.amount} color={colors.goDeep} />
            </Text>
            {offer.from.before}
            {offer.from.things ? (
              <Text accessibilityRole="link" style={{ color: colors.accent, textDecorationLine: "underline" }} onPress={() => router.push("/hosting/ready")}>
                {offer.from.things}
              </Text>
            ) : null}
            {offer.from.after}
          </Words>
          <Words>{offer.collect.words}</Words>
          <CollectButtons collect={offer.collect} sending={sending} off={off} onCollect={(one) => void collect(one)} />
        </Card>
      ) : null}
    </>
  );
}
