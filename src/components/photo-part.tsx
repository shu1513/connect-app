import { eq } from "drizzle-orm";
import { removeOwnPhoto } from "@/app/account/actions";
import { usePhoto, useTikTokPhoto } from "@/app/host/actions";
import { db, schema } from "@/db";
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { bioSettings } from "@/lib/profiles/bio-check";
import { ownPhotoState } from "@/lib/profiles/photo";
import { photoPartSaid } from "@/lib/profiles/photo-said";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubePhotoOn } from "@/lib/profiles/youtube-photo";

const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
const primaryButton = "rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white";

/** The sentence a step on the photo has to say, in the photo part itself: the page opens there. */
export function PhotoSaid({ said }: { said: string | null }) {
  if (!said) return null;
  return (
    <p role="status" className="mt-3 rounded border border-neutral-400 p-3 text-sm" data-photo-said>
      {said}
    </p>
  );
}

/**
 * What a person can do with their photo (plans/29, plans/33, plans/35, plans/129): a button for each connected
 * account that can give one, "Remove", and the upload form. It stands on the Account page alone, for a host and
 * for everyone else, under the photo at the top of that page (./top-photo.tsx; the founder, 1 January 2027: "My
 * account only". Until then a host had it on her Hosting page too). Every button brings the person back to the
 * Account page. `said` is what their last step here has to say, if anything.
 *
 * Someone with no host profile connects an account right here, by signing in at the network (the founder,
 * 15 December 2026: "customers should be able to connect too"): a button for each network that can give a photo,
 * and under the buttons the accounts they have connected, each with "Unlink". A host connects on her Hosting
 * page, where her accounts are also shown on her page. A customer's account is used for the photo and shown to
 * nobody.
 *
 * No words of explanation stand here (the founder, 15 December 2026): what is done with a picture is on the
 * privacy page, and each limit is said when it is met.
 *
 * The photo comes from a connected Instagram account or YouTube channel, with Connect's own key for that network,
 * from a connected TikTok account, at a sign-in there (Connect keeps no key from TikTok), or from a picture the
 * person uploads.
 */
export async function PhotoPart({ userId, said, host, justRemoved = false }: { userId: string; said: string | null; host: boolean; /** Her photo went a moment ago with the account it came from. */ justRemoved?: boolean }) {
  const [state, socials] = await Promise.all([
    ownPhotoState(userId),
    db
      .select({ id: schema.socialAccounts.id, network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId, confirmedAt: schema.socialAccounts.confirmedAt, hostVideosFor: schema.socialAccounts.hostVideosFor })
      .from(schema.socialAccounts)
      .where(eq(schema.socialAccounts.userId, userId)),
  ]);
  const confirmed = (network: string) => socials.find((social) => social.network === network && social.confirmedAt) ?? null;
  // "Connect my Instagram" and "Unlink", in the reader's language (plans/171, piece 3e), and the photo's own
  // sentences (piece 3f).
  const own = await photoPartSaid();
  // Which networks can give a photo right now: Connect's own key for Instagram and for YouTube, TikTok's sign-in.
  const can = { instagram: Boolean(bioSettings().instagram), tiktok: tiktokSignInOn(), youtube: youtubePhotoOn() };
  const fromInstagram = can.instagram && Boolean(confirmed("instagram"));
  const fromTikTok = can.tiktok && Boolean(confirmed("tiktok"));
  // A channel is asked for by its lasting number, which every channel connected by signing in has.
  const fromYouTube = can.youtube && YOUTUBE_CHANNEL.test(confirmed("youtube")?.providerAccountId ?? "");
  // How many accounts someone with no host profile has connected: the sentence about who sees their photo names
  // the accounts too then (plans/132). The accounts themselves stand in "My social media accounts" on the same page
  // (src/components/accounts-part.tsx; the founder, 1 January 2027), with "Connect my …", "Unlink" and the slide.
  const connectedCount = host ? 0 : socials.filter((social) => social.confirmedAt && isNetwork(social.network)).length;
  const { photo } = state;

  if (state.locked)
    return (
      <>
        <PhotoSaid said={said} />
        <p className="mt-2 text-sm">{own.locked}</p>
        {connectedCount > 0 && <p className="mt-2 text-sm opacity-70">{own.photo.whoSeesAccounts}</p>}
      </>
    );
  return (
    <>
      {/* With an account connected, or one offered to connect, the sentence names the accounts too (plans/132). */}
      {!host && <p className="mt-2 text-sm opacity-70">{connectedCount > 0 ? own.photo.whoSeesWithAccounts : own.photo.whoSees}</p>}
      <PhotoSaid said={said} />
      {/* The photo itself, or the letter, stands right above, at the top of the page (./top-photo.tsx). No date
          (the founder, 16 December 2026): a picture from an account names the account, an uploaded one needs no words. */}
      {photo?.network === "upload" ? null : (
        <p className="mt-3 text-sm">{photo ? own.from(isNetwork(photo.network) ? NETWORKS[photo.network].label : photo.network, String(photo.sourceNameKey)) : justRemoved && host ? own.photo.letterInstead : host ? own.photo.noneLetter : own.photo.noneLetterForHosts}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {/* One button for each confirmed account that can give a photo. The one the photo came from reads "Update". */}
        {fromInstagram && (
          <form action={usePhoto}>
            <input type="hidden" name="network" value="instagram" />
            <input type="hidden" name="back" value="account" />
            <button type="submit" className={photo ? smallButton : primaryButton}>
              {photo?.network === "instagram" ? own.photo.update : own.use(NETWORKS.instagram.label)}
            </button>
          </form>
        )}
        {fromTikTok && (
          <form action={useTikTokPhoto}>
            <input type="hidden" name="back" value="account" />
            <button type="submit" className={photo ? smallButton : primaryButton}>
              {photo?.network === "tiktok" ? own.photo.update : own.use(NETWORKS.tiktok.label)}
            </button>
          </form>
        )}
        {fromYouTube && (
          <form action={usePhoto}>
            <input type="hidden" name="network" value="youtube" />
            <input type="hidden" name="back" value="account" />
            <button type="submit" className={photo ? smallButton : primaryButton}>
              {photo?.network === "youtube" ? own.photo.update : own.use(NETWORKS.youtube.label)}
            </button>
          </form>
        )}
        {photo && (
          <form action={removeOwnPhoto}>
            <button type="submit" className="text-sm underline underline-offset-2">
              {own.remove}
            </button>
          </form>
        )}
      </div>
      {/* A plain form to an address of its own: a picture does not fit into the app's ordinary forms (plans/35). */}
      <form method="post" action="/photo" encType="multipart/form-data" className="mt-4 text-sm" data-photo-upload>
        <label className="block">
          {photo ? own.photo.uploadAnother : own.photo.uploadFirst}
          <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
        </label>
        <button type="submit" className={`mt-2 ${!photo && !fromInstagram && !fromTikTok && !fromYouTube ? primaryButton : smallButton}`}>
          {own.photo.upload}
        </button>
      </form>
    </>
  );
}
