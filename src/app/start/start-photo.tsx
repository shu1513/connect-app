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
 * Her photo on "Connect and verify my accounts" (the founder, 27 December 2026): shown only once she has connected an
 * account, so this is drawn by that screen for a host with an account that counts, and never before.
 *
 * With a photo: the photo, and a small "Change photo" that opens the ways to get another one in place. Without one,
 * which is how she arrives from the sign-in (taking the picture by itself is switched off,
 * src/lib/profiles/photo-after-connect.ts): her letter beside a button for each connected account that can give a
 * photo, so one press gives her one, and "Upload a photo", which opens in place. Where no account of hers can give
 * a photo, the upload stands open.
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
  // Each button names its account, also the one her photo is from: nothing beside the picture says where it came from here.
  const from = (network: "instagram" | "tiktok" | "youtube") => own.use(NETWORKS[network].label);

  const networkWays = (
    <>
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
    </>
  );
  const fromAny = fromInstagram || fromTikTok || fromYouTube;
  // A plain form to an address of its own: a picture does not fit into the app's ordinary forms (plans/35).
  const uploadWay = (
    <form method="post" action="/photo?from=start" encType="multipart/form-data" className="text-sm" data-photo-upload>
      <label className="block">
        {photo ? own.photo.uploadAnother : own.photo.uploadFirst}
        <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
      </label>
      <button type="submit" className={`${choice} mt-2`}>
        {own.photo.upload}
      </button>
    </form>
  );
  // (No triangle on what opens in place: the words are underlined, as a link is.)
  const opens = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";
  const link = "text-sm underline underline-offset-2";

  return (
    <div className="mt-6" data-start-photo={photo ? "has" : "none"}>
      {photo ? (
        <details>
          <summary className={`${opens} flex items-center gap-4`}>
            <HostPhoto photoId={photo.id} name={name} />
            <span className={link} data-start-photo-change>
              {changeLabel}
            </span>
          </summary>
          <div className="mt-3 grid gap-3" data-start-photo-ways>
            {networkWays}
            {uploadWay}
          </div>
        </details>
      ) : fromAny ? (
        // No photo yet, and an account that can give one: her letter beside the one press that gets it. Uploading opens in place.
        <>
          <div className="flex items-center gap-4">
            <HostPhoto photoId={null} name={name} />
            <div className="grid flex-1 gap-3" data-start-photo-ways>
              {networkWays}
            </div>
          </div>
          <details className="mt-3">
            <summary className={`${opens} ${link}`} data-start-photo-upload>
              {own.photo.upload}
            </summary>
            <div className="mt-3">{uploadWay}</div>
          </details>
        </>
      ) : (
        <>
          <HostPhoto photoId={null} name={name} />
          <div className="mt-3" data-start-photo-ways>
            {uploadWay}
          </div>
        </>
      )}
    </div>
  );
}
