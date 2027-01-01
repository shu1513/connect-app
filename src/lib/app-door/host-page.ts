/**
 * A host's page and the search for the phone app
 * (plans/45-phone-apps/05-search-and-a-hosts-page.md): what the website's pages show, minus
 * projects, from the very same gathering (src/lib/profiles/host-page.ts, src/lib/profiles/search.ts).
 *
 * The answers are built field by field, never by handing over whole records: the host's account
 * id, which the website's page keeps on the server, never travels; nor does anything of a
 * project, a diary or a contribution, which is not read at all.
 */
import { hourOf } from "@/lib/home/hourly-price";
import { partOfferLine } from "@/lib/membership/part-words";
import { mayMessageHost } from "@/lib/conversations/send";
import { hasBlocked } from "@/lib/follows/follows";
import { blockFactsBetween } from "@/lib/safety/block-facts";
import { blockWhatSaid, byName } from "@/lib/safety/block-words";
import { blockSaidIn } from "@/lib/safety/said";
import "server-only";
import { askTitleSaid, notTakingSaid } from "@/lib/home/host-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { lengthSaid } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { words } from "@/words/areas";
import { insightsSaid } from "@/lib/posts/post-said";
import { NOW, perMinuteCents } from "@/lib/booking/now-rules";
import { nowSaid } from "@/lib/booking/now-said";
import { payAfterOffer, payAfterPrice } from "@/lib/booking/now-words";
import { invitationToShow } from "@/lib/membership/after-call";
import { memberSaidIn } from "@/lib/membership/member-said";
import { timeWords } from "@/lib/membership/rules";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { memberTimeIn } from "@/lib/membership/time-words";
import { formatMoney } from "@/lib/payments/access";

import { gatherHostPage, hostPageAddress, hostProfileFor } from "@/lib/profiles/host-page";
import { accountFirstHeading, callWords, hostHeading, lengthChoiceIn, lengthPrice, lengthPriceIn, membershipLinkWords, membershipStateWords, memberUnusedBack, priceWords, typedHeading, type Rough } from "@/lib/profiles/host-page-words";
import { languageNames } from "@/lib/profiles/languages";
import { hostsToExplore, searchHosts } from "@/lib/profiles/search";
import { SEARCH, searchTerms } from "@/lib/profiles/search-rules";
import { resultLinesOf } from "@/lib/posts/result-counting";
import { introInPlaceFor } from "./hosting";
import { postsFor, videosFor } from "./posts";
import { readAfter } from "@/lib/posts/rules";
import { textPostsOnPage } from "@/lib/posts/text";
import { mayInApp } from "./rules";
import { switches as siteSwitches } from "@/lib/safety/switches";
import { waitOf } from "@/lib/waits/waits";
import type { AppHostPage, AppPosts, AppSearch, AppSwitches } from "./types";
import { cardPriceLine } from "@/lib/profiles/card-line";
import { moreSaid, tooShortSaid } from "@/lib/home/search-words";

/**
 * For how long the app may go on saying "available now" without asking again. A host is available
 * only while her own screen keeps saying so every few seconds; a page read a while ago knows nothing
 * of now. The app asks again well within this, and takes the words away when it could not.
 */
const NOW_FRESH_SECONDS = 90;

/**
 * The search, as the website's page does it: open to anyone; a pair with a block in either direction never find each other.
 *
 * With nothing typed, the answer carries "Hosts to explore" as a part of its own (plans/75-easier-to-use.md, part 7):
 * up to six hosts, never the person's own page. "Available now" on a card, and its place at the front, follow the
 * apps' own switch. What a typed search answers stays exactly as it was.
 *
 * `signedInId`: who is signed in, also someone with "18 and terms" still to do or with new terms to accept. The
 * typed search treats such a person as a guest, as it always did. The list does not: nobody asked for these
 * hosts by name, so a block and one's own page are left out for everyone the gate knows.
 *
 * `language`: the asker's (plans/171, part 2, piece 2b): every sentence of the answer is said in it.
 */
