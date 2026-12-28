/**
 * Opens a page of Connect's website in the phone's browser sheet, over the app
 * (plans/45-phone-apps/03-signing-in.md, decision 6). Only ever a page of the server in the app's
 * settings; nothing of the app's sign-in goes with it.
 */
import * as WebBrowser from "expo-web-browser";
import { AppState, Linking, Platform } from "react-native";
import { SERVER_USABLE } from "./auth";
import { isCalendarFilePage } from "./call-rules";
import { SERVER } from "./config";

/**
 * Only pages anyone may read: a page that needs the website's own sign-in would show the browser's person, not the
 * app's. These are the legal documents of the website, also one exact version of one ("/terms?version=2026-11-20"),
 * which is what the step that accepts them links to.
 */
const READABLE = /^\/(rules|terms|payment-terms|privacy|host-agreement|copyright|identity-notice)(\?version=[0-9A-Za-z-]+)?$/;
/**
 * The one page that does need the website's sign-in: the page of a report, where its reporter adds a picture
 * (plans/62-stand-in-hosts.md, part 2, decision 17). The person logs in there if the browser does not know them;
 * the page shows a report only to the person who made it, so a browser signed in as somebody else gets "not found".
 */
const REPORT_PAGE = /^\/report\/saved\/[0-9]{1,12}$/;
/**
 * And the page of the face check before one call (plans/62-stand-in-hosts.md, part 4, decision 35): Amazon's
 * screen for it has no version for the app, so the app opens the website's page. It needs the website's sign-in
 * too, and exists only for the host of the call in its address.
 */
const FACE_CHECK_PAGE = /^\/face-check\?call=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/**
 * The same page with no call: the face check a host on hold starts from her own screens
 * (plans/179-someone-else-took-my-call-without-staff.md, part 3). It needs the website's sign-in too.
 */
export const HOLD_CHECK_PAGE = "/face-check";

/**
 * The website's page "Become a host" (plans/108-become-a-host-page.md): what hosting is, for anyone, with example
 * screens. It needs no sign-in and says nothing of what the apps may not name, so the app's first screen and its
 * Hosting screen may open it. Becoming a host inside the app stays the Hosting screen's own "Apply to host".
 * Its address was "/become-a-host" until 28 December 2026; the website leads that one on to this one, so a copy
 * of the app from before still opens the page.
 */
export const BECOME_A_HOST_PAGE = "/creators";

export function isWebsitePage(page: string): boolean {
  return page === BECOME_A_HOST_PAGE || page === HOLD_CHECK_PAGE || READABLE.test(page) || REPORT_PAGE.test(page) || FACE_CHECK_PAGE.test(page);
}

/** Whether this is the page of a face check before a call: the only page the call's screen opens. */
export function isFaceCheckPage(page: string): boolean {
  return FACE_CHECK_PAGE.test(page);
}

export async function openWebsite(page: string): Promise<void> {
  if (!SERVER_USABLE || !isWebsitePage(page)) return;
  await WebBrowser.openBrowserAsync(`${SERVER}${page}`).catch(() => {});
}

/**
 * Opens an outside company's own page (Stripe's, for the ID check or the payout account) in the
 * phone's browser sheet, and in the phone's ordinary browser if the sheet cannot be opened
 * (plans/45-phone-apps/14b-outside-pages.md, decision 1). The caller has already checked that the
 * address is that company's own. False when neither could be opened.
 *
 * `still` says whether the person is still on the screen they pressed on: if the sheet fails only
 * after they have left, the ordinary browser is not opened behind their back.
 */
export async function openOutside(address: string, still: () => boolean = () => true): Promise<boolean> {
  try {
    await WebBrowser.openBrowserAsync(address);
    return true;
  } catch {
    if (!still()) return true;
    return Linking.openURL(address).then(
      () => true,
      () => false,
    );
  }
}

/**
 * Waits until the person is back in the app after `openOutside`, for a step that goes on then (the payout form
 * after the ID check: plans/176-two-steps-to-start.md, part 3). An iPhone's sheet has been closed by the time its
 * opening answers. An Android phone's browser tab answers at once and lies over the app, which comes to the front
 * again when the tab is closed.
 */
export function backInApp(): Promise<void> {
  if (Platform.OS !== "android") return Promise.resolve();
  return new Promise((resolve) => {
    let away = AppState.currentState !== "active";
    const listener = AppState.addEventListener("change", (now) => {
      if (now !== "active") {
        away = true;
        return;
      }
      if (!away) return;
      listener.remove();
      resolve();
    });
  });
}

/**
 * Hands a call's calendar file to the phone ("Add to calendar", its third choice;
 * plans/145-calls-in-your-own-calendar/02-add-to-calendar.md, part 2a). The app adds nothing to a phone's
 * calendar itself and asks for no permission: it opens the file's address in the phone's own browser, which
 * knows what to do with such a file (an iPhone offers to add it to Calendar, an Android phone downloads it).
 *
 * The phone's own browser, not the sheet over the app: the sheet is made for reading pages, and whether it takes
 * a download differs from phone to phone. Nothing of the app's sign-in goes along. The address holds the server's
 * key for this one file, good for a few minutes. False when the phone opened nothing.
 */
export async function openCalendarFile(page: string): Promise<boolean> {
  if (!SERVER_USABLE || !isCalendarFilePage(page)) return false;
  return Linking.openURL(`${SERVER}${page}`).then(
    () => true,
    () => false,
  );
}
