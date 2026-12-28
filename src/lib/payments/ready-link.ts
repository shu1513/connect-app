import type { SentencePart } from "@/lib/home/sentence-parts";

/**
 * "Ready to collect: $236.25 (from 5 calls)" cut into its pieces, so that a page can make "5 calls" a link
 * (plans/186-collect-on-home.md): the stressed words, what stands before the things, the things, and what stands
 * after them. The sentence stays the one the earnings box says, in whatever language it is said: the place of the
 * things is found by saying it once with a mark in their place. With nothing to name, or a sentence the mark
 * cannot be found in, there are no `things` and nothing is a link.
 */
export function readyLinked(ready: (amount: string, things: readonly string[]) => SentencePart[], amount: string, things: readonly string[]): { stressed: string; before: string; things: string; after: string } {
  const stressedOf = (parts: SentencePart[]) => parts.map((part) => (typeof part !== "string" && "bold" in part ? part.bold : "")).join("");
  const plainOf = (parts: SentencePart[]) => parts.map((part) => (typeof part === "string" ? part : "")).join("");
  const whole = ready(amount, things);
  const stressed = stressedOf(whole);
  const rest = plainOf(whole);
  if (things.length === 0) return { stressed, before: rest, things: "", after: "" };
  const MARK = "\u0001";
  const frame = plainOf(ready(amount, [MARK]));
  const at = frame.indexOf(MARK);
  const before = at < 0 ? "" : frame.slice(0, at);
  const after = at < 0 ? "" : frame.slice(at + MARK.length);
  if (at < 0 || !rest.startsWith(before) || !rest.endsWith(after) || rest.length <= before.length + after.length) return { stressed, before: rest, things: "", after: "" };
  return { stressed, before, things: rest.slice(before.length, rest.length - after.length), after };
}
