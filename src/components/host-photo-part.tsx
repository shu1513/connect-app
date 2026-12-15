import { eq } from "drizzle-orm";
import { removeOwnPhoto as removeOnAccount } from "@/app/account/actions";
import { removeOwnPhoto as removeOnHosting, usePhoto, useTikTokPhoto } from "@/app/host/actions";
import { HostPhoto } from "@/components/host-photo";
import { LocalTime } from "@/components/local-time";
import { db, schema } from "@/db";
import { APP_NAME } from "@/lib/home/app-name";
import { bioSettings } from "@/lib/profiles/bio-check";
import { ownPhotoState } from "@/lib/profiles/photo";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";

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
 * A host's photo, under the heading "Your photo" (plans/29, plans/33, plans/35): the photo she has, a button for
 * each confirmed account that can give one, "Remove", and the upload form. It stands on the Hosting page and, the
 * same to the letter, on the Account page (the founder, 15 December 2026: a host looks for her photo there too).
 * `back` says which of the two it stands on: every button brings her back to the page she pressed it on. `said` is
 * what her last step here has to say, if anything.
 *
 * No words of explanation stand here (the founder, 15 December 2026): what is done with a picture is on the
 * privacy page, and each limit is said when it is met.
 *
 * The photo comes from a confirmed Instagram account, with Connect's own key for Instagram, from a confirmed TikTok
 * account, at a sign-in there (Connect keeps no key from TikTok), or from a picture she uploads.
 */
export async function HostPhotoPart({ userId, name, back, said }: { userId: string; name: string; back: "host" | "account"; said: string | null }) {
  const [state, socials] = await Promise.all([
    ownPhotoState(userId),
    db.select({ network: schema.socialAccounts.network, confirmedAt: schema.socialAccounts.confirmedAt }).from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId)),
  ]);
  const confirmed = (network: string) => socials.some((social) => social.network === network && social.confirmedAt);
  const fromInstagram = Boolean(bioSettings().instagram) && confirmed("instagram");
  const fromTikTok = tiktokSignInOn() && confirmed("tiktok");
  const { photo } = state;

  if (state.locked)
    return (
      <>
        <PhotoSaid said={said} />
        <p className="mt-2 text-sm">{`Your photo was removed by ${APP_NAME}, and you cannot choose another one. If you have questions, write to us.`}</p>
      </>
    );
  return (
    <>
      <PhotoSaid said={said} />
      <div className="mt-3 flex items-center gap-4">
        <HostPhoto photoId={photo?.id ?? null} name={name} />
        <p className="text-sm">
          {photo?.network === "upload" ? (
            <>
              Uploaded <LocalTime iso={photo.takenAt.toISOString()} />.
            </>
          ) : photo ? (
            <>
              From {isNetwork(photo.network) ? NETWORKS[photo.network].label : photo.network} @{photo.sourceNameKey}, taken <LocalTime iso={photo.takenAt.toISOString()} />.
            </>
          ) : (
            "You have no photo yet. Your page shows this letter."
          )}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {/* One button for each confirmed account that can give a photo. The one the photo came from reads "Update". */}
        {fromInstagram && (
          <form action={usePhoto}>
            <input type="hidden" name="network" value="instagram" />
            <input type="hidden" name="back" value={back} />
            <button type="submit" className={photo ? smallButton : primaryButton}>
              {photo?.network === "instagram" ? "Update" : "Use my Instagram photo"}
            </button>
          </form>
        )}
        {fromTikTok && (
          <form action={useTikTokPhoto}>
            <input type="hidden" name="back" value={back} />
            <button type="submit" className={photo ? smallButton : primaryButton}>
              {photo?.network === "tiktok" ? "Update" : "Use my TikTok photo"}
            </button>
          </form>
        )}
        {photo && (
          <form action={back === "account" ? removeOnAccount : removeOnHosting}>
            <button type="submit" className="text-sm underline underline-offset-2">
              Remove
            </button>
          </form>
        )}
      </div>
      {/* A plain form to an address of its own: a picture does not fit into the app's ordinary forms (plans/35). */}
      <form method="post" action={back === "account" ? "/photo?from=account" : "/photo"} encType="multipart/form-data" className="mt-4 text-sm" data-photo-upload>
        <label className="block">
          {photo ? "Upload another picture" : "Upload a picture"} (JPEG, PNG or WebP, up to 10 MB)
          <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full" />
        </label>
        <button type="submit" className={`mt-2 ${!photo && !fromInstagram && !fromTikTok ? primaryButton : smallButton}`}>
          Upload a photo
        </button>
      </form>
    </>
  );
}
