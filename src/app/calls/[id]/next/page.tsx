import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CallLengths } from "@/components/call-lengths";
import { RequestBox } from "@/components/request-box";
import { CONFIRMED_MARK } from "@/lib/safety/identity-rules";
import { SitePage } from "@/components/site-page";
import { SlotPicker } from "@/components/slot-picker";
import { warm } from "@/components/warm-ui";
import { nextSentSaid, nextTitleSaid } from "@/lib/call-page/after-call";
import { afterCallSaid } from "@/lib/call-page/ended-said";
import { gatherNextCall } from "@/lib/call-page/next-call";
import { gatherResults } from "@/lib/call-page/results";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { RESERVE, lengthPrice } from "@/lib/profiles/host-page-words";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { NextSoon } from "./soon";

/** The name of the page on the browser's tab, in the reader's language (plans/171, piece 2n). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "after-call").nextTab };
}

export const dynamic = "force-dynamic";

/**
 * "Next call with Maya Chen" (plans/157-next-call-first.md): what a customer sees first after a call, before the
 * stars. The founder, 21 December 2026: "just the host's calendar/availability with no other distraction so he can
 * book a call right there. then after that, either he books a call or skips". So the page holds her call lengths,
 * her calendar, the box that asks for the chosen time, and a small "Skip", and nothing else of her page.
 *
 * The call screen sends a customer here when a call is over. Whether the screen is for this call, and what can be
 * booked, is one reading (`gatherNextCall`); whenever the answer is no, the person is sent on to the call's page,
 * where the stars are. Booking and "Skip" lead there too.
 *
 * Its own sentences, her lengths and her calendar are said in the reader's language (plans/171, piece 2n), with the
 * words her own page says them with. "Reserve" and "A time for members only" stay as her page has them.
 */
export default async function NextCallPage(props: PageProps<"/calls/[id]/next">) {
  const { id } = await props.params;
  const user = await requireUser(`/calls/${id}/next`);
  const query = await props.searchParams;
  const now = new Date();
  // (Never the founder's own view of someone else's call: this screen is for the call's customer.)
  const results = await gatherResults(user.id, id, now, { founder: false });
  if (!results) notFound();
  const callId = results.call.id;
  const onward = `/calls/${callId}/results`;
  const next = await gatherNextCall(user, results, query, now);
  if (next.stand === "no") redirect(onward);
  // The call's record is a second or two away: nothing is shown, and the page reads itself again (as the stars do).
  if (next.stand === "wait") {
    return (
      <SitePage className="mx-auto w-full max-w-2xl px-4 pt-6 pb-10 sm:px-6 sm:py-12">
        <NextSoon onward={onward} />
      </SitePage>
    );
  }

  const { profile, member, ordinary } = next;
  const language = await viewerLanguage();
  const said = afterCallSaid(language);
  // Her calendar's own words, and what stands in its place when she has no time: as on her page (the area "host-page").
  const calendar = { language, times: words(language, "open-times"), zones: words(language, "zones") };
  const noTimes = words(language, "host-page").noTimes;
  const here = `/calls/${callId}/next`;
  // The time the person chose on the calendar stands in the address, as an exact moment; anything else there is no time at all.
  const startDate = typeof query.start === "string" ? new Date(query.start) : null;
  const askedStart = startDate && !Number.isNaN(startDate.getTime()) ? startDate.toISOString() : null;
  // A time is only chosen together with its length (as on her page): never that start at another length and another price.
  const boxStart = ordinary && askedStart && typeof query.length === "string" && Number(query.length) === ordinary.chosen ? askedStart : null;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 pt-6 pb-10 sm:px-6 sm:py-12">
      <section className={warm.card} data-next-call={member ? "member" : "ordinary"}>
        <h1 className="text-lg font-semibold">{nextTitleSaid(said, profile.displayName)}</h1>
        {member ? (
          // A member of hers books with the membership's time, on the page that already does that.
          <>
            <CallLengths href={(minutes) => `${here}?mlength=${minutes}`} section="member" lengths={member.lengths} chosen={member.chosen} price={null} language={language} />
            {member.times.length === 0 ? (
              <p className="mt-4 text-sm opacity-70">{noTimes}</p>
            ) : (
              <div className={warm.slots}>
                <SlotPicker
                  zoneChoice
                  said={calendar}
                  starts={member.times.map((time) => time.startsAt.toISOString())}
                  hrefBase={`/@${profile.handle}/book?as=member&length=${member.chosen}`}
                  goOn={RESERVE}
                  marked={member.times.filter((time) => time.membersOnly).map((time) => time.startsAt.toISOString())}
                  markedLabel={words(language, "member-time").membersOnlyTime}
                />
              </div>
            )}
          </>
        ) : ordinary ? (
          <>
            <CallLengths href={(minutes) => `${here}?length=${minutes}`} section="ask" lengths={ordinary.offer.lengths} chosen={ordinary.chosen} price={(minutes) => lengthPrice(minutes, ordinary.offer.pricePer15Cents, ordinary.offer.currency)} language={language} />
            {ordinary.starts.length === 0 ? (
              <p className="mt-4 text-sm opacity-70">{noTimes}</p>
            ) : (
              <div className={warm.slots}>
                {/* Asking happens right here, under the chosen time, as on her page (plans/122). Once the request has reached her, on to the stars. */}
                <SlotPicker
                  zoneChoice
                  said={calendar}
                  starts={ordinary.starts.map((start) => start.toISOString())}
                  hrefBase={`${here}?length=${ordinary.chosen}`}
                  goOn={RESERVE}
                  box={{
                    start: boxStart,
                    node: boxStart ? (
                      <RequestBox
                        profile={profile}
                        asked={{ start: boxStart, length: ordinary.chosen }}
                        here={`${here}?length=${ordinary.chosen}&start=${encodeURIComponent(boxStart)}`}
                        now={new Date()}
                        confirmed={query[CONFIRMED_MARK] === "1"}
                        sentTo={withNotice(onward, nextSentSaid(said, profile.displayName))}
                      />
                    ) : null,
                  }}
                />
              </div>
            )}
          </>
        ) : null}
      </section>
      {/* Small and grey (the founder): on to the stars without booking. */}
      <p className="mt-4 text-center text-sm">
        <Link href={onward} className="inline-flex min-h-11 items-center px-3 opacity-60" data-next-skip>
          {said.after.nextSkip}
        </Link>
      </p>
    </SitePage>
  );
}
