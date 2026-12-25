import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BlockButton } from "@/components/block-button";
import { LocalTime } from "@/components/local-time";
import { RefreshEvery } from "@/components/refresh-every";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { mayMarkShown, otherIn, viewFor } from "@/lib/conversations/read";
import { CONVERSATION } from "@/lib/conversations/rules";
import { refusalWords } from "@/lib/conversations/words";
import { messageToSaid } from "@/lib/home/home-host-words";
import { composerSaid, MESSAGES_WORDS, namedSaid } from "@/lib/home/messages-words";
import { viewerLanguage } from "@/lib/language";
import { messagePlaceText } from "@/lib/safety/kept-messages";
import { REPORT_WORDS } from "@/lib/safety/report-words";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { muteAction } from "../actions";
import { Composer } from "../composer";
import { ConversationShown } from "../shown";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "messages").tab };
}

// A person's own conversation, read fresh every time.
export const dynamic = "force-dynamic";

/** How often the page asks the server again while it is in front (plans/49-messaging.md). */
const REFRESH_SECONDS = 5;

/**
 * One conversation between a host and a customer (plans/49-messaging.md). Only its two people
 * ever see it: for anyone else, and for an address that names nothing, the page is "not found".
 *
 * The page's sentences are said in the reader's language (plans/171, part 4, piece 4e: the areas "messages" and
 * "messages-refusals"; "Message Sam", "Send", "Sending…", "Me" and "More" are other areas' words, each read from
 * where it stands). A message is shown as it was written. "Report" and "Block" are still English.
 *
 * The other person's name is the page's heading. Inside a sentence someone whose name cannot be read is "this
 * person" in that sentence's own language: English while the sentence still waits for its translation (`otherIn`).
 */
