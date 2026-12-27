import { withNotice } from "@/lib/notice";

/**
 * The parts of the Hosting page, each a row that opens in place (plans/183-hosting-rows-open-in-place.md). The
 * names are the ones links on other pages and in emails already lead to ("/host#paid", "/host#membership").
 */
export const HOST_PARTS = ["profile", "social", "intro", "photo", "paid", "membership", "project", "cancelling", "who-can-ask"] as const;
export type HostPart = (typeof HOST_PARTS)[number];

/**
 * Where a host is sent after a step in one part of her Hosting page: that part, open, with the sentence the step
 * has to say at its top. (`at=` tells the page which part to open and where the sentence belongs; what follows "#"
 * is where the browser scrolls to. The photo part's own steps were sent this way before: `photoAddress`.)
 */
export function hostPartAddress(part: HostPart, text: string): string {
  return text ? `${withNotice("/host", text)}&at=${part}#${part}` : `/host?at=${part}#${part}`;
}

/** The part a page address names with `at=`, or null. */
export function hostPartAt(params: Record<string, string | string[] | undefined>): HostPart | null {
  return HOST_PARTS.find((part) => part === params.at) ?? null;
}
