import { and, eq, isNotNull } from "drizzle-orm";
import { usePhoto, useTikTokPhoto } from "@/app/host/actions";
import { HostPhoto } from "@/components/host-photo";
import { warm } from "@/components/warm-ui";
import { db, schema } from "@/db";
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { bioSettings } from "@/lib/profiles/bio-check";
import { ownPhotoState } from "@/lib/profiles/photo";
import { photoPartSaid } from "@/lib/profiles/photo-said";
import { NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubePhotoOn } from "@/lib/profiles/youtube-photo";

/**
 * Her photo on "Connect one of my accounts" (the founder, 27 December 2026): shown only once she has connected an
 * account, so this is drawn by that screen for a host with an account that counts, and never before.
 *
 * With a photo: the photo, and a small "Change photo" that opens the ways to get another one in place. Without one
 * (her account is at TikTok, where the picture needs a sign-in of its own; or the picture that was taken by itself
 * after she connected did not come through): her letter, and the same ways, open.
 *
 * The ways are the Hosting page's own (src/components/photo-part.tsx), each saying that it was pressed here, so
 * that she comes back to this screen: a button for each connected account that can give a photo, and the upload.
 * "Remove" is not here: it stands on her Hosting page and her Account page.
 *
 * Someone whose photo was removed and reported sees nothing here; her Hosting page says so.
 */
export async function StartPhoto({ userId, name, changeLabel }: { userId: string; name: string; /** "Change photo". */ changeLabel: string }) {
  const [state, socials, own] = await Promise.all([
    ownPhotoState(userId),
    db
      .select({ network: schema.socialAccounts.network, providerAccountId: schema.socialAccounts.providerAccountId })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.userId, userId), isNotNull(schema.socialAccounts.confirmedAt))),
    photoPartSaid(),
  ]);
  if (state.locked) return null;
  const { photo } = state;
  const confirmed = (network: string) => socials.find((social) => social.network === network) ?? null;
  // Which networks can give a photo right now, as in the photo part: Connect's own key for Instagram and for YouTube, TikTok's sign-in.
  const fromInstagram = Boolean(bioSettings().instagram) && Boolean(confirmed("instagram"));
  const fromTikTok = tiktokSignInOn() && Boolean(confirmed("tiktok"));
  const fromYouTube = youtubePhotoOn() && YOUTUBE_CHANNEL.test(confirmed("youtube")?.providerAccountId ?? "");
  const choice = `${warm.startChoice} w-full`;
  const from = (network: "instagram" | "tiktok" | "youtube") => (photo?.network === network ? own.photo.update : own.use(NETWORKS[network].label));

  const ways = (
    <div className="mt-3 grid gap-3" data-start-photo-ways>
      {fromInstagram && (
        <form action={usePhoto}>
          <input type="hidden" name="network" value="instagram" />
          <input type="hidden" name="back" value="start" />
          <button type="submit" className={choice} data-start-photo-from="instagram">
            {from("instagram")}
          </button>
        </form>
      )}
      {fromTikTok && (
        <form action={useTikTokPhoto}>
          <input type="hidden" name="back" value="start" />
          <button type="submit" className={choice} data-start-photo-from="tiktok">
            {from("tiktok")}
          </button>
        </form>
      )}
      {fromYouTube && (
        <form action={usePhoto}>
          <input type="hidden" name="network" value="youtube" />
          <input type="hidden" name="back" value="start" />
          <button type="submit" className={choice} data-start-photo-from="youtube">
            {from("youtube")}
          </button>
        </form>
      )}
      {/* A plain form to an address of its own: a picture does not fit into the app's ordinary forms (plans/35). */}
      <form method="post" action="/photo?from=start" encType="multipart/form-data" className="text-sm" data-photo-upload>
        <label className="block">
          {photo ? own.photo.uploadAnother : own.photo.uploadFirst}
          <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
        </label>
        <button type="submit" className={`${choice} mt-2`}>
          {own.photo.upload}
        </button>
      </form>
    </div>
  );

  return (
    <div className="mt-6" data-start-photo={photo ? "has" : "none"}>
      {photo ? (
        <details>
          {/* (No triangle: the words are underlined, as a link is.) */}
          <summary className="flex cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
            <HostPhoto photoId={photo.id} name={name} />
            <span className="text-sm underline underline-offset-2" data-start-photo-change>
              {changeLabel}
            </span>
          </summary>
          {ways}
        </details>
      ) : (
        <>
          <HostPhoto photoId={null} name={name} />
          {ways}
        </>
      )}
    </div>
  );
}