export default async function ConversationPage(props: PageProps<"/conversations/[id]">) {
  const { id } = await props.params;
  const user = await requireUser(`/conversations/${id}`);
  const query = await props.searchParams;
  const from = typeof query.from === "string" && /^[0-9]{1,9}$/.test(query.from) ? Number(query.from) : undefined;
  const language = await viewerLanguage();
  const said = words(language, "messages");
  const view = await viewFor(user.id, id, new Date(), { from, nobody: said.nobody });
  if (!view) notFound();
  // A stretch that was asked for and holds nothing (a number past the last message): back to the page as it usually is.
  if (from !== undefined && view.messages.length === 0) redirect(`/conversations/${view.conversation.id}`);
  const notice = readNotice(`/conversations/${id}`, query);
  const { conversation, other, role, verdict, shownRefusal, bookHref, messages } = view;
  // The other person as they stand inside a sentence.
  const name = otherIn(other);
  const here = `/conversations/${conversation.id}`;
  const highest = messages.length > 0 ? messages[messages.length - 1].number : 0;
  const shownUpTo = role === "host" ? conversation.hostShownNumber : conversation.customerShownNumber;
  // The customer's switch is his to see once it can mean something: the two have talked, or it is on.
  const showSwitch = role === "customer" && (view.facts.talked || view.facts.muted) && !view.facts.blockedByMe && !view.facts.blockedByOther;
  // A quiet conversation, for the customer: the closed door points at a booking (the founder's decision).
  const bookToWrite = shownRefusal === "book_again" && bookHref !== null;
  // What a screen reader hears for the three dots: the word of the same dots on the page after a call.
  const more = words(language, "after-call").more;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <RefreshEvery seconds={REFRESH_SECONDS} />
      {/* Nothing is written while the page is drawn: the person's own browser says what it has shown. */}
      {highest > shownUpTo && mayMarkShown(view) && <ConversationShown conversationId={conversation.id} number={highest} />}
      <p className="text-sm">
        <Link href="/messages" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {said.allMessages}
        </Link>
      </p>
      <h1 className={warm.title}>{other.name}</h1>

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {view.hasEarlier && view.firstNumber !== null && (
        <p className="mt-4 text-sm">
          <Link href={`${here}?from=${Math.max(1, view.firstNumber - CONVERSATION.shown)}`} className="inline-flex min-h-11 items-center underline underline-offset-2" data-show-earlier>
            {said.showEarlier}
          </Link>
        </p>
      )}

      {messages.length === 0 ? (
        <p className="mt-6 text-sm opacity-70" data-no-messages>
          {conversation.lastNumber > 0 ? said.noneRemain : said.noMessagesYet}
        </p>
      ) : (
        <ol className="mt-6 space-y-3" data-conversation-messages>
          {messages.map((message) => {
            const mine = message.senderId === user.id;
            return (
              <li key={message.id} className={`rounded border border-neutral-400 p-3 text-sm ${mine ? "ml-8" : "mr-8"}`} data-message-number={message.number} data-from={mine ? "me" : "them"}>
                <p className="opacity-70">
                  <span className="font-semibold">{mine ? words(language, "room").chatYou : other.name}</span> · <LocalTime iso={message.createdAt.toISOString()} />
                  {/* A report is made from one message of the other person. It works while messages are switched off, and for a paused person. */}
                  {/* plans/171, part 4 (piece 4g): "Report" is a report's word, and still English. */}
                  {!mine && (
                    <>
                      {" · "}
                      <Link href={`/report?message=${encodeURIComponent(messagePlaceText(conversation.id, message.number))}`} className="underline underline-offset-2" data-report-message={message.number}>
                        {REPORT_WORDS.reportMessage}
                      </Link>
                    </>
                  )}
                </p>
                {/* The words as they were written, spaces and line ends included, as plain text: a web address in them is never a link. */}
                <p className="mt-1 whitespace-pre-wrap break-words">{message.body}</p>
              </li>
            );
          })}
        </ol>
      )}

      {view.hasLater && (
        <p className="mt-4 text-sm">
          <Link href={here} className="inline-flex min-h-11 items-center underline underline-offset-2" data-show-latest>
            {said.backToLatest}
          </Link>
        </p>
      )}

      {/* Always drawn, open or not: what someone typed stays when the conversation closes under them (composer.tsx). */}
      <Composer
        conversationId={conversation.id}
        said={composerSaid(said, { label: messageToSaid(words(language, "home-host"), name, language), send: words(language, "room").chatSend, sending: words(language, "sign-in").sending })}
        max={CONVERSATION.maxChars}
        open={verdict.ok}
      />

      {/* Nothing stands under the box while it is open (the founder, 21 December 2026: the line about calls and payments staying here was taken away). */}
      {verdict.ok ? null : bookToWrite ? (
        <p className="mt-6 text-sm" data-closed="book_again">
          <Link href={bookHref} className="inline-flex min-h-11 items-center rounded bg-blue-600 px-4 font-medium text-white" data-book-to-write>
            {namedSaid(said, "bookToWrite", name, language)}
          </Link>
        </p>
      ) : (
        <p className="mt-6 rounded border border-neutral-400 p-3 text-sm" data-closed={shownRefusal ?? "closed"}>
          {refusalWords(words(language, "messages-refusals"), shownRefusal ?? "closed", name, language)}
        </p>
      )}

      {/* The ordinary way to book her, wherever he can and the big button above is not already it. */}
      {bookHref && !bookToWrite && (
        <p className="mt-4 text-sm">
          <Link href={bookHref} className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-3" data-book-a-time>
            {namedSaid(said, "bookATime", name, language)}
          </Link>
        </p>
      )}

      {/* "Stop messages" and "Block" behind three dots, as on the page after a call (the founder, 21 December 2026: less to
          read). No sentence under the switch: its own words say what it stops ("between calls"), and the block's box says
          what a block ends before anything is ended. */}
      {(showSwitch || !view.facts.blockedByMe) && (
        <details className="mt-6 text-sm" data-conversation-more>
          <summary
            aria-label={more}
            title={more}
            className="inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-full border border-neutral-400 text-xl leading-none [&::-webkit-details-marker]:hidden"
          >
            <span aria-hidden>⋯</span>
          </summary>
          <div className="mt-2 flex flex-col items-start gap-2">
            {showSwitch && (
              <form action={muteAction} data-mute={view.facts.muted ? "on" : "off"}>
                <input type="hidden" name="conversationId" value={conversation.id} />
                <input type="hidden" name="on" value={view.facts.muted ? "0" : "1"} />
                <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
                  {namedSaid(said, view.facts.muted ? "unmute" : "mute", name, language)}
                </button>
              </form>
            )}
            {/* plans/171, part 4 (piece 4g): "Block" and its box are a block's words, and still English: so is the stand-in for someone without a name inside them. */}
            {!view.facts.blockedByMe && (
              <div className="opacity-70">
                <BlockButton userId={other.id} name={other.nameless ? MESSAGES_WORDS.nobody : other.name} back={here} other={role === "host" ? "customer" : "host"} />
              </div>
            )}
          </div>
        </details>
      )}
    </SitePage>
  );
}
