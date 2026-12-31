/**
 * Everything a host's page is made of for the person looking at it (plans/45-phone-apps/05-search-and-a-hosts-page.md),
 * put together in one place for the two that show it: the website's page (src/app/h/[handle]/page.tsx)
 * and the phone app's address (src/app/api/app/hosts/[handle]/route.ts). Every rule about who may
 * open which page, and what is left out for whom, lives here, once.
 *
 * It only reads. `membership`: the viewer's own membership with her (the phone app leaves it out when
 * memberships are switched off for the apps). `project`: her running project and its diary. The website's page asks for it; the
 * phone app never does (projects are not in the apps), and then nothing of a project is read at all.
 * `kept`: the times she keeps for this viewer that can be booked right now (plans/56). Again only the website's
 * page asks: a kept time is booked on the website, and nothing of one is read for the apps.
 */
import "server-only";
import { db } from "@/db";
import { canAddIntroVideo, introVideoOf } from "@/lib/intro/intro";
import { instantOffer, offerFor, openTimes } from "@/lib/booking/bookings";
import { keptTimesFor } from "@/lib/booking/kept-times";
import { firstLength } from "@/lib/booking/rules";
import { followingOf, hasBlocked } from "@/lib/follows/follows";
import { hostForMemberByHandle, membershipsOf, unusedGoesBackAt } from "@/lib/membership/access";
import { memberBookingView, memberOpenTimes } from "@/lib/membership/book";
import { otherPartWaiting, partOfferFor } from "@/lib/membership/part-call";
import { languageNames } from "@/lib/profiles/languages";
import { talkedBefore } from "@/lib/people/contacts";
import { photosOf } from "@/lib/profiles/photo";
import { publicProfile, type PublicProfile } from "@/lib/profiles/profiles";
import { contributionOf } from "@/lib/projects/ask";
import { postsOf } from "@/lib/projects/posts";
import { postsOfHost } from "@/lib/posts/views";
import { diaryFor } from "@/lib/projects/projects";
import { averageFor } from "@/lib/ratings/ratings";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { identityState } from "@/lib/safety/identity";

