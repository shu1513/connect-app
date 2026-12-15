import { withNotice } from "@/lib/notice";

/**
 * Where a person is sent after a step on their photo: the photo part of the page they pressed the button on, with
 * the sentence the step has to say. A photo that passed its check has none (the founder, 15 December 2026: only a
 * photo that did not pass is spoken of), and the person simply sees their new photo. `at=photo` tells the page to
 * show the sentence in the photo part, where the page opens, and not at its top, which is out of sight by then.
 */
export function photoAddress(page: "/host" | "/account", text: string): string {
  return text ? `${withNotice(page, text)}&at=photo#photo` : `${page}#photo`;
}

/** Whether a page's sentence belongs in its photo part (see `photoAddress`). */
export function saidAtPhoto(params: Record<string, string | string[] | undefined>): boolean {
  return params.at === "photo";
}