export async function searchFor(viewer: { id: string } | null, q: unknown, switches: Pick<AppSwitches, "availableNow">, signedInId: string | null, language: Language): Promise<AppSearch> {
  const said = words(language, "search");
  const card = words(language, "host-card");
  const typed = typeof q === "string" ? q.slice(0, 200) : "";
  const searched = searchTerms(typed) !== null;
  const results = searched ? await searchHosts(typed, viewer?.id ?? null, new Date()) : [];
  const explore = typed === "" ? await hostsToExplore(signedInId, new Date(), { availableNow: switches.availableNow }) : [];
  return {
    typed,
    searched,
    hint: typed !== "" && !searched ? tooShortSaid(said, SEARCH.min, language) : searched && results.length === 0 ? said.nobody : null,
    hosts: results.map((host) => ({
      handle: host.handle,
      name: host.displayName,
      heading: hostHeading(host.displayName, host.socials[0]),
      // For the short rows while someone types: what the typed words found leads (heading.ts, typedHeading).
      matched: typedHeading(host.displayName, host.socials, typed),
      about: host.about,
      price: cardPriceLine(host, language),
      languages: languageNames(host.languages),
      socials: host.socials.map((social) => ({ label: social.label, name: social.name })),
      rating: host.rating ? { average: host.rating.average, count: host.rating.count } : null,
      photoId: host.photoId,
    })),
    more: results.length === SEARCH.results ? moreSaid(said, SEARCH.results, language) : null,
    // Only an answer to "nothing typed" has this part at all: a typed search answers exactly what it always did.
    ...(typed === ""
      ? {
          explore:
            explore.length > 0
              ? {
                  title: said.exploreTitle,
                  available: card.availableNow,
                  hosts: explore.map((host) => ({
                    handle: host.handle,
                    name: host.displayName,
                    heading: hostHeading(host.displayName, host.socials[0]),
                    price: cardPriceLine(host, language),
                    rating: host.rating ? { average: host.rating.average, count: host.rating.count } : null,
                    photoId: host.photoId,
                    availableNow: host.availableNow,
                  })),
                }
              : null,
        }
      : {}),
  };
}

/**
 * A host's page for this viewer, or null when there is none for them (the same answer for a page
 * that does not exist and one this person may not open). `asked` carries the lengths chosen.
 * `visits`: whether the founder's switch for counting visits to host pages is on, and who is signed in
 * (plans/72-page-visits.md). That is the login itself, not `viewer`: a host with "18 and terms" still to do looks at
 * pages as a guest, and is still the host of her own.
 *
 * `language`: the one the app asked in (plans/171, piece 2e). The page's own sentences are said in it: the links
 * to report and to block, the heading over her calendar and the notes in its place, her call lengths, and the box
 * of a time she keeps for the viewer, and "Call now" with its price (piece 2j). What other pieces of that plan own
 * is English still: a membership, her posts and her introduction video, the box that asks before a block. So are `price` and
 * `callWords`, which only a copy of the app from before 14 December 2026 shows.
 */
