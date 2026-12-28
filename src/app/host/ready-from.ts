import type { Earning } from "@/lib/payments/collect";
import type { EarningsSaid } from "@/lib/payments/earnings-lines";

/**
 * What the amount that is ready is made of, after "from": "2 calls", "1 tip", … Only what a call earned counts as
 * "a call". What has no call is said in words: tips, contributions to her project, expired member time.
 */
export function readyFrom(said: EarningsSaid, ready: readonly Earning[]): string[] {
  const calls = new Set(ready.flatMap((e) => (e.call ? [e.call.id] : []))).size;
  const tips = ready.filter((e) => e.tip).length;
  const contributions = ready.filter((e) => !e.call && !e.tip && e.payment.kind === "contribution").length;
  const expired = ready.filter((e) => !e.call && e.payment.kind !== "contribution" && e.payment.kind !== "member_month").length;
  const memberMonths = ready.filter((e) => e.payment.kind === "member_month").length;
  return [
    ...(calls > 0 ? [said.from.calls(calls)] : []),
    ...(tips > 0 ? [said.from.tips(tips)] : []),
    ...(contributions > 0 ? [said.from.contributions(contributions)] : []),
    ...(expired > 0 ? [said.from.expired] : []),
    ...(memberMonths > 0 ? [said.from.months] : []),
  ];
}
