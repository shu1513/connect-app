import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Linked } from "@/app/contributions/drawn";
import { SitePage } from "@/components/site-page";
import { db, schema } from "@/db";
import { amountRow, strongAmount } from "@/lib/contributions/contribution-page";
import { contributionSaid, refusedSaid } from "@/lib/contributions/contribution-said";
import { ContributionError } from "@/lib/contributions/rules";
import { callDay, reachesHost, readTip, refusal, sureWords, TIP_FEE_TERMS, tipSentences, tipWordingVersion, whyNoTip } from "@/lib/contributions/tip-rules";
import { tipSaid } from "@/lib/contributions/tip-said";
import { TIP_TERMS_WORDS } from "@/lib/contributions/tip-terms-words";
import { termsFollowCard, tipFacts, tipTermsOfHost } from "@/lib/contributions/tips";
import { TIP_PAGE_WORDS } from "@/lib/contributions/tip-page-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { readNotice } from "@/lib/notice";
import { asPriceCurrency } from "@/lib/payments/pricing";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { startTipAction } from "../actions";
import { ContinueToCard } from "./sure";

/** The page's name is the small link that leads to the box after a call: "Send a thank-you" (the area "tip"). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "tip").link };
}

export const dynamic = "force-dynamic";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The summary before paying a tip (plans/44, decision 8): what the person pays, what the host
 * receives of it once the payment fee has come out (plans/117), and every sentence they must have read. Opening or reloading this page
 * writes nothing: it only makes the id of a request. The tip is written when the form is sent.
 *
 * The address names the call and the tip as the person picked or typed it on the call's results.
 *
 * A tip is in the money of its call (plans/182, part 8). Where its fee follows the card that pays it (decision 12
 * of that plan), what the host receives is not known here: the sentences say that the card step shows it.
 *
 * Every sentence is said in the reader's language (plans/171, part 4, piece 4k), from areas only the website
 * reads: this page's own ("tip-page"), the box's sentence ("tip"), what the person agrees to ("tip-terms", and
 * the lines a tip's page shares with a contribution's, "contribution-terms"), and what a tip is refused with.
 * The stand-in for a host who cannot be named and the button to the card step are a membership's words, read
 * from its area (src/lib/contributions/contribution-said.ts).
 */
export default async function NewTipPage(props: PageProps<"/tips/new">) {
  const query = await props.searchParams;
  const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.slice(0, 20) : "");
  const callId = typeof query.call === "string" && ID.test(query.call) ? query.call.toLowerCase() : "";
  // An amount typed into the box counts before one that was picked.
  const typed = text(query.other).trim() || text(query.amount).trim();
  const user = await requireUser(`/tips/new?call=${callId}&amount=${encodeURIComponent(typed)}`);
  const notice = readNotice("/tips/new", query);

  const [call] = callId ? await db.select().from(schema.calls).where(eq(schema.calls.id, callId)) : [];
  // Someone else's call and one that does not exist look the same.
  if (!call || call.customerId !== user.id) notFound();
  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, call.hostId));
  const language = await viewerLanguage();
  const said = contributionSaid(language);
  const own = said.tipPage;
  const terms = { terms: words(language, "tip-terms"), language };
  // A host whose page cannot be read is called by a membership's stand-in for her (it stands once, in that area),
  // in the language of the sentence it goes into: English while that sentence still waits for its translation.
  const hostName: NameIn = profile?.displayName ?? ((inside) => contributionSaid(inside).shared.yourHost);
  const back = `/calls/${call.id}/results`;

  // Asked here so that a page that cannot lead anywhere says so at once; asked again, under its locks, when the form is sent.
  const why = whyNoTip(await tipFacts(db, user.id, call, new Date()));
  // What the card payment costs depends on the host's country (plans/78, part 4), and on the money of the call.
  const currency = asPriceCurrency(call.currency);
  // (Not looked up for a tip that cannot be given: a host who moved away from the call's money has no fee for it.)
  const tipTerms = why ? null : await tipTermsOfHost(db, call.hostId, currency);
  // (Asked for, and none: she has moved away from the call's money in this very moment. The page says what it says for a host who cannot be given a tip.)
  if (!why && !tipTerms) notFound();
  const feeTerms = tipTerms?.terms ?? TIP_FEE_TERMS;
  const byCard = tipTerms ? termsFollowCard(tipTerms) : false;
  let tipCents: number | null = null;
  let amountProblem: string | null = null;
  try {
    tipCents = readTip(typed, currency);
  } catch (error) {
    if (!(error instanceof ContributionError)) throw error;
    amountProblem = typed ? refusalSaid(error, language) : said.own.pickAmount;
  }

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href={back} className="inline-flex min-h-11 items-center underline underline-offset-2">
          {say(own.backToCall, { host: nameIn(hostName, own.backToCall, TIP_PAGE_WORDS.backToCall, language) }, language)}
        </Link>
      </p>
      {/* The heading invites with "thank-you" (the founder, 23 December 2026); the sentences below, which the person agrees to, say "tip". */}
      <h1 className="mt-2 text-2xl font-semibold">{say(own.title, { host: nameIn(hostName, own.title, TIP_PAGE_WORDS.title, language) }, language)}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {why ? (
        <p className="mt-6 text-sm" data-cannot>
          {refusedSaid(refusal(why), language)}
        </p>
      ) : tipCents === null ? (
        <p className="mt-6 text-sm" data-amount-problem>
          <Linked
            parts={amountRow(amountProblem ?? said.own.pickAmount, "call", said)}
            links={{
              page: (text) => (
                <Link href={back} className="underline underline-offset-2">
                  {text}
                </Link>
              ),
            }}
          />
        </p>
      ) : (
        <section className="mt-6 text-sm" data-summary>
          <p className="text-base">
            <strong>{strongAmount({ kind: "once", amountCents: tipCents, currency }, said)}</strong>
          </p>
          <ul className="mt-3 list-disc space-y-2 ps-5">
            {/* The day of the call stands inside the first sentence, so it is written in that sentence's language. */}
            {tipSentences({ tipCents, hostName, callOn: callDay(user, call.startsAt, sentenceLanguage(terms.terms.pay, TIP_TERMS_WORDS.pay, language)), terms: feeTerms, byCard, currency }, terms).map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
          <form action={startTipAction} className="mt-5">
            <input type="hidden" name="call" value={call.id} />
            <input type="hidden" name="amount" value={typed} />
            {/* Made when this page was drawn: the same press, sent twice, is one tip. */}
            <input type="hidden" name="request" value={randomUUID()} />
            <input type="hidden" name="wording" value={tipWordingVersion(byCard)} />
            {/* What this page said the host receives: the tip does not start if that is no longer so. (Where the fee follows the card, the page said no amount for her.) */}
            {!byCard && <input type="hidden" name="reaches" value={reachesHost(tipCents, feeTerms)} />}
            {/* A tip of $100.00 or more asks once more, in a box, before it goes on (plans/118, decision 8). */}
            <ContinueToCard sure={sureWords(tipCents, hostName, tipSaid(language), currency)} said={{ goOn: said.shared.toCardStep, confirm: own.confirm, cancel: said.shared.cancel }} />
            <p className="mt-2 opacity-70">{said.terms.cardNext}</p>
          </form>
        </section>
      )}
    </SitePage>
  );
}