/** The site's own public address, without a slash at the end: what a full address sent out to a chat app starts with. */
export function siteAddress(): string {
  return (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * The full address of a host's page, as it is handed out to paste elsewhere: the website's "Share my link" and the
 * phone app's "Share this page" (plans/70-open-times-calendar.md, choice N2). The site's public address comes first;
 * the sign-in address stands in only when that is not set. One rule, so the two can never hand out different addresses.
 */
export function hostPageAddress(handle: string): string {
  return `${siteAddress()}/@${handle}`;
}

/**
 * The page a handle leads to for this viewer, or null. A page that is hidden from the public still
 * opens for a member of this host, and for someone she has invited, and for nobody else: that is
 * asked of the membership's own access rules, and the public reader is not loosened.
 */
export async function hostProfileFor(viewer: { id: string } | null, handle: string) {
  const open = await publicProfile(handle);
  // The host's photo is shown only on a page that is open to everyone (plans/29): a member or an invited person
  // who can open a hidden page sees the letter.
  // `listed`: anyone can find her, not only someone who has her address (plans/188-unlisted-page.md). An unlisted
  // page is open to all and listed nowhere: the page tells a search engine so, and is otherwise a public one.
  if (open) return { ...open, photoId: (await photosOf([open.userId])).get(open.userId) ?? null, openToAll: true, listed: !open.unlisted };
  const forMember = viewer ? await hostForMemberByHandle(viewer.id, handle) : null;
  // (`lengths`: only the card of a link's preview reads them, and a page that is not open to everyone has no such card.)
  return forMember ? { ...forMember, lengths: null as string | null, socials: [] as PublicProfile["socials"], photoId: null, openToAll: false, listed: false } : null;
}
export type HostProfileShown = NonNullable<Awaited<ReturnType<typeof hostProfileFor>>>;

/**
 * What this viewer can book with her the ordinary way, and whether a block stands between the two. Worked out fresh
 * on every visit; nothing here says why a time is closed. Someone she has blocked, or who has blocked her, is
 * offered nothing. A piece of its own so that the website's page can ask it once and hand the answer both to its
 * title for search engines and to the page (plans/165-found-by-google-and-ai.md, rule 9).
 */
export async function ordinaryOffer(viewer: { id: string } | null, hostId: string) {
  const blocked = viewer ? await isBlockedEitherWay(viewer.id, hostId) : false;
  // (As this viewer may ask her: a page she has hidden from the public still takes a request from her member.)
  return { blocked, offer: blocked ? null : await offerFor(viewer?.id ?? null, hostId) };
}

export async function gatherHostPage(
  viewer: { id: string } | null,
  profile: HostProfileShown,
  asked: { length?: unknown; mlength?: unknown },
  options: { project: boolean; membership?: boolean; kept?: boolean; /** The answer of `ordinaryOffer`, when the caller has asked it already. */ known?: Awaited<ReturnType<typeof ordinaryOffer>> },
) {
  // Whether anything of a membership is read at all. The phone app says no when memberships are switched off for the apps.
  const withMembership = options.membership !== false;
  const { blocked, offer } = options.known ?? (await ordinaryOffer(viewer, profile.userId));
  const { length, mlength } = asked;
  // The Follow button: for everyone but the host themselves and someone who has blocked this host. Whether the
  // host has blocked the viewer plays no part, so the button never gives a block away (plans/30, decision 3).
  // A new follow is only offered on a page that is open to everyone: that is what can be followed. Someone who
  // already follows keeps "Following / Unfollow" on a hidden page they can still open as a member.
  // Someone who is not signed in gets no button (the founder, 18 December 2026): a visitor's page is for booking a call.
  const ownFollow = viewer && viewer.id !== profile.userId && !(await hasBlocked(viewer.id, profile.userId)) ? await followingOf(viewer.id, profile.userId) : null;
  const follow = viewer?.id === profile.userId ? null : !viewer ? null : ownFollow === "following" || profile.openToAll ? ownFollow : null;
  // A member of this host: their time left and the times they can book with it, beside the ordinary way.
  const memberView = withMembership && viewer && viewer.id !== profile.userId && !blocked ? await memberBookingView(viewer.id, profile.userId, new Date()) : null;
  // Their own membership with this host, whatever state it is in: an invitation, the card step, a failed payment or a pause each get a line and a link.
  const own = withMembership && viewer && viewer.id !== profile.userId && !blocked ? (await membershipsOf(viewer.id)).find((membership) => membership.hostId === profile.userId && membership.status !== "ended") : undefined;
  const invitedUntil = own?.status === "invited" && own.inviteId && own.inviteExpiresAt && own.inviteExpiresAt > new Date() ? own.inviteExpiresAt : null;
  const memberChosen = !memberView || memberView.lengths.length === 0 ? null : typeof mlength === "string" && memberView.lengths.includes(Number(mlength)) ? Number(mlength) : firstLength(memberView.lengths);
  const memberTimes = memberView && memberChosen ? await memberOpenTimes(memberView, memberChosen, new Date()) : [];
  // The length the customer chose stays chosen; before any choice, the offered length closest to 30 minutes is shown.
  const chosen = offer && typeof length === "string" && offer.lengths.includes(Number(length)) ? Number(length) : offer ? firstLength(offer.lengths) : null;
  const starts = offer && chosen ? await openTimes(offer, chosen, new Date()) : [];
  // A member whose time covers none of her lengths (plans/169): her shortest call with that time and the rest by
  // card, at her general times that end inside his paid month. Not while another such request of his waits (rule 6).
  const partOffer = viewer && memberView && !memberChosen && offer?.canTakePaid ? await partOfferFor(db, { customerId: viewer.id, hostId: profile.userId, offer, now: new Date() }) : null;
  const part =
    partOffer && offer && !(await otherPartWaiting(db, partOffer.monthId))
      ? { ...partOffer.parts, starts: (await openTimes(offer, partOffer.parts.lengthMinutes, new Date())).filter((start) => start.getTime() + partOffer.parts.lengthMinutes * 60_000 <= partOffer.monthEndsAt.getTime()) }
      : null;
  const now = offer ? await instantOffer(profile.userId, new Date()) : null;
  const rating = await averageFor(profile.userId, "host", new Date());
  const languages = languageNames(profile.languages);
  // Her running project, with the newest post of its diary. Asked of the diary's own rule, which is "her page is
  // open to everyone": a member or an invited person who can open a hidden page does not see the project here.
  const diary = options.project ? await diaryFor(profile.handle) : null;
  const project = diary?.project.status === "running" ? diary.project : null;
  const [latestPost] = project ? (await postsOf(project.id)).posts : [];
  // A signed-in visitor's own line beside it: what they contribute, a card step to finish, or the way to contribute.
  const mine = project && viewer ? await contributionOf(viewer.id, project) : null;
  // A signed-in visitor who would be stopped at the booking page is offered the ID check here already.
  const offerIdCheck = Boolean(offer?.verifiedOnly && viewer && viewer.id !== profile.userId && !(await identityState(viewer.id)).passed);
  // The times she keeps for this viewer (plans/56, decision 7): only those the one rule says can be booked right now.
  const keptForViewer = options.kept && offer && viewer && viewer.id !== profile.userId ? await keptTimesFor(viewer.id, offer, new Date()) : [];
  // Her new videos as posts (plans/103-new-videos-as-posts.md): only on a page that is open to everyone, and not with a
  // block either way. She herself also gets the ones she hid, to show them again. Only for someone signed in (the
  // founder, 18 December 2026): a visitor's page is for booking a call. Her text posts follow the same rule (posts/text.ts).
  const videos = viewer && profile.openToAll && !blocked ? await postsOfHost(profile.userId, { own: viewer?.id === profile.userId }) : [];
  // Her introduction video (plans/136-host-intro-video.md, rule 7): only on a page that is open to everyone, and not with
  // a block either way. A visitor who is not signed in sees it too, unlike her posts.
  const introVideo = profile.openToAll && !blocked ? await introVideoOf(profile.userId) : null;
  // "Add my intro video" in the video's place (the founder, 28 December 2026): for her alone, on her own page, while
  // it shows no video and she has none set. Only on a page that is open to everyone, where a video would be shown.
  const addIntro = viewer?.id === profile.userId && profile.openToAll && !introVideo ? await canAddIntroVideo(profile.userId) : false;
  // A member of hers while she is not taking calls (plans/155, rule 6a): when what he has not used goes back to his card.
  const unusedBackAt = withMembership && viewer && viewer.id !== profile.userId && !blocked && !memberView ? await unusedGoesBackAt(viewer.id, profile.userId, new Date()) : null;
  // "We talked 7 times" for someone who has talked with her (plans/164-we-talked.md, rules 20 and 21): how often,
  // since when and when last, by the one rule her own side counts by, and the viewer's own photo to stand on the
  // corner of hers. Nothing for someone signed out, for herself, or before a first call. Only for someone who booked
  // HER: someone who was only ever her host knows her as their customer, and that she has a page is hers to tell
  // (the rule of the list, `contactsOf`). And not once the viewer has blocked her. Her block of the viewer takes
  // nothing away: his own history must never give a block away (plans/30, decision 3).
  const before = viewer && viewer.id !== profile.userId ? (await talkedBefore(viewer.id, [profile.userId], new Date())).get(profile.userId) : undefined;
  const together = viewer && before && before.calls > before.hosted && !(await hasBlocked(viewer.id, profile.userId)) ? { times: before.calls, firstAt: before.firstCallAt, lastAt: before.lastCallAt, ownPhotoId: (await photosOf([viewer.id])).get(viewer.id) ?? null } : null;
  return { unusedBackAt, keptForViewer, blocked, offer, follow, memberView, own, invitedUntil, memberChosen, memberTimes, part, chosen, starts, now, rating, languages, project, latestPost, mine, offerIdCheck, videos, introVideo, addIntro, together };
}
