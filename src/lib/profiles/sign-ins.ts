import { instagramSignInOn } from "./instagram";
import { tiktokSignInOn } from "./tiktok";
import { youtubeSignInOn } from "./youtube";

/** Whether a host can sign in at this network right now, which is the only way to connect an account (plans/106-sign-in-only.md). */
export function signInOnFor(network: string): boolean {
  return network === "instagram" ? instagramSignInOn() : network === "tiktok" ? tiktokSignInOn() : network === "youtube" ? youtubeSignInOn() : false;
}
