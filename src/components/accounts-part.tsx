import { eq } from "drizzle-orm";
import { connectInstagram, connectTikTok, connectYouTube, pickHeading, removeSocial, setVideos } from "@/app/host/actions";
import { UnlinkButton } from "@/app/host/unlink-button";
import { VideosSlide } from "@/components/videos-slide";
import { db, schema } from "@/db";
import type { Language } from "@/lib/home/languages";
import { failingSources } from "@/lib/posts/jobs";
import { networksWithPosts } from "@/lib/posts/sources";
import { slidesOf } from "@/lib/posts/views";
import { accountsSaid } from "@/lib/profiles/accounts-said";
import { bioSettings } from "@/lib/profiles/bio-check";
import { headingChoice } from "@/lib/profiles/heading";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { ownPhotoState } from "@/lib/profiles/photo";
import { countsForLive, isShownToOthers } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { hasVideosSlide, postsApply, videosSlideOn } from "@/lib/profiles/videos-slide";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { youtubePhotoOn } from "@/lib/profiles/youtube-photo";
import { switches } from "@/lib/safety/switches";

const smallButton = "rounded border border-neutral-500 px-3 py-1.5 text-sm";
const primaryButton = "rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white";

/**
 * "My social media accounts", on the Account page, for everyone (the founder, 1 January 2027;
 * plans/206-accounts-in-my-account.md): "should probably be in the my account section instead of hosting section
 * because customers can also link their social medias". It stood on the Hosting page for a host, and inside the
 * photo's choices for everyone else; now it is one part in one place.
 *
 * An account is connected by signing in at its network, and in no other way (plans/106-sign-in-only.md). Each
 * connected account has "Unlink" and, for a YouTube channel, the one slide "Show my YouTube videos"
 * (plans/205-one-videos-slide.md). A host has two things more, which are about her page: what is not ordinary
 * about an account there, and "Use as my heading".
 *
 * Who may connect what. A host: every network whose sign-in is set up and that she has not linked by signing in
 * yet (the founder, 1 January 2027: "B, hide linked ones"). Anyone else, as before: a network that can give a
 * photo, and that they have not connected yet (plans/129-customers-connect-accounts.md, rule 7: their
 * account is used for their photo and its name). With nothing to connect and nothing connected, someone who
 * does not host has no such part at all.
 *
 * `said`: what a step in this part has to say, at its top, where the page opens (src/lib/profiles/accounts-address.ts).
 */
