import { InvitationMessage } from "@/components/invitation-message";
import { invitationToShow } from "@/lib/membership/after-call";
import { declineOnPageAction } from "./membership/actions";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { CallLengths } from "@/components/call-lengths";
import { RequestBox } from "@/components/request-box";
import { memberSaidIn } from "@/lib/membership/member-said";
import { partOfferLine } from "@/lib/membership/part-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { memberTimeIn } from "@/lib/membership/time-words";
import { NowBox } from "@/components/now-box";
import { SlotPicker } from "@/components/slot-picker";
import { FollowButton } from "@/components/follow-button";
import { WriteTo } from "@/components/write-to";
import { mayMessageHost } from "@/lib/conversations/send";
import { WaitBox } from "@/components/wait-box";
import { waitOf } from "@/lib/waits/waits";
import { readNotice } from "@/lib/notice";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { nowSaid } from "@/lib/booking/now-said";
import { goneSaid, payAfterPrice } from "@/lib/booking/now-words";
import { BlockButton } from "@/components/block-button";
import { hasBlocked } from "@/lib/follows/follows";
import { firstLength } from "@/lib/booking/rules";
import { keptTimePath } from "@/lib/booking/kept-times";
import { formatMoney } from "@/lib/payments/access";
import { ShareLink } from "@/components/copy-link";
import { HostPhoto } from "@/components/host-photo";
import { WeTalkedLines } from "@/components/we-talked";
import { photosTogether } from "@/lib/home/we-talked";
import { Rating } from "@/components/rating";
import { askTitleSaid, notTakingSaid } from "@/lib/home/host-words";
import { lengthSaid } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { viewerLanguage } from "@/lib/language";
import { roughFigureFor } from "@/lib/rates/reader";
import { words } from "@/words/areas";
import { gatherHostPage, hostPageAddress, hostProfileFor, ordinaryOffer, siteAddress } from "@/lib/profiles/host-page";
import { shareLinkSaid } from "@/lib/share-link-said";
import { canBeAsked, factsText, foundFacts, foundLine, foundTitle } from "@/lib/profiles/found-words";
import { todayIn } from "@/lib/booking/slots";
import { RESERVE, lengthChoiceIn, lengthPriceIn, memberUnusedBack, membershipLinkWords, membershipStateWords } from "@/lib/profiles/host-page-words";
import { PREVIEW_SIZE, previewCode, previewDescription, previewTitle } from "@/lib/profiles/preview-words";
import { ownLine } from "@/lib/projects/lines";
import { firstLines } from "@/lib/projects/rules";
import { getSignedIn, getUser } from "@/lib/session";
import { SitePage } from "@/components/site-page";
import { VisitSignal } from "@/components/visit-signal";
import { VideoPosts } from "@/components/video-posts";
import { ClosePart } from "@/components/close-part";
import { IntroVideo } from "@/components/intro-video";
import { connectYouTube, saveIntro } from "@/app/host/actions";
import { introVideoForHosting } from "@/lib/intro/intro";
import { accountsSaid } from "@/lib/profiles/accounts-said";
import { NETWORKS } from "@/lib/profiles/social";
import { pagePosts, readAfter } from "@/lib/posts/rules";
import { insightsSaid, postsSaid, videoSaid } from "@/lib/posts/post-said";
import { resultLinesOf } from "@/lib/posts/result-counting";
import { stoppedSaid, textPostsOnPage } from "@/lib/posts/text";
import { HostIdNeeded } from "@/components/host-id-needed";
import { setVideoHidden } from "./video-actions";
import { deletePostAction } from "./text-post-actions";
import { WritePost } from "./write-post";
import { switches } from "@/lib/safety/switches";
import { warm } from "@/components/warm-ui";
import { APP_NAME } from "@/lib/home/app-name";

// Always built fresh, so hiding or suspending a profile takes effect at once.
export const dynamic = "force-dynamic";

const lengthList = `${warm.input} mt-1 block`;


/**
 * The page title and the page itself share one lookup per request. A page that is hidden from the
 * public still opens for a member of this host, and for someone she has invited, and for nobody
 * else: that is asked of the membership's own access rules, and the public reader is not loosened.
 */
const loadProfile = cache(async (handle: string) => hostProfileFor(await getUser(), handle));

/**
 * What the person looking can book with her the ordinary way: asked once for a request, and shared by the title
 * for search engines and the page, so the two can never say different things (plans/165-found-by-google-and-ai.md,
 * rule 9). Someone she has blocked is offered nothing in either.
 */
const loadOffer = cache(async (hostId: string) => ordinaryOffer(await getUser(), hostId));

/**
 * Her lengths, the one shown first, and her price, when her page invites a stranger to book; null when it does not
 * (plans/165, rule 8: she takes calls, can be paid, requests are not switched off, and her hours are not only for
 * her members). The first length is the one the page shows before any choice, whatever length the address names.
 */
const loadAsked = cache(async (hostId: string) => {
  const { offer } = await loadOffer(hostId);
  if (!offer || !canBeAsked(offer, (await switches()).requestsOff, todayIn(offer.timeZone, new Date()))) return null;
  const minutes = firstLength(offer.lengths);
  return minutes === null ? null : { minutes, pricePer15Cents: offer.pricePer15Cents, currency: offer.currency, lengths: offer.lengths };
});

