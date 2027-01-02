import { withNotice } from "@/lib/notice";

/**
 * Where a person is sent after a step on their photo: the photo part of the page they pressed the button on, with
 * the sentence the step has to say. A photo that passed its check has none (the founder, 15 December 2026: only a
 * photo that did not pass is spoken of), and the person simply sees their new photo. `at=photo` tells the page to
 * show the sentence in the photo part, where the page opens, and not at its top, which is out of sight by then, and
 * to open the choices under the photo.
 *
 * `/start`: her photo on "Connect and verify my accounts" (the founder, 27 December 2026). She comes back to that
 * screen, which says the sentence at its top; it is small enough to be in sight.
 */
export type PhotoPage = "/account" | "/start";
export function photoAddress(page: PhotoPage, text: string): string {
  if (page === "/start") return text ? `${withNotice("/start", text)}&at=account` : "/start?at=account";
  // `at=photo` also with nothing to say: the choices under the photo are a fold (1 January 2027), and it opens only
  // with `at=photo`. Someone who just connected an account finds "Use my … photo" in it.
  return text ? `${withNotice(page, text)}&at=photo#photo` : `${page}?at=photo#photo`;
}

/**
 * Which page a photo's button says it was pressed on: the Account page, unless it names `/start`. (The Hosting page
 * has no photo part any more: the founder, 1 January 2027, "My account only".)
 */
export function photoPageOf(back: unknown): PhotoPage {
  return back === "start" ? "/start" : "/account";
}

/** Whether a page's sentence belongs in its photo part (see `photoAddress`). */
export function saidAtPhoto(params: Record<string, string | string[] | undefined>): boolean {
  return params.at === "photo";
}
