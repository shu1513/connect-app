import { StyleSheet, Text } from "react-native";
import type { AppHeading } from "../../../src/lib/app-door/types";
import { type, useColors } from "@/ui/theme";

/**
 * Under the title of the screens where a customer asks, calls now or books as a member: the account
 * the host proved first ("YouTube @mayacooks"), so that two hosts who typed the same name can still
 * be told apart at the last step (plans/62-stand-in-hosts.md, decision 28). The title above it
 * already says her name, so the name is not written a second time (15 December 2026). Nothing when
 * none of her accounts is shown.
 */
export function BookingHeading({ heading }: { heading: AppHeading }) {
  const colors = useColors();
  if (!heading.below) return null;
  return <Text style={[styles.account, { color: colors.soft }]}>{heading.below}</Text>;
}

const styles = StyleSheet.create({
  // Close under the title it belongs to: the screens put 12 or more between their parts.
  account: { fontSize: type.small, lineHeight: 20, marginTop: -8 },
});
