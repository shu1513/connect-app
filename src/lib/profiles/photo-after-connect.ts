/**
 * Her photo by itself, right after a host connects an account (the founder, 27 December 2026: "take the picture
 * from the Instagram, YouTube or TikTok account she connects").
 *
 * When a host has just connected her Instagram account or her YouTube channel by signing in there, and has no
 * photo, the account's public profile picture is taken as her photo: the very same press as "Use my Instagram
 * photo" (`takePhoto`), with every one of its rules. So the picture goes through the outside check before anyone
 * sees it, a host whose photo was removed and reported gets none, and a try counts against the day's limit.
 *
 * Nothing is said about how it ended (the founder, 15 December 2026: a photo that passed has no sentence). When no
 * photo came of it, for whatever reason, the screen she lands on simply has none, with the button to take it
 * herself, and that press says why.
 *
 * TikTok is not here: Connect keeps no key from TikTok, so its picture can only be had at a sign-in of its own
 * ("Use my TikTok photo", plans/33). Someone with no host profile is not here either: a customer presses the
 * button themself (plans/129).
 */
import { bioSettings } from "./bio-check";
import { ownPhotoState, takePhoto, type PhotoOptions } from "./photo";
import { youtubePhotoOn } from "./youtube-photo";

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
    await takePhoto({ userId: input.userId, network: input.network }, options);
  } catch (error) {
    console.error("[host-photo] the photo after connecting an account failed", error instanceof Error ? error.name : "error");
  }
}
