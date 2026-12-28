/**
 * Her photo by itself, right after a host connects an account (the founder, 27 December 2026: "take the picture
 * from the Instagram, YouTube or TikTok account she connects").
 *
 * SWITCHED OFF (`photoAfterConnectOn`), and it stays off until the founder says otherwise: Astra's check found that
 * it would make two things we tell people untrue. The line under the sign-in button says we read the account's
 * number and name "and nothing else" (accounts-terms.ts), and the Privacy Policy says we fetch the picture "when
 * you choose to use the account's profile picture as your photo". While it is off, her photo comes with one press
 * on the screen she lands on ("Use my Instagram photo"). Lawyer file, section 133.
 *
 * What it does when on: a host who has just connected her Instagram account or her YouTube channel by signing in,
 * and has no photo, gets the account's public profile picture as her photo: the very same press as "Use my
 * Instagram photo" (`takePhoto`), with every one of its rules. So the picture goes through the outside check before
 * anyone sees it, a host whose photo was removed and reported gets none, and a try counts against the day's limit.
 *
 * Nothing is said about how it ended (the founder, 15 December 2026: a photo that passed has no sentence). When no
 * photo came of it, for whatever reason, the screen she lands on simply has none, with the button to take it
 * herself, and that press says why.
 *
 * TikTok is not here: Connect keeps no key from TikTok, so its picture can only be had at a sign-in of its own
 * ("Use my TikTok photo", plans/33). Someone with no host profile is not here either: a customer presses the
 * button themself (plans/129).
 *
 * Before it is switched on (Astra's check, not done): "one account more" does not see an account that took another
 * one's place, and two sign-ins that come back at the same moment can be mixed up, so the step that confirms an
 * account should say itself that it connected one; and a photo she uploads in the very second the sign-in comes
 * back could be replaced.
 */
import { bioSettings } from "./bio-check";
import { ownPhotoState, takePhoto, type PhotoOptions } from "./photo";
import { youtubePhotoOn } from "./youtube-photo";

/** The switch: `PHOTO_AFTER_CONNECT=on`. Off unless set. Read where a sign-in comes back, before anything is counted. */
export const photoAfterConnectOn = (): boolean => process.env.PHOTO_AFTER_CONNECT === "on";

/** How long the sign-in's way back waits for the photo. The try goes on after that; the screen then has no photo yet. */
const WAIT_MS = 8_000;

/** Whether a photo can be taken from that network right now: Connect's own key for it is set (and YouTube is switched on). */
const canGive = (network: "instagram" | "youtube") => (network === "youtube" ? youtubePhotoOn() : Boolean(bioSettings().instagram));

/**
 * Called where a host's sign-in at Instagram or Google has come back, with how many of her accounts counted before
 * and count now. Does nothing unless this sign-in connected one more. Never throws: connecting an account worked,
 * whatever becomes of the photo.
 *
 * `options`: for the check script (scripts/photo-check.ts), which hands in its own stand-ins for the network and
 * the checking services, as it does to `takePhoto`; with its own reader it is let through without Connect's key.
 */
export async function photoAfterConnecting(input: { userId: string; network: "instagram" | "youtube"; before: number; after: number }, options: PhotoOptions = {}): Promise<void> {
  if (input.after <= input.before) return;
  try {
    // Without Connect's key nothing is started: a try that cannot work would cost one of her day's five.
    if (!options.read && !canGive(input.network)) return;
    const { photo, locked } = await ownPhotoState(input.userId);
    // She has a photo already (uploaded, or from another account): it stays. One that was removed and reported: none.
    if (photo || locked) return;
    // The network and up to three checking services, one after the other, can take most of a minute: she is not
    // kept waiting for that on her way back from the sign-in.
    const taken = takePhoto({ userId: input.userId, network: input.network }, options).then(
      () => undefined,
      (error: unknown) => console.error("[host-photo] the photo after connecting an account failed", error instanceof Error ? error.name : "error"),
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([taken, new Promise<void>((done) => (timer = setTimeout(done, WAIT_MS)))]);
    clearTimeout(timer);
  } catch (error) {
    console.error("[host-photo] the photo after connecting an account failed", error instanceof Error ? error.name : "error");
  }
}
