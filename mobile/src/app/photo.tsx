import { router } from "expo-router";
import { isAccount } from "@/lib/account-rules";
import { PhotoScreen, type PhotoShown } from "@/ui/photo-screen";

/** A person's photo part in the Account answer: their own, or for a host the one her Hosting screens show. */
const pick = (data: unknown): PhotoShown | null => (isAccount(data) ? { photo: data.photo.own, paused: null, name: data.details.name.value, none: data.photo.onHosting ?? "" } : null);
/** "Use my Instagram photo" is a host's step alone, at her own address: the answer offers it to nobody else. */
const TO = { upload: "/api/app/account/photo", remove: "/api/app/account/photo/remove", instagram: "/api/app/hosting/photo/instagram" };

/**
 * A person's photo, from the Account screen (plans/45-phone-apps/18-the-account-page.md): from the
 * phone's own pictures or its camera, removed. For someone with no host profile, hosts they ask for
 * a call see it beside their name. A host has here what her Hosting screens have (the founder,
 * 15 December 2026). The screen itself is the one the Hosting screens use (`PhotoScreen`); here it
 * reads the Account answer and sends to the Account addresses.
 */
export default function OwnPhotoScreen() {
  return <PhotoScreen from="/api/app/account" pick={pick} to={TO} onBack={() => (router.canGoBack() ? router.back() : router.replace("/account"))} />;
}