export async function AccountsPart({ userId, host, said, language, now }: { userId: string; host: boolean; said: string | null; language: Language; now: Date }) {
  const mine = await accountsSaid(language);
  const own = await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId)).orderBy(schema.socialAccounts.network);
  const connected = own.filter((social) => social.confirmedAt && isNetwork(social.network));
  const has = (network: string) => connected.some((social) => social.network === network);
  // The photo that came from an account goes with it; and someone who does not host, whose photo was removed and
  // locked, is offered no account to connect (as before the move: their account is for their photo and its name).
  const photoState = await ownPhotoState(userId);
  // A network that can give a photo right now: Connect's own key for Instagram and for YouTube, TikTok's sign-in.
  const offered = (
    host
      ? [
          { network: "instagram" as const, on: instagramSignInOn(), action: connectInstagram },
          { network: "tiktok" as const, on: tiktokSignInOn(), action: connectTikTok },
          { network: "youtube" as const, on: youtubeSignInOn(), action: connectYouTube },
        ]
      : [
          { network: "instagram" as const, on: Boolean(bioSettings().instagram) && instagramSignInOn() && !has("instagram"), action: connectInstagram },
          { network: "tiktok" as const, on: tiktokSignInOn() && !has("tiktok"), action: connectTikTok },
          { network: "youtube" as const, on: youtubePhotoOn() && !has("youtube"), action: connectYouTube },
        ]
  ).filter((one) => one.on && (host || !photoState.locked));
  // A button stands only for a network that is not linked yet (the founder, 1 January 2027, of three pictures:
  // "B, hide linked ones"), so the part gets shorter as she links. It stays where she still has to sign in: beside
  // an account our people confirmed by hand, or one with no number of its own yet (the screen tells her to press it).
  const proven = (network: string) => connected.some((social) => social.network === network && countsForLive(social) && Boolean(social.providerAccountId));
  const buttons = host ? offered.filter((one) => !proven(one.network)) : offered;
  // (A sentence a step left is still said: the last account was just unlinked, or a sign-in could not start.)
  if (!host && buttons.length === 0 && connected.length === 0 && !said) return null;

  const networkName = (network: string) => (isNetwork(network) ? NETWORKS[network].label : network);
  const postsOn = host ? (await switches()).postsNetworks : [];
  const videoSlides = postsOn.length > 0 ? await slidesOf(userId) : new Map<string, { on: boolean }>();
  const videosFailing = postsOn.length > 0 ? await failingSources(now, userId) : [];
  // With two or more accounts that are shown on her page she can pick which one is her heading (plans/62, "Heading
  // choice"; a YouTube channel whose name is not shown cannot be it: plans/136, rule 12).
  const heading = host ? headingChoice(connected.filter(isShownToOthers)) : null;
  // What goes with an account, said in the little box before it is unlinked: the photo that came from it, her posts.
  const ownPhoto = photoState.photo;
  const hasPosts = host ? await networksWithPosts(userId) : new Set<string>();

  return (
    <section id="social" className="mt-10 scroll-mt-4" data-accounts-part={host ? "host" : "person"}>
      <h2 className="text-lg font-semibold">{mine.accounts.title}</h2>
      {/* Why she links one, in one line, for a host only (the founder's wording, 1 January 2027). */}
      {host && (
        <p className="mt-1 text-sm opacity-70" data-why-link>
          {mine.accounts.whyLink}
        </p>
      )}
      {said ? (
        <p role="status" className="mt-3 rounded border border-neutral-400 p-3 text-sm" data-part-said>
          {said}
        </p>
      ) : null}
      {/* Said only while no sign-in is set up at all: not to a host who has linked every network. */}
      {host && offered.length === 0 && (
        <p className="mt-3 text-sm" data-connect-none>
          {mine.accounts.none}
        </p>
      )}
      {buttons.map((one) => (
        <form key={one.network} action={one.action} className="mt-3">
          <button type="submit" className={primaryButton} {...{ [`data-connect-${one.network}`]: "" }}>
            {mine.connect(NETWORKS[one.network].label)}
          </button>
          {/* Nothing is explained under a button (the founder, 1 January 2027: "long and unnecessary"), but the one
              thing that makes the sign-in fail: Instagram takes only a Creator or Business account. */}
          {one.network === "instagram" && (
            <p className="mt-1 text-sm opacity-70" data-instagram-kind>
              {mine.terms.instagramKind}
            </p>
          )}
        </form>
      ))}
      {connected.length > 0 && (
        <ul className="mt-3 space-y-3">
          {connected.map((social) => {
            // Under "Unlink YouTube?": what goes. She is found by a handle only while it is shown on her page; and where
            // nothing goes but the account, the account itself is named, so that the box never opens on nothing.
            const goes = mine.unlinkLines(networkName(social.network), { found: host && isShownToOthers(social), photo: ownPhoto?.network === social.network, posts: hasPosts.has(social.network) });
            const slideOn = videosSlideOn(social, host, postsOn, videoSlides.get(social.network)?.on ?? false);
            return (
              <li key={social.id} className="rounded border border-neutral-400 p-3 text-sm" data-account={social.network}>
                <p className="font-medium">
                  {networkName(social.network)}: @{social.nameKey}
                </p>
                {/* An ordinary connected account says nothing more: only what is not ordinary on her page is said. */}
                {host && (
                  <p className={!isShownToOthers(social) || !countsForLive(social) ? "mt-1 text-green-700" : "hidden"} data-account-shown={isShownToOthers(social) ? "yes" : "no"}>
                    {!isShownToOthers(social) ? mine.accounts.confirmedNotShown : countsForLive(social) ? null : mine.accounts.confirmedByHand}
                  </p>
                )}
                {/* One slide, "Show my YouTube videos" (plans/205-one-videos-slide.md): a host's new videos as posts on her
                    page, and a person's newest videos for the hosts they book. Nothing stands under it. */}
                {hasVideosSlide(social, host, postsOn) && (
                  <div className="mt-2 flex items-center gap-3" data-videos-slide={slideOn ? "on" : "off"}>
                    <VideosSlide id={social.id} channel={social.providerAccountId ?? ""} on={slideOn} label={mine.slide(networkName(social.network))} change={setVideos} />
                    <p className="min-w-0">
                      <span className="font-medium">{mine.slide(networkName(social.network))}</span>
                      {postsApply(social.network, host, postsOn) && videosFailing.some((failing) => failing.network === social.network) && (
                        <span className="mt-1 block" data-videos-failing>
                          {mine.failing(networkName(social.network))}
                        </span>
                      )}
                    </p>
                  </div>
                )}
                {heading?.current === social.id && (
                  <p className="mt-1 opacity-70" data-heading-now>
                    {mine.accounts.isHeading}
                  </p>
                )}
                <div className="mt-2 flex gap-4">
                  {heading?.others.includes(social.id) && (
                    <form action={pickHeading}>
                      <input type="hidden" name="id" value={social.id} />
                      <button type="submit" className={smallButton} data-use-as-heading>
                        {mine.accounts.asHeading}
                      </button>
                    </form>
                  )}
                  <form action={removeSocial}>
                    <input type="hidden" name="id" value={social.id} />
                    {/* Asked first, in a little box at the word (the founder, 30 December 2026): what goes, "Not now" first. */}
                    <UnlinkButton
                      label={mine.unlink}
                      says={mine.unlinkSays(`${networkName(social.network)} @${social.nameKey}`)}
                      sure={{
                        title: mine.unlinkAsk(networkName(social.network)),
                        lines: goes.length > 0 ? goes : [`${networkName(social.network)} @${social.nameKey}`],
                        yes: mine.unlink,
                        no: mine.notNow,
                      }}
                    />
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
