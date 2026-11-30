import { router } from "expo-router";
import { isAccount } from "@/lib/account-rules";
import { PhotoScreen, type PhotoShown } from "@/ui/photo-screen";

/** The photo part of someone with no host profile, in the Account answer. A host has none here, and is told where hers is. */
const pick = (data: unknown): PhotoShown | null => (isAccount(data) ? { photo: data.photo.own, paused: null, name: data.details.name.value, none: data.photo.onHosting ?? "" } : null);
/** Someone with no host profile has no confirmed social media account, so there is no step for one. */
const TO = { upload: "/api/app/account/photo", remove: "/api/app/account/photo/remove", instagram: null };

/**
 * The photo of someone with no host profile (plans/45-phone-apps/18-the-account-page.md): from the
 * phone's own pictures or its camera, removed. Hosts they ask for a call see it beside their
 * name. The screen itself is the one a host's photo uses (`PhotoScreen`); here it reads the
 * Account answer and sends to the Account addresses.
 */
export default function OwnPhotoScreen() {
  return <PhotoScreen from="/api/app/account" pick={pick} to={TO} onBack={() => (router.canGoBack() ? router.back() : router.replace("/account"))} />;
}