export async function hostPageFor(
  viewer: { id: string } | null,
  handle: string,
  asked: { length?: unknown; mlength?: unknown; /** Where her list of posts ended, for "Show more" (plans/144, part 4). */ after?: unknown },
  switches: AppSwitches,
  visits: { counted: boolean; signedInId: string | null },
  /** This copy of the app knows text posts: it is handed `posts`, her videos and text posts in one list. */
  texts = false,
  language: Language = ENGLISH,
  /** The rough figure for this reader (plans/182, part 13): it stands behind each length's price, in the finished words. */
  rough?: Rough,
): Promise<AppHostPage | null> {
  const said = words(language, "host-page");
  const lengths = words(language, "lengths");
  // What a membership with her says on her page (plans/171, part 4, pieces 4b and 4c).
  const memberWords = memberTimeSaid(language);
  const ofMembership = memberSaidIn(language);
  const callNow = nowSaid(language);
  // Her videos as posts, in the asker's language (plans/171, piece 3e).
  const videosIn = { words: words(language, "videos"), language };
  /** One length as the app writes it: with its price in one line, the length alone, and the price alone. */
  // (`price` is the bare amount: an app compares it with the price of the request it sends, and a copy from before
  // plans/182, part 13 shows it. The amount with the rough figure behind it is `shown`, sent only where there is one.)
  const lengthLine = (minutes: number, pricePer15Cents: number, currency: string) => {
    const price = lengthPrice(minutes, pricePer15Cents, currency);
    const shown = lengthPriceIn(lengths, minutes, pricePer15Cents, language, currency, rough);
    return { minutes, words: lengthChoiceIn({ page: said, lengths }, minutes, pricePer15Cents, language, currency, rough), length: lengthSaid(lengths, minutes, language), price, ...(shown !== price ? { shown } : {}) };
  };
  // With memberships switched off for the apps, nobody is a member here: a page that only a member or an invited
  // person may open is then not opened for them either.
  const profile = await hostProfileFor(switches.memberships === "off" ? null : viewer, handle);
  if (!profile) return null;
  // Never the project: projects are not in the apps, and nothing of one is read for them.
  // The times she keeps for this viewer are read too (part 15b): a kept time is an ordinary call at her usual price.
  const page = await gatherHostPage(viewer, profile, asked, { project: false, membership: switches.memberships !== "off", kept: true });
  const { offer, memberView } = page;
  // Her text posts (plans/144, part 4), read as the website's page reads them, by the rules her videos have: nothing
  // while the founder's switch is off, nothing for someone she blocked or who blocked her.
  const after = texts ? readAfter(asked.after) : null;
  const herTexts = texts ? await textPostsOnPage(profile.userId, viewer?.id ?? null, after) : null;
  // "Available now" also follows the apps' own switch; memberships follow theirs.
  const now = switches.availableNow ? page.now : null;
  const memberships = switches.memberships !== "off";
  // The question before a block, and its two buttons (the areas "block" and "block-terms"; plans/171, part 4, piece 4g).
  const blocking = blockSaidIn(language);
  const member = memberships ? memberView : null;
  // Where the apps may not take a monthly payment ("use only"), a month whose money is only held cannot be booked
  // from: the first booking of such a month takes the payment. Its times are then not offered here. Asked of the
  // one rule (rules.ts, mayInApp), which the booking's own address asks too.
  const memberCanBook = Boolean(member) && mayInApp(switches.memberships, member!.month.status === "held" ? "book_held" : "book_paid");
  const closed = notTakingSaid(said, profile.displayName, offer, page.chosen, language);
  // "Tell me when a time opens" (plans/149, part 3), by the rule of the website's page: for the length of the ordinary
  // calendar, or of the member's own when only that one can be booked; never on her own page, nor for someone who blocked her.
  const viewerBlocks = viewer && viewer.id !== profile.userId ? await hasBlocked(viewer.id, profile.userId) : false;
  const waitLength = offer && page.chosen && offer.takesRequests ? page.chosen : memberCanBook ? page.memberChosen : null;
  const waitShown = Boolean(waitLength) && viewer?.id !== profile.userId && visits.signedInId !== profile.userId && !viewerBlocks && !(await siteSwitches()).timeWaitsOff;
  const waitMine = waitShown && viewer ? await waitOf(viewer.id, profile.userId) : null;
  // A first joining at its card step is nobody's membership yet: shown only where the apps may take that payment.
  const ownState = memberships && page.own && (page.own.status === "joining" || page.own.status === "unpaid" || page.own.status === "paused") ? page.own.status : null;
  const state = ownState === "joining" && !page.own?.since && !mayInApp(switches.memberships, "pay") ? null : ownState;
  // An invitation leads to joining, which takes a monthly payment: only where the apps may take one.
  const invitedUntil = mayInApp(switches.memberships, "invitation") && page.invitedUntil ? page.invitedUntil.toISOString() : null;
  // The open invitation whole, as the website's page reads it (plans/195-invite-with-a-message.md): what she wrote with it, the amount and the time.
  const invitation = invitedUntil && viewer ? await invitationToShow(viewer.id, new Date(), { hostId: profile.userId }) : null;
  // The way to the membership's own screen says what waits there only where the apps may do it (the card step, paying, resuming).
  const leadsOn = state === "paused" ? mayInApp(switches.memberships, "resume") : state ? mayInApp(switches.memberships, "pay") : true;
  return {
    handle: profile.handle,
    name: profile.displayName,
    // Only read by an app installed before 15 December 2026, which makes the big line a link to `url`: so it stays her
    // confirmed account (the one proven first), with her typed name below. Today's app shows `name` and `socials`.
    heading: { ...accountFirstHeading(profile.displayName, profile.socials[0]), url: profile.socials[0]?.url ?? null },
    about: profile.about,
    photoId: profile.photoId,
    languages: page.languages,
    rating: page.rating ? { average: page.rating.average, count: page.rating.count } : null,
    socials: profile.socials.map((social) => ({ label: social.label, name: social.name, url: social.url })),
    own: viewer?.id === profile.userId,
    // "We talked 7 times" (plans/164, part 5): read by the page's own gathering, for a viewer who has talked with her.
    together: page.together ? { times: page.together.times, firstAt: page.together.firstAt.toISOString(), lastAt: page.together.lastAt.toISOString(), ownPhotoId: page.together.ownPhotoId } : null,
    // Her new videos as posts (plans/103, part 3): read by the page's own gathering, only for a page that is open to everyone.
    videos: videosFor(profile.displayName, page.videos, { own: viewer?.id === profile.userId, signedIn: Boolean(viewer) }, videosIn),
    ...(herTexts ? { posts: await withResults(postsFor({ name: profile.displayName, photoId: profile.photoId }, page.videos, herTexts, after, { own: viewer?.id === profile.userId, signedIn: Boolean(viewer) }, videosIn), profile.userId, language) } : {}),
    // Her introduction video (plans/136-host-intro-video.md, part 3): read by the page's own gathering, under the rule her posts have.
    intro: page.introVideo
      ? {
          videoKey: page.introVideo,
          picture: `/h/${profile.handle}/intro-picture?v=${page.introVideo}`,
          play: say(words(language, "intro").play, { name: profile.displayName }, language),
          cannotPlay: viewer?.id === profile.userId ? words(language, "intro").ownCannotPlayApp : null,
        }
      : null,
    // "Add my intro video", for her alone while she has none (the founder, 28 December 2026): the words of the link
    // in the video's place. Null for everyone else. And what a press on it opens right there (29 December 2026): the
    // box for a link, or the sentence about connecting YouTube first, as on her accounts screen.
    addIntro: page.addIntro ? words(language, "intro").addMine : null,
    addIntroPart: page.addIntro && viewer?.id === profile.userId ? await introInPlaceFor(profile.userId, language) : null,
    // As on the website's page: anyone signed in can report a page that is not their own. Only a page anyone may
    // open: a report about a page is looked up as such a page, so for a hidden page the link would lead to a
    // form that cannot be sent.
    report: viewer && viewer.id !== profile.userId && profile.openToAll ? said.report : null,
    // Blocking her from her page, beside the report link (plans/120, decision 29); not once the viewer has blocked her.
    block:
      viewer && viewer.id !== profile.userId && profile.openToAll && !viewerBlocks
        ? { label: say(said.block, { name: profile.displayName }, language), sure: blockWhatSaid(blocking, byName(profile.displayName), "host", await blockFactsBetween(viewer.id, profile.userId, new Date(), "host", memberships)), yes: blocking.own.yes, no: blocking.shared.notNow }
        : null,
    // A shared link leads to her page on the web: the same address the website's "Share my link" gives (plans/70, choice N2).
    shareUrl: profile.openToAll ? hostPageAddress(profile.handle) : null,
    wait: waitShown && waitLength ? { length: waitLength, mine: waitMine ? { id: waitMine.id, marks: waitMine.hours, timeZone: waitMine.timeZone } : null } : null,
    // The app sends its signal "this page was opened" only for a page anyone can open, and never from her own page.
    // Whether the visit counts is still the server's to say when the signal comes (src/lib/visits/count.ts).
    tellVisit: visits.counted && profile.openToAll && visits.signedInId !== profile.userId,
    follow: page.follow,
    // ("Message", in the asker's language: plans/171, part 4, piece 4e. The word of the box "Follow up", the area "home-host".)
    message: viewer && switches.messages && (await mayMessageHost(viewer.id, profile.userId)) ? words(language, "home-host").message : null,
    price: priceWords(profile.pricePer15Cents, profile.priceCurrency),
    // Her page no longer says whether she is a business or a private person (the founder, 13 December 2026): it is said where a call is asked
    // for, under "Full details". The part stays, empty, because an app built before reads the page only when it is there.
    seller: null,
    callWords: callWords(profile.freeCancelMinutes),
    verifiedOnly: Boolean(offer?.verifiedOnly),
    confirmId: page.offerIdCheck,
    now: now
      ? {
          lengths: now.lengths.map((minutes) => lengthLine(minutes, now.offer.pricePer15Cents, now.offer.currency)),
          answerMinutes: NOW.answerMinutes,
          paid: now.offer.pricePer15Cents > 0,
          freshSeconds: NOW_FRESH_SECONDS,
          // A call now that is paid for after the call (plans/85-call-now-pay-after.md, decisions 1 and 2): no length, the
          // price by the minute, one button, in the website's own sentences. (`lengths` is then empty, so a copy of
          // the app from before this shows the box without a button.)
          ...(now.payAfter
            ? { payAfter: { words: payAfterOffer(profile.displayName, callNow), price: payAfterPrice(formatMoney(hourOf(now.offer.pricePer15Cents), now.offer.currency), formatMoney(perMinuteCents(now.offer.pricePer15Cents), now.offer.currency), "customer", callNow), button: callNow.now.callNow } }
            : {}),
        }
      : null,
    ask: {
      title: askTitleSaid(said, Boolean(member), Boolean(now), profile.displayName, language),
      titleNotNow: askTitleSaid(said, Boolean(member), false, profile.displayName, language),
      closed,
      closedMember: closed && memberships && page.unusedBackAt ? memberUnusedBack(page.unusedBackAt, memberWords) : null,
      // No sentence under the heading any more (the founder, 14 December 2026): that she has to accept is said where the call is asked for.
      words: null,
      lengths: !closed && offer ? offer.lengths.map((minutes) => lengthLine(minutes, offer.pricePer15Cents, offer.currency)) : [],
      chosen: closed ? null : page.chosen,
      starts: closed ? [] : page.starts.map((start) => start.toISOString()),
      noTimes: !closed && page.starts.length === 0 ? said.noTimes : null,
      // How close to its start a time can be asked for stood here (plans/101, rule 9). It is no longer said on her page (the founder,
      // 14 December 2026): a time that is too close is not offered, and one that became too close says so when it is pressed.
      askUntil: null,
    },
    kept:
      page.keptForViewer.length > 0
        ? {
            title: say(said.keptTitle, { host: profile.displayName }, language),
            words: say(said.keptWords, { host: profile.displayName }, language),
            book: said.keptBook,
            // A proposed time says until when it is kept (plans/69, decision 4); an ordinary kept time has no such moment.
            list: page.keptForViewer.map((kept) => ({ id: kept.id, startsAt: kept.startsAt.toISOString(), length: lengthSaid(lengths, kept.lengthMinutes, language), minutes: kept.lengthMinutes, until: kept.expiresAt ? sentenceParts(said.keptUntil, {}, { until: kept.expiresAt.toISOString() }, language) : null })),
          }
        : null,
    membership:
      page.own && (invitedUntil || state || member)
        ? {
            id: page.own.id,
            // What a membership is called in the app (plans/45-phone-apps/13-memberships.md, decision 5).
            // Every sentence of the box is said here, whole, in the asker's language (plans/171, part 4, piece 4c): the
            // apps carry no sentence of a membership. The invitation's heading and its button are the invitation's own
            // (the area "membership", piece 4b).
            title: ofMembership.appName(profile.displayName),
            open: invitedUntil ? ofMembership.seeInvitation : leadsOn ? membershipLinkWords(state ?? "active", memberWords) : membershipLinkWords("see", memberWords),
            invitedUntil,
            ...(invitedUntil
              ? {
                  invite: invitation
                    ? {
                        title: ofMembership.inviteTitle(profile.displayName),
                        // (An invitation's amount is in the money of her offer: plans/182, part 7.)
                        words: memberSaidIn(language, invitation.currency).popWhat(invitation.monthlyCents, invitation.minutes, invitation.until, invitation.percentOff),
                        message: invitation.message ? { words: invitation.message, from: profile.displayName } : null,
                        inviteId: invitation.inviteId,
                        accept: ofMembership.acceptInvitation,
                        decline: ofMembership.declineInvitation,
                      }
                    : { title: ofMembership.inviteTitle(profile.displayName), words: sentenceParts(memberWords.terms.inviteWhat, { host: profile.displayName }, { when: invitedUntil }, language) },
                }
              : {}),
            state: state ? { status: state, words: membershipStateWords(state, memberWords) } : null,
            member: member
              ? {
                  // (`left` and `price` stay English: an app built before piece 4c puts its own English words around them. An app since then draws `line`.)
                  left: `${timeWords(member.minutesLeft)} left`,
                  until: member.monthEndsAt.toISOString(),
                  price: `${formatMoney(member.month.pricePer15Cents, member.month.currency)} per 15 minutes`,
                  line: sentenceParts(
                    memberWords.words.pageLeft,
                    { time: memberTimeIn(memberWords, member.minutesLeft, memberWords.words.pageLeft, MEMBER_TIME_WORDS.pageLeft) },
                    { when: member.monthEndsAt.toISOString() },
                    language,
                  ),
                  held: member.month.status !== "held" ? null : say(memberCanBook ? memberWords.terms.heldFirst : memberWords.terms.heldNotInApp, { amount: formatMoney(member.month.totalCents, member.month.currency) }, language),
                  tooLittle: memberCanBook && !page.memberChosen,
                  tooLittleWords: say(memberWords.words.tooLittle, { host: profile.displayName }, language),
                  noTimes: memberWords.words.noTimes,
                  membersOnly: memberWords.words.membersOnlyTime,
                  reserveSaid: memberWords.words.reserveWith,
                  // Then her shortest call with that time and the rest by card (plans/169), by the rule of the website's page.
                  part: memberCanBook && !page.memberChosen && page.part ? { words: partOfferLine({ ...page.part, currency: member.month.currency }, memberWords), minutes: page.part.lengthMinutes, starts: page.part.starts.map((start) => start.toISOString()) } : null,
                  canBook: memberCanBook,
                  lengths: memberCanBook ? member.lengths.map((minutes) => ({ minutes, words: lengthSaid(lengths, minutes, language), length: lengthSaid(lengths, minutes, language), price: null })) : [],
                  chosen: memberCanBook ? page.memberChosen : null,
                  times: memberCanBook ? page.memberTimes.map((time) => ({ startsAt: time.startsAt.toISOString(), membersOnly: time.membersOnly })) : [],
                }
              : null,
          }
        : null,
  };
}

/**
 * Her posts with how each did (plans/161-post-results.md, part 4), for her alone on her own page: nobody else is
 * ever handed these lines, and `resultLinesOf` reads only posts that are hers.
 */
async function withResults(posts: AppPosts | null, hostId: string, language: Language): Promise<AppPosts | null> {
  if (!posts?.own) return posts;
  const lines = await resultLinesOf(
    hostId,
    posts.list.map((one) => ("text" in one ? one.text.id : one.video.id)),
    insightsSaid(language),
  );
  return lines.size > 0 ? { ...posts, results: Object.fromEntries(lines) } : posts;
}