export async function generateMetadata(props: PageProps<"/h/[handle]">): Promise<Metadata> {
  const { handle } = await props.params;
  const profile = await loadProfile(handle);
  // The same title for every page that cannot be shown, so nothing is given away. A person reads it, on the tab: in their language.
  if (!profile) return { title: words(await viewerLanguage(), "host-page").notFound };
  // Her name first, her confirmed account after it ("Maya (YouTube @mayacooks)"); never the Connect handle as "@handle" (plans/62-stand-in-hosts.md, decision 28).
  const title = previewTitle(profile);
  // The card a chat app makes from her link (plans/71-link-preview.md) is only for a page that is open to everyone:
  // a hidden page a member or an invited person can open carries none, and tells a search engine not to list it
  // (plans/165-found-by-google-and-ai.md, rule 2).
  if (!profile.openToAll) return { title, robots: { index: false, follow: false } };
  const description = previewDescription(profile);
  // Full addresses on the site's public address: a bare path would be sent out with "localhost" in front.
  const address = hostPageAddress(profile.handle);
  const picture = `${address}/preview?v=${previewCode(profile)}`;
  // For a search engine and an AI reader (plans/165, rules 6 to 8): a title and a line that say what can be done
  // here, when it can be done. The card below keeps its own title and sentence (rule 10).
  const asked = await loadAsked(profile.userId);
  return {
    // The invitation stands alone, with no site name after it (the founder, 23 December 2026); her name alone gets the site's name as every page does.
    title: asked ? { absolute: foundTitle(profile, true) } : foundTitle(profile, false),
    description: foundLine(profile, asked),
    // An unlisted page keeps its card for a chat app (she sends her link herself) and tells a search engine not to
    // list it (plans/188-unlisted-page.md).
    ...(profile.listed ? {} : { robots: { index: false, follow: false } }),
    // The page opens under many addresses (a chosen length, a chosen time); this one is the page (rule 13).
    alternates: { canonical: address },
    openGraph: { title, description, url: address, siteName: APP_NAME, type: "website", images: [{ url: picture, ...PREVIEW_SIZE, alt: `${title}. ${description}` }] },
    twitter: { card: "summary_large_image", title, description, images: [picture] },
  };
}

