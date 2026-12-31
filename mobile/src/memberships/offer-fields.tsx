import { StyleSheet, View } from "react-native";
import type { AppHostMembership } from "../../../src/lib/app-door/types";
import { monthTotalWords } from "../../../src/lib/home/membership-total";
import { timeBeside, timeChosen, timeSaid, totalCurrencyOf, totalSaidOf, type Typed } from "@/lib/host-membership-rules";
import { useWords } from "@/lib/language";
import { Button, Field, Heading, Words } from "@/ui/pieces";

/**
 * The two fields of a host's membership and the line under them: her member price per hour, the time included each
 * month (chosen from the server's list, one place along it at a time), and what a month then costs a member and
 * gives them, said while she types (plans/123). On the Membership screen (plans/193) and, for a host who has no
 * membership yet, in the box on the screen after a call (plans/199-first-membership-after-a-call.md).
 *
 * Nothing here judges what she types: the server says what it makes of it. `editable`: not while her offer is being
 * sent (the answer would put the fields back to what was sent, over what she typed since). `total`: the line is
 * drawn (the Membership screen leaves it out for a membership that an older server's tick has switched off).
 */
export function OfferFields({ change, typed, onTyped, editable, total = true }: { change: NonNullable<AppHostMembership["change"]>; typed: Typed; onTyped: (next: Typed) => void; editable: boolean; total?: boolean }) {
  const own = useWords("host-membership-app");
  // The line's two sentences come with the form, as said to her (the area "membership-total" is not one the apps carry).
  const totalSaid = totalSaidOf(change);
  const line = total ? monthTotalWords({ typedPrice: typed.price, minutes: typed.minutes, timeWords: timeChosen(change.time.choices, typed.minutes) ?? "", regularPricePer15Cents: change.regularPricePer15Cents ?? null, currency: totalCurrencyOf(change) }, totalSaid?.words, totalSaid?.language) : null;
  return (
    <>
      {/* "Member price" over the field, the money's sign in it, and "per hour" under it (the founder, 30 December 2026; she types her price per hour, plans/194, part 4). A server from before sends the whole label alone. */}
      <Field label={change.price.short ?? change.price.label} accessibilityLabel={change.price.label} start={change.price.sign} value={typed.price} onChangeText={(price) => onTyped({ ...typed, price })} editable={editable} keyboardType="decimal-pad" maxLength={12} autoCorrect={false} />
      {change.price.per ? <Words soft>{change.price.per}</Words> : null}
      <Words>{change.time.label}</Words>
      <Heading>{timeChosen(change.time.choices, typed.minutes) ?? timeSaid(change.time.choices[0])}</Heading>
      <View style={styles.row}>
        <Button label={own.lessTime} kind="plain" disabled={!editable} onPress={() => onTyped({ ...typed, minutes: timeBeside(change.time.choices, typed.minutes, -1) })} />
        <Button label={own.moreTime} kind="plain" disabled={!editable} onPress={() => onTyped({ ...typed, minutes: timeBeside(change.time.choices, typed.minutes, 1) })} />
      </View>
      {line ? (
        <View accessibilityLiveRegion="polite">
          <Words>{line}</Words>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
