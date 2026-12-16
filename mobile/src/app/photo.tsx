import { router } from "expo-router";
import { isAccount } from "@/lib/account-rules";
import { PhotoScreen, type PhotoShown } from "@/ui/photo-screen";

/** A person's photo part in the Account answer: their own, or for a host the one her Hosting screens show. */
const pick = (data: unknown): PhotoShown | null => (isAccount(data) ? { photo: data.photo.own, paused: null, name: data.details.name.value, none: data.photo.onHosting ?? "" } : null);
/**
 * A picture from a connected account is taken at one set of addresses for everyone, with a host profile or without
 * (plans/129; the addresses keep "hosting" in their name, which installed apps know).
 */
const TO = {
  upload: "/api/app/account/photo",
  remove: "/api/app/account/photo/remove",
  instagram: "/api/app/hosting/photo/instagram",
  youtube: "/api/app/hosting/photo/youtube",
  tiktok: { start: "/api/app/hosting/photo/tiktok", done: "/api/app/hosting/photo/tiktok-done" },
  // "Disconnect" beside a connected account of someone with no host profile (plans/137-disconnect-an-account.md).
  disconnect: (id: string) => `/api/app/account/accounts/${encodeURIComponent(id)}/disconnect`,
};

/**
 * A person's photo, from the Account screen (plans/45-phone-apps/18-the-account-page.md): from the
 * phone's own pictures or its camera, from a connected Instagram, YouTube or TikTok account,
 * removed. For someone with no host profile, hosts they ask for a call see it beside their name. A host has here what her Hosting screens have (the founder,
 * 15 December 2026). The screen itself is the one the Hosting screens use (`PhotoScreen`); here it
 * reads the Account answer and sends to the Account addresses.
 */
export default function OwnPhotoScreen() {
  return <PhotoScreen from="/api/app/account" pick={pick} to={TO} onBack={() => (router.canGoBack() ? router.back() : router.replace("/account"))} />;
}
