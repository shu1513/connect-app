import { router } from "expo-router";
import { useState } from "react";
import { HOST_PHOTO_SAID, takeSaid } from "@/lib/just-said";
import { isHosting } from "@/lib/hosting-rules";
import { wordsNow } from "@/lib/language";
import { PhotoScreen, type PhotoShown } from "@/ui/photo-screen";

/**
 * A host's photo part in the Hosting answer. Someone who has not applied yet has none, and is told so, in the
 * language in effect when the answer is read (the area "photo"; plans/171, piece 3f).
 */
const pick = (data: unknown): PhotoShown | null => (isHosting(data) ? { photo: data.photo, paused: data.paused, name: data.profile?.displayName ?? "", none: wordsNow("photo").app.applyFirst } : null);
const TO = {
  upload: "/api/app/hosting/photo",
  remove: "/api/app/hosting/photo/remove",
  instagram: "/api/app/hosting/photo/instagram",
  youtube: "/api/app/hosting/photo/youtube",
  tiktok: { start: "/api/app/hosting/photo/tiktok", done: "/api/app/hosting/photo/tiktok-done" },
};

/**
 * A host's photo (plans/45-phone-apps/14-becoming-a-host.md, third piece): from the phone's own
 * pictures or its camera, from her connected Instagram, YouTube or TikTok account, updated, removed. The screen
 * itself is the one the Account screen's photo uses too (`PhotoScreen`); here it reads the Hosting
 * answer and sends to the Hosting addresses.
 */
export default function HostPhotoScreen() {
  // "Instagram unlinked.", when she was brought here by an unlinking that took her photo with it. Said once.
  const [saidFirst] = useState(() => takeSaid(HOST_PHOTO_SAID)?.words ?? null);
  return <PhotoScreen from="/api/app/hosting" pick={pick} to={TO} saidFirst={saidFirst} onBack={() => (router.canGoBack() ? router.back() : router.replace("/hosting"))} />;
}