/** A host's public page. Anyone can open it, logged in or not. */
export default async function HostPublicPage(props: PageProps<"/h/[handle]">) {
  const { handle } = await props.params;
  const profile = await loadProfile(handle);
  if (!profile) {
    // Someone signed in who still has terms to accept is read as a guest above, so a hidden page she may open (as a
    // member, or invited) looks like no page at all. She is sent to accept first and comes back here; for every
    // handle alike, also one that does not exist, so nothing is given away (plans/91).
    const person = await getSignedIn();
    if (person && !person.closed && person.emailVerified && !person.welcomed) {
      // The length she chose comes back with her: the page's own links carry it.
      const { length, mlength } = await props.searchParams;
      const kept = new URLSearchParams([...(typeof length === "string" ? [["length", length]] : []), ...(typeof mlength === "string" ? [["mlength", mlength]] : [])]).toString();
      redirect(`/welcome?next=${encodeURIComponent(`/@${handle}${kept && `?${kept}`}`)}`);
    }
    notFound();
  }

  // What a visitor reads on her page, in the reader's language (plans/171, piece 2e): the page's own sentences, the
  // month calendar's, and the small words it shares with other pages. What other pieces of that plan own (following,
  // a post she wrote) is English still.
  const language = await viewerLanguage();
  const said = words(language, "host-page");
  // What a membership with her says on this page (plans/171, part 4, piece 4c): the areas "member-time" and "member-time-terms".
  const memberWords = memberTimeSaid(language);
  // Her project's box (plans/171, piece 4k): an area only the website reads, since the phone apps show nothing of a project.
  const projectWords = words(language, "project-diary");
  // "Call now", its price and "… is not available right now" (piece 2j): the same words the box it opens says.
  const callNow = nowSaid(language);
  // Her intro video and her videos as posts (piece 3e). (Only the few sentences a card says go to the browser with it.)
  const introWords = words(language, "intro");
  const videoWords = words(language, "videos");
  const lengths = words(language, "lengths");
  const calendar = { language, times: words(language, "open-times"), zones: words(language, "zones") };
  // Everything the page is made of is put together in one place, shared with the phone app (src/lib/profiles/host-page.ts).
  const viewer = await getUser();
  // The rough figure beside a price in another money than the reader's own (plans/182, part 13). Nothing whenever anything is missing.
  const rough = await roughFigureFor({ timeZone: viewer?.timeZone ?? null, headers: await headers() });
  const query = await props.searchParams;
  const notice = readNotice(`/@${profile.handle}`, query);
  // "Call now" was pressed: the box under "Available now" stands open (plans/151-call-now-starts-at-accept.md,
  // part 5). Looking needs no account; asking does, so someone new signs up first and comes back to the open box,
  // with the length they chose (a host who does not charge).
  const callLength = typeof query.length === "string" && /^\d{1,3}$/.test(query.length) ? query.length : null;
  const callHere = `/@${profile.handle}?call=now${callLength ? `&length=${callLength}` : ""}`;
  const callOpen = query.call === "now";
  if (callOpen) {
    const person = await getSignedIn();
    if (!person || person.closed || !person.emailVerified) redirect(`/signup?next=${encodeURIComponent(`${callHere}#call-now`)}`);
    if (!person.welcomed) redirect(`/welcome?next=${encodeURIComponent(`${callHere}#call-now`)}`);
  }
  // The time the person chose on her calendar stands in the address, as an exact moment; anything else there is no time at all.
  const startDate = typeof query.start === "string" ? new Date(query.start) : null;
  const askedStart = startDate && !Number.isNaN(startDate.getTime()) ? startDate.toISOString() : null;
  const { unusedBackAt, offer, follow, memberView, own, invitedUntil, memberChosen, memberTimes, part, chosen, starts, now, rating, project, latestPost, mine, offerIdCheck, keptForViewer, videos, introVideo, addIntro, together } = await gatherHostPage(viewer, profile, query, { project: true, kept: true, known: await loadOffer(profile.userId) });
  // "Add my intro video" opens in place (the founder, 29 December 2026): read only for her, and only while it is offered.
  const introStand = addIntro ? await introVideoForHosting(profile.userId) : null;
  const introSaid = addIntro ? await accountsSaid(language) : null;
  // Their open invitation from this host, as the box at the top of the screen is sent it (plans/195-invite-with-a-message.md).
  const invitation = own && invitedUntil ? await invitationToShow(own.customerId, new Date(), { hostId: own.hostId }) : null;
  // The facts for machines (plans/165, rule 11), only on a page that is open to everyone. The lengths are in them
  // exactly when the title invites to book.
  const askedOf = profile.openToAll ? await loadAsked(profile.userId) : null;
  // (Not for an unlisted page: it is no search engine's to read, plans/188-unlisted-page.md.)
  const facts = profile.listed
    ? factsText(foundFacts(profile, { address: hostPageAddress(profile.handle), photo: profile.photoId ? `${siteAddress()}/host-photos/${profile.photoId}` : null, asked: askedOf }))
    : null;
  const canMessage = viewer ? await mayMessageHost(viewer.id, profile.userId) : false;
  // A time is only chosen together with its length: an address that names no length, or a length she no longer offers (she took it
  // away while the person signed up, say) opens with no time chosen, never with that start at another length and
  // another price (plans/147-sign-up-to-book.md, Astra's point 1).
  const boxStart = askedStart && typeof query.length === "string" && Number(query.length) === chosen ? askedStart : null;
  // The same for a time chosen in the member's box, for a call with member time and the rest by card (plans/169).
  const partStart = askedStart && part && query.part === "1" && typeof query.length !== "string" ? askedStart : null;
  // Her short text posts (plans/144-text-posts-by-hosts.md), and for her the box to write one. Read apart from what the
  // phone apps are handed (`gatherHostPage`), by the rules her videos have; nothing while the founder's switch is off.
  // "Show more" (the founder, 17 December 2026): her first six posts, then ten more at each press, until her first
  // post. The address carries where the list ends, as the last post's moment and number (`after`), never a count.
  const after = readAfter(query.after);
  const texts = await textPostsOnPage(profile.userId, viewer?.id ?? null, after);
  // Videos and text posts in one list, the newest first, cut where this view of the page ends.
  const listed = pagePosts(
    [
      ...videos.map((video) => ({ id: video.id, at: video.publishedAt, card: { id: video.id, networkName: video.networkName, words: video.words, publishedIso: video.publishedAt.toISOString(), hidden: video.hidden, address: video.address, player: video.player } })),
      ...texts.posts.map((post) => ({ id: post.id, at: post.createdAt, card: { text: true as const, id: post.id, words: post.words, publishedIso: post.createdAt.toISOString(), takenDown: post.takenDown, waiting: post.waiting } })),
    ],
    after,
  );
  const posts = listed.shown.map((post) => post.card);
  // How each of her posts did, for her alone (plans/161-post-results.md): nobody else is ever handed these lines.
  const postNumbers = viewer?.id === profile.userId ? Object.fromEntries(await resultLinesOf(profile.userId, posts.map((post) => post.id), insightsSaid(language))) : undefined;
  // The way to the next ten: this page again, with what the person chose on it kept, down to the last post shown.
  // A plain address, so it also works with script switched off; the page then opens at that last post.
  const last = listed.shown[listed.shown.length - 1];
  const more = listed.next && last ? `/@${profile.handle}?${new URLSearchParams([...["length", "mlength", "part", "start"].flatMap((name) => (typeof query[name] === "string" ? [[name, query[name]]] : [])), ["after", listed.next]])}#post-${last.id}` : null;
  // The cookie line names the networks of the videos that are on the page.
  const networksShown = [...new Set(posts.flatMap((post) => ("text" in post ? [] : [post.networkName])))];
  // Whether the viewer has blocked her already: the "Block" link is then not shown again (plans/120, decision 29).
  const viewerBlocks = viewer && viewer.id !== profile.userId ? await hasBlocked(viewer.id, profile.userId) : false;
  // Counting visits (plans/72-page-visits.md): only while the founder's switch is on, the page is open to all, and
  // the person looking is not the host. Drawing the page still only reads; the signal is the browser's own request.
  // (The login itself is asked, as the counting does: a host who must accept new terms first is still the host.)
  // "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): under her calendar, for everyone but herself and
  // someone who has blocked her; not while the founder's switch is off. Someone who is not signed in is sent to sign up
  // and comes back here; his marks are not carried through.
  const waitLength = offer && chosen && offer.takesRequests ? chosen : memberChosen;
  const waitShown = Boolean(waitLength) && viewer?.id !== profile.userId && !viewerBlocks && !(await switches()).timeWaitsOff;
  const waitSaved = waitShown && viewer ? await waitOf(viewer.id, profile.userId) : null;
  const waitPerson = waitShown && !viewer ? await getSignedIn() : null;
  // (Her own page, opened before she accepted new terms: she is read as a guest above, and is shown no link.)
  const waitNode =
    waitShown && waitLength && waitPerson?.id !== profile.userId ? (
      <WaitBox
        handle={profile.handle}
        hostId={profile.userId}
        name={profile.displayName}
        length={waitLength}
        saved={waitSaved ? { id: waitSaved.id, marks: waitSaved.hours, timeZone: waitSaved.timeZone } : null}
        link={said.notify}
        said={{ notify: words(language, "notify"), zones: calendar.zones }}
        back={`/@${profile.handle}${typeof query.length === "string" && chosen ? `?length=${chosen}` : ""}`}
        signIn={viewer ? null : `${!waitPerson || waitPerson.closed || !waitPerson.emailVerified ? "/signup" : "/welcome"}?next=${encodeURIComponent(`/@${profile.handle}#wait`)}`}
      />
    ) : null;
  const tellVisit = profile.openToAll && (await getSignedIn())?.id !== profile.userId && (await switches()).pageVisitsOnAt !== null;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 pt-6 pb-10 sm:px-6 sm:py-12">
      {tellVisit && <VisitSignal key={profile.handle} handle={profile.handle} />}
      {/* Nobody sees this block; a search engine and an AI reader read it. Her own words are made safe in `factsText`. */}
      {facts && <script type="application/ld+json" data-found-facts dangerouslySetInnerHTML={{ __html: facts }} />}
      <div className="flex items-center gap-4">
        {/* Her photo, with the visitor's own small on its corner once the two have talked (plans/164-we-talked.md, rule 20). */}
        <span className="relative inline-flex shrink-0">
          <HostPhoto photoId={profile.photoId} name={profile.displayName} big />
          {together?.ownPhotoId && photosTogether(together.times, together.ownPhotoId, profile.photoId) && (
            <span className="absolute -end-2 -bottom-1 inline-flex rounded-full ring-2 ring-white" data-own-photo>
              <HostPhoto photoId={together.ownPhotoId} name="" small />
            </span>
          )}
        </span>
        <div className="min-w-0">
          {/* Her name is the big line, and all her accounts stand right under it, one under the other and close
              together, each a link to that account (the founder, 15 December 2026). The accounts are what is proven
              (she signed in there); the name is only typed, so the two stay together. Each link is 28 pixels tall:
              less than the 44 of the page's other links, because the founder wants little space between them. A
              page hidden from the public shows none of her accounts. */}
          {/* "Share my link" stands beside her name, for her alone, on her own page (the founder, 28 December 2026: she
              looks at her page and can share it there and then; "next to the name instead of on its own line"). Where
              the two do not fit side by side, on a narrow phone with a long name, the button goes under the name. Not
              held to the foot of the screen, where it would lie over the booking buttons of a phone. Only on a page
              that is open to everyone: the link to a hidden page opens for nobody but her members. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className={warm.title} data-host-heading>
              {profile.displayName}
            </h1>
            {viewer?.id === profile.userId && profile.openToAll && (
              <span data-own-share>
                <ShareLink address={hostPageAddress(profile.handle)} said={await shareLinkSaid()} />
              </span>
            )}
          </div>
          {profile.socials.length > 0 && (
            <ul className="mt-0.5 text-sm" data-socials>
              {profile.socials.map((social) => (
                <li key={social.network}>
                  <a href={social.lasting ?? social.url} target="_blank" rel="me noopener noreferrer" className="inline-flex min-h-7 items-center underline decoration-[#c2410c] underline-offset-4">
                    {`${social.label} @${social.name}`}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {/* A host nobody has rated yet has no line here (the founder, 15 December 2026). */}
          {rating && (
            <p className="text-sm">
              <Rating shown={rating} words={words(language, "small")} language={language} />
            </p>
          )}
          {/* "We talked 7 times · Since March" and "Last time Dec 2", for someone who has talked with her (rule 20). */}
          {together && (
            <div className="mt-1 text-sm">
              <WeTalkedLines talked={{ times: together.times, firstAt: together.firstAt.toISOString(), lastAt: together.lastAt.toISOString() }} name={null} said={words(language, "we-talked")} language={language} />
            </div>
          )}
        </div>
      </div>

      {/* Her introduction video (plans/136-host-intro-video.md): right under her photo, name and accounts, before
          everything else (the founder, 15 December 2026). It starts by itself, without sound. The picture's address
          carries the video's number only so that a browser does not show the picture of a video she has replaced. */}
      {introVideo && <IntroVideo key={introVideo} videoKey={introVideo} pictureSrc={`/h/${profile.handle}/intro-picture?v=${introVideo}`} name={profile.displayName} own={viewer?.id === profile.userId} said={{ words: { ownCannotPlay: introWords.ownCannotPlay, frameTitle: introWords.frameTitle, play: introWords.play }, hosting: words(language, "frame").hosting, language }} />}
      {/* While she has none: "Add my intro video", for her alone, in the video's place, so the spot itself shows her
          where it will stand (the founder, 28 December 2026). A press opens the part right there, with what the
          Hosting page's "My intro video" holds, and leads to no other page (the founder, 29 December 2026): the saved
          video then stands in this very place. Only "Connect my YouTube" leaves, for Google's own sign-in, and comes
          back here with the field open. It opens without a script. */}
      {addIntro && introStand && introSaid && (
        <details className="mt-2" open={query.intro === "open"} data-add-intro>
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center underline decoration-[#c2410c] underline-offset-4 [&::-webkit-details-marker]:hidden">{introWords.addMine}</summary>
          <div className="mt-2 max-w-xl text-sm" data-intro-in-place={introStand.channel?.hasNumber ? "link" : "connect"}>
            {introStand.channel?.hasNumber ? (
              <form action={saveIntro}>
                <input type="hidden" name="from" value="page" />
                <input type="hidden" name="owner" value={profile.userId} />
                <label className="block">
                  {introSaid.intro.linkLabel}
                  <input dir="ltr" type="text" name="link" required maxLength={300} inputMode="url" autoComplete="off" placeholder="https://youtu.be/…" className="mt-1 block w-full rounded border border-neutral-400 px-3 py-2" />
                </label>
                <p className="mt-1 opacity-70">{introSaid.intro.linkHint}</p>
                <p className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                    {introSaid.save}
                  </button>
                  <ClosePart href={`/@${profile.handle}`} className="rounded border border-neutral-500 px-4 py-2">
                    {words(language, "notify").cancel}
                  </ClosePart>
                </p>
              </form>
            ) : (
              <form action={connectYouTube}>
                <input type="hidden" name="from" value="page" />
                <input type="hidden" name="owner" value={profile.userId} />
                {/* No channel yet, or one from the days of a code in the bio, for which she signs in once. */}
                <p>{introStand.channel ? introSaid.introOutcome("needs_sign_in", introStand.channel.nameKey) : introSaid.intro.connectFirst}</p>
                <p className="mt-3 flex flex-wrap items-center gap-3">
                  <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                    {introSaid.connect(NETWORKS.youtube.label)}
                  </button>
                  <ClosePart href={`/@${profile.handle}`} className="rounded border border-neutral-500 px-4 py-2">
                    {words(language, "notify").cancel}
                  </ClosePart>
                </p>
              </form>
            )}
          </div>
        </details>
      )}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3">
          {notice}
        </p>
      )}

      {/* A time she keeps for the person looking (plans/56): at the top, each with its own link. Booked there, never from the lists below. */}
      {keptForViewer.length > 0 && (
        <section className={`${warm.card} mt-4 sm:mt-6`} data-kept-times>
          <h2 className="text-lg font-semibold">{say(said.keptTitle, { host: profile.displayName }, language)}</h2>
          <p className="mt-1">{say(said.keptWords, { host: profile.displayName }, language)}</p>
          <ul className="mt-3 space-y-2">
            {keptForViewer.map((kept) => (
              <li key={kept.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <LocalTime iso={kept.startsAt.toISOString()} minutes={kept.lengthMinutes} /> <span className="whitespace-nowrap">({lengthSaid(lengths, kept.lengthMinutes, language)})</span>
                </span>
                <Link href={keptTimePath(profile.handle, kept.id)} className={warm.button}>
                  {said.keptBook}
                </Link>
                {/* A time she proposed in place of a request expires (plans/69, decision 4): until when it is kept. */}
                {kept.expiresAt && (
                  <span className="w-full text-sm opacity-70" data-kept-until>
                    {/* One sentence, with the moment where its mark stands: the reader's own browser writes it. */}
                    {sentenceParts(said.keptUntil, {}, { until: kept.expiresAt.toISOString() }, language).map((part, index) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} /> : part.bold))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.about && <p dir="auto" className="mt-6 whitespace-pre-line text-[#57534e]" data-about>{profile.about}</p>}


      {/* "Follow" after her own words and her accounts (the founder, 14 December 2026). */}
      {/* Beside it, "Message", for someone who has had a call with her (the founder, 21 December 2026: "just like facebook"). */}
      {(follow || canMessage) && (
        <div className="mt-4 flex flex-wrap items-center gap-3" data-follow={follow ?? undefined}>
          {follow && <FollowButton state={follow} hostId={profile.userId} handle={profile.handle} name={profile.displayName} back={`/@${profile.handle}`} language={language} />}
          {canMessage && <WriteTo hostId={profile.userId} name={profile.displayName} back={`/@${profile.handle}`} short className={`${warm.secondary} ${warm.quiet}`} />}
        </div>
      )}

      {project && (
        <section className={`${warm.card} mt-6`} data-project-box>
          <h2 className="text-lg font-semibold">{project.name}</h2>
          <p className="mt-1 text-sm opacity-70">{say(projectWords.workingOn, { host: profile.displayName }, language)}</p>
          <p dir="auto" className="mt-2">{firstLines(latestPost ? latestPost.text : project.description, 200)}</p>
          <p className="mt-3">
            <Link href={`/@${profile.handle}/project`} className={warm.secondary}>
              {projectWords.read}
            </Link>
          </p>
          {mine?.own ? (
            <p className="mt-3" data-own-line={mine.own.is}>
              <Link href={`/contributions/${mine.own.contributionId}`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                {ownLine(mine.own, formatMoney, projectWords, language)}
              </Link>
            </p>
          ) : mine && mine.offered.length > 0 ? (
            <p className="mt-3" data-own-line="contribute">
              <Link href={`/@${profile.handle}/project#contribute`} className="inline-flex min-h-11 items-center underline underline-offset-2">
                {projectWords.contribute}
              </Link>
            </p>
          ) : null}
        </section>
      )}

      {/* An open invitation, as the box at the top of the screen draws it (plans/195-invite-with-a-message.md): what the
          host wrote, the description, "Accept" (the page with the terms and "Join") and "Decline" (the invitation ends). */}
      {own && invitedUntil && invitation && invitation.inviteId === own.inviteId && (
        <section className={`${warm.card} mt-6`} data-invitation-on-page>
          <h2 className="text-lg font-semibold">{memberSaidIn(language).inviteTitle(profile.displayName)}</h2>
          {invitation.message && <InvitationMessage message={invitation.message} from={profile.displayName} />}
          <p className="mt-2">
            {memberSaidIn(language, invitation.currency)
              .popWhat(invitation.monthlyCents, invitation.minutes, invitation.until, invitation.percentOff)
              .map((part, index) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} /> : part.bold))}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link href={`/@${profile.handle}/membership?invite=${own.inviteId}`} className={warm.button} data-invitation-accept>
              {memberSaidIn(language).acceptInvitation}
            </Link>
            <form action={declineOnPageAction}>
              <input type="hidden" name="handle" value={profile.handle} />
              <input type="hidden" name="invite" value={own.inviteId ?? ""} />
              <button type="submit" className="inline-flex min-h-11 items-center rounded-full border border-stone-300 px-4 text-sm font-semibold" data-invitation-decline>
                {memberSaidIn(language).declineInvitation}
              </button>
            </form>
          </div>
        </section>
      )}
      {own && (own.status === "joining" || own.status === "unpaid" || own.status === "paused") && (
        <section className={`${warm.card} mt-6`}>
          <h2 className="text-lg font-semibold">{memberWords.words.pageTitle}</h2>
          <p className="mt-1">
            {membershipStateWords(own.status, memberWords)}
          </p>
          <p className="mt-3">
            <Link href={own.status === "unpaid" ? `/memberships/${own.id}/pay` : own.status === "paused" ? `/memberships/${own.id}` : `/@${profile.handle}/membership`} className={warm.secondary}>
              {membershipLinkWords(own.status, memberWords)}
            </Link>
          </p>
        </section>
      )}

      {memberView && (
        <section id="member" className={`${warm.card} mt-6 scroll-mt-4`}>
          <h2 className="text-lg font-semibold">{memberWords.words.pageTitle}</h2>
          <p className="mt-1">
            {sentenceParts(
              memberWords.words.pageLeft,
              { time: memberTimeIn(memberWords, memberView.minutesLeft, memberWords.words.pageLeft, MEMBER_TIME_WORDS.pageLeft), price: formatMoney(memberView.month.pricePer15Cents, memberView.month.currency) },
              { when: memberView.monthEndsAt.toISOString() },
              language,
            ).map((part, index) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} /> : <strong key={index}>{part.bold}</strong>))}
          </p>
          {own && (
            <p className="mt-1">
              <Link href={`/memberships/${own.id}`} className="underline underline-offset-2">
                {membershipLinkWords("active", memberWords)}
              </Link>
            </p>
          )}
          {memberView.month.status === "held" && (
            <p className="mt-2 text-sm opacity-70">
              {say(memberWords.terms.heldFirst, { amount: formatMoney(memberView.month.totalCents, memberView.month.currency) }, language)}
            </p>
          )}
          {!memberChosen && part ? (
            <>
              {/* Her shortest call, with his time and the rest by card (plans/169, rule 1). It is a request, asked right under the chosen time. */}
              <p className="mt-2" data-part-offer>
                {partOfferLine({ ...part, currency: memberView.month.currency }, memberWords)}
              </p>
              {part.starts.length === 0 ? (
                <p className="mt-4 text-sm opacity-70">{memberWords.words.noTimes}</p>
              ) : (
                <div className={warm.slots}>
                  <SlotPicker
                    zoneChoice
                    said={calendar}
                    starts={part.starts.map((start) => start.toISOString())}
                    hrefBase={`/@${profile.handle}?part=1`}
                    goOn={RESERVE}
                    box={{
                      start: partStart,
                      node: partStart ? <RequestBox profile={profile} asked={{ start: partStart, part: "1" }} here={`/@${profile.handle}?part=1&start=${encodeURIComponent(partStart)}`} now={new Date()} /> : null,
                    }}
                  />
                </div>
              )}
            </>
          ) : !memberChosen ? (
            <p className="mt-2">{say(memberWords.words.tooLittle, { host: profile.displayName }, language)}</p>
          ) : (
            <>
              {/* No sentence here (the founder, 21 December 2026: less to read): the box that books says both points before the booking. */}
              <CallLengths href={(minutes) => `/@${profile.handle}?mlength=${minutes}#member`} section="member" lengths={memberView.lengths} chosen={memberChosen} price={null} language={language} />
              {memberTimes.length === 0 ? (
                <p className="mt-4 text-sm opacity-70">{memberWords.words.noTimes}</p>
              ) : (
                <div className={warm.slots}>
                  <SlotPicker
                  zoneChoice
                    said={calendar}
                    starts={memberTimes.map((time) => time.startsAt.toISOString())}
                    hrefBase={`/@${profile.handle}/book?as=member&length=${memberChosen}`}
                    goOn={RESERVE}
                    marked={memberTimes.filter((time) => time.membersOnly).map((time) => time.startsAt.toISOString())}
                    markedLabel={memberWords.words.membersOnlyTime}
                  />
                </div>
              )}
              {!(offer && chosen && offer.takesRequests) && (
                <div id="wait" className="scroll-mt-4">
                  {waitNode}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* "Call now" opens the box in place: the card and the one button, with no page of its own and nothing to read
          first (plans/151-call-now-starts-at-accept.md, part 5; the founder, 19 December 2026). */}
      {now && (
        <section id="call-now" className={`${warm.available} mt-6 scroll-mt-4`}>
          <h2 className="text-lg font-semibold">
            <span aria-hidden className="me-2 inline-block h-3 w-3 rounded-full bg-green-600" />
            {said.availableNow}
          </h2>
          {now.payAfter ? (
            // A call now that is paid for after the call (plans/85-call-now-pay-after.md, decisions 1 and 2): no length, the price by the minute, one button.
            callOpen ? (
              // (The open box draws the price itself, from the same look at her offer that its button sends: the
              // price read and the price agreed to are then one, also when she changes it at that very moment.)
              <NowBox profile={profile} length={undefined} here={callHere} now={new Date()} />
            ) : (
              <>
                <p className="mt-2 font-medium" data-now-price="by-the-minute">
                  {payAfterPrice(formatMoney(now.offer.pricePer15Cents, now.offer.currency), formatMoney(perMinuteCents(now.offer.pricePer15Cents), now.offer.currency), "customer", callNow)}
                </p>
                {/* A plain link, so the page is loaded again and the browser brings the open box on screen. */}
                <p className="mt-4 text-sm">
                  <a href={`${callHere}#call-now`} className={warm.button} data-call-now>
                    {callNow.now.callNow}
                  </a>
                </p>
              </>
            )
          ) : callOpen && callLength && now.lengths.includes(Number(callLength)) ? (
            // A host who does not charge: the length that was chosen, and the same box with no card.
            <NowBox profile={profile} length={callLength} here={callHere} now={new Date()} />
          ) : (
            <form method="get" action={`/@${profile.handle}#call-now`} className="mt-4 flex flex-wrap items-end gap-3 text-sm">
              <input type="hidden" name="call" value="now" />
              <label className="block min-w-0 max-w-full">
                {said.nowLength}
                <select name="length" defaultValue={firstLength(now.lengths) ?? undefined} className={lengthList}>
                  {now.lengths.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {lengthChoiceIn({ page: said, lengths }, minutes, now.offer.pricePer15Cents, language, now.offer.currency, rough)}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className={warm.button}>
                {callNow.now.callNow}
              </button>
            </form>
          )}
        </section>
      )}
      {/* She switched "Available now" off (or took the call of someone else) a moment before the press. */}
      {!now && callOpen && viewer?.id !== profile.userId && (
        <section id="call-now" className={`${warm.card} mt-6 scroll-mt-4`} role="status" data-now-box="gone">
          <p>{goneSaid(callNow, profile.displayName)}</p>
        </section>
      )}

      <section id="ask" className={`${warm.card} mt-6 scroll-mt-4`}>
        <h2 className="text-lg font-semibold">{askTitleSaid(said, Boolean(memberView), Boolean(now), profile.displayName, language)}</h2>
        {!offer || !chosen || !offer.takesRequests ? (
          <>
            <p className="mt-2 text-sm opacity-70">{notTakingSaid(said, profile.displayName, offer, chosen, language)}</p>
            {/* A member of hers gets no email about her pause (plans/155, rule 6a): he reads here what happens to his month. */}
            {unusedBackAt && (
              <p className="mt-2 text-sm" data-member-unused-back>
                {memberUnusedBack(unusedBackAt, memberWords).map((part, index) => (typeof part === "string" ? part : <LocalTime key={index} iso={part.time} dateOnly />))}
              </p>
            )}
          </>
        ) : (
          <>
            {/* A host who only takes calls from people with a confirmed ID: said here since the price box left the page. */}
            {offer.verifiedOnly && (
              <p className="mt-2" data-verified-only>
                {say(said.verifiedOnly, { name: profile.displayName }, language)}
                {offerIdCheck && (
                  <>
                    {" "}
                    <Link href={`/identity?next=${encodeURIComponent(boxStart ? `/@${profile.handle}?length=${chosen}&start=${encodeURIComponent(boxStart)}` : `/@${profile.handle}`)}`} className="underline underline-offset-2">
                      {said.confirmLink}
                    </Link>
                  </>
                )}
              </p>
            )}
            <CallLengths href={(minutes) => `/@${profile.handle}?length=${minutes}#ask`} section="ask" lengths={offer.lengths} chosen={chosen} price={(minutes) => lengthPriceIn(lengths, minutes, offer.pricePer15Cents, language, offer.currency, rough)} language={language} />
            {starts.length === 0 ? (
              <p className="mt-4 text-sm opacity-70">{said.noTimes}</p>
            ) : (
              <div className={warm.slots}>
                {/* Asking happens right here, under the chosen time (plans/122-book-on-the-calendar.md): no page of its own. */}
                <SlotPicker
                  zoneChoice
                  said={calendar}
                  starts={starts.map((s) => s.toISOString())}
                  hrefBase={`/@${profile.handle}?length=${chosen}`}
                  goOn={RESERVE}
                  box={{
                    start: boxStart,
                    node: boxStart ? <RequestBox profile={profile} asked={{ start: boxStart, length: chosen }} here={`/@${profile.handle}?length=${chosen}&start=${encodeURIComponent(boxStart)}`} now={new Date()} /> : null,
                  }}
                />
              </div>
            )}
            <div id="wait" className="scroll-mt-4">
              {waitNode}
            </div>
          </>
        )}
      </section>

      {/* Her new videos as posts (plans/103-new-videos-as-posts.md), under everything that books a call. Nothing of a
          network is loaded with the page: a picture comes from Connect's own address, a player only after a press on play. */}
      {/* For her the section is drawn also when it is empty: the line she writes a post in stands in it (plans/144). */}
      {(posts.length > 0 || texts.box) && (
        <section id="videos" className={`${warm.card} mt-6 scroll-mt-4`} data-videos>
          <h2 className="text-lg font-semibold">{say(videoWords.title, { name: profile.displayName }, language)}</h2>
          {/* Only she is handed the line to write in. Without the ID check it is closed, with the sentence and the way to the check
              under it, as "Available now" is; so it is while her posting is stopped, with that sentence. */}
          {texts.box && (
            <WritePost owner={profile.userId} locked={texts.box.idStand !== "passed" || texts.box.stopped} name={profile.displayName} photoId={profile.photoId} said={postsSaid(language)}>
              {texts.box.stopped && (
                <p className="mt-2 text-sm" data-post-stopped>
                  {stoppedSaid(language)}
                </p>
              )}
              {texts.box.idStand !== "passed" && (
                <div className="mt-2">
                  <HostIdNeeded stand={texts.box.idStand} line="toUse" next={`/@${profile.handle}#videos`} />
                </div>
              )}
            </WritePost>
          )}
          {/* The cookie line is said only where a video is in the list. */}
          {networksShown.length > 0 && <p className={`${texts.box ? "mt-5" : "mt-1"} text-sm opacity-70`}>{networksShown.map((network) => say(videoWords.cookies, { network }, language)).join(" ")}</p>}
          {posts.length > 0 && <VideoPosts posts={posts} own={viewer?.id === profile.userId} report={Boolean(viewer) && viewer?.id !== profile.userId} host={{ name: profile.displayName, photoId: profile.photoId }} more={more} results={postNumbers} setHidden={setVideoHidden} removeText={deletePostAction} said={videoSaid(language)} />}
        </section>
      )}

      {/* Last on the page, one tap as before (plans/75, choice B). Only on a page that is open to everyone, as in the apps: a report
          about a page is looked up as such a page, so from a hidden page the link would lead to a form that cannot be sent. */}
      {viewer && viewer.id !== profile.userId && profile.openToAll && (
        <div className="mt-6 text-sm" data-report-page>
          <Link href={`/report?profile=${profile.handle}`} className="inline-flex min-h-11 items-center underline underline-offset-2 opacity-70">
            {said.report}
          </Link>
          {/* Blocking her, from her own page (plans/120, decision 29, the founder). Not once the viewer has blocked her.
              (The line is a div: the button is a form, which a paragraph may not hold.) */}
          {!viewerBlocks && (
            <span className="opacity-70" data-block-host>
              <span className="mx-2">·</span>
              <BlockButton userId={profile.userId} name={profile.displayName} back={`/@${profile.handle}`} other="host" label={say(said.block, { name: profile.displayName }, language)} />
            </span>
          )}
        </div>
      )}
    </SitePage>
  );
}
