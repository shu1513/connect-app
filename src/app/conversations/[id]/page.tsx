import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BlockButton } from "@/components/block-button";
import { InboxFrame, ThreadHead } from "@/components/inbox-frame";
import { LocalTime } from "@/components/local-time";
import { KeepAtEnd } from "@/components/short-time";
import { inboxFor } from "@/lib/conversations/inbox";
import { APP_NAME } from "@/lib/home/app-name";
import { RefreshEvery } from "@/components/refresh-every";
import { SitePage } from "@/components/site-page";
import { mayMarkShown, otherIn, viewFor } from "@/lib/conversations/read";
import { CONVERSATION } from "@/lib/conversations/rules";
import { refusalWords } from "@/lib/conversations/words";
import { messageToSaid } from "@/lib/home/home-host-words";
import { composerSaid, namedSaid, storedSaid } from "@/lib/home/messages-words";
import { viewerLanguage } from "@/lib/language";
import { openPhotosOf, photosForHost } from "@/lib/profiles/photo";
import { messagePlaceText } from "@/lib/safety/kept-messages";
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
 * where it stands). A message is shown as it was written. "Report" is the word under a host's video (the area
 * "videos"), and "Block" with its box is the block's own (piece 4g, src/components/block-button.tsx).
 *
 * It is drawn in the frame of the Messages page (plans/202-messages-bubble-and-split-screen.md, rule C3): on a
 * wide screen the list stays on the left, with this conversation's line chosen; on a phone the conversation fills
 * the screen, with an arrow back to the list. The messages are bubbles, the reader's own on the right, and the box
 * to write in stays at the bottom.
 *
 * The other person's name stands on top, with their photo where this reader may see it. Inside a sentence someone whose name cannot be read is "this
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

  const inbox = await inboxFor(user.id, { nobody: said.nobody, appName: APP_NAME, stored: (text) => storedSaid(said, text) });
  // The other person's photo, by the rule that is there for each: a host's as anyone may see it, a person's as this host is handed it.
  const photoId = ((role === "customer" ? await openPhotosOf([other.id]) : await photosForHost(user.id, [other.id])).get(other.id)) ?? null;
  // The three dots, at the end of the line with the name.
  const moreFold = (showSwitch || !view.facts.blockedByMe) && (
    <details className="relative text-sm" data-conversation-more>
      <summary aria-label={more} title={more} className="inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-full text-xl leading-none hover:bg-[#f5f5f4] [&::-webkit-details-marker]:hidden">
        <span aria-hidden>⋯</span>
      </summary>
      <div className="absolute end-0 top-full z-10 mt-1 flex w-64 flex-col items-start gap-2 rounded-2xl border border-[#e7e5e4] bg-white p-3 shadow-lg">
        {showSwitch && (
          <form action={muteAction} data-mute={view.facts.muted ? "on" : "off"}>
            <input type="hidden" name="conversationId" value={conversation.id} />
            <input type="hidden" name="on" value={view.facts.muted ? "0" : "1"} />
            <button type="submit" className="rounded border border-neutral-500 px-3 py-1.5">
              {namedSaid(said, view.facts.muted ? "unmute" : "mute", name, language)}
            </button>
          </form>
        )}
        {!view.facts.blockedByMe && (
          <div className="opacity-70">
            <BlockButton userId={other.id} name={name} back={here} other={role === "host" ? "customer" : "host"} />
          </div>
        )}
      </div>
    </details>
  );

  return (
    <SitePage className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <InboxFrame title={words(language, "frame").messages} lines={inbox.lines} chosen={conversation.id} pane="thread" fill you={words(language, "room").chatYou} isNew={said.isNew} none={said.noMessages}>
      <ThreadHead back={said.allMessages} name={other.name} photoId={photoId}>{moreFold}</ThreadHead>
      {/* A new one for each conversation, so that opening another one begins at its newest message. */}
      <KeepAtEnd key={conversation.id} last={highest} mine={messages.length > 0 && messages[messages.length - 1].senderId === user.id} atEnd={from === undefined} />
      <div className="min-h-0 flex-1 overflow-y-auto md:px-5" data-thread-scroll>
      <RefreshEvery seconds={REFRESH_SECONDS} />
      {/* Nothing is written while the page is drawn: the person's own browser says what it has shown. */}
      {highest > shownUpTo && mayMarkShown(view) && <ConversationShown conversationId={conversation.id} number={highest} />}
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
        <ol className="flex flex-col gap-2 py-4" data-conversation-messages>
          {messages.map((message) => {
            const mine = message.senderId === user.id;
            return (
              <li key={message.id} className={`w-fit max-w-[80%] rounded-3xl px-4 py-2.5 text-sm ${mine ? "ms-auto bg-[#ffedd5]" : "me-auto border border-[#e7e5e4] bg-[#fafaf9]"}`} data-message-number={message.number} data-from={mine ? "me" : "them"}>
                {/* The words as they were written, spaces and line ends included, as plain text: a web address in them is never a link. */}
                <p dir="auto" className="whitespace-pre-wrap break-words">{message.body}</p>
                <p className="mt-1 text-xs opacity-60">
                  <LocalTime iso={message.createdAt.toISOString()} />
                  {/* A report is made from one message of the other person. It works while messages are switched off, and for a paused person. */}
                  {!mine && (
                    <>
                      {" · "}
                      <Link href={`/report?message=${encodeURIComponent(messagePlaceText(conversation.id, message.number))}`} className="underline underline-offset-2" data-report-message={message.number}>
                        {words(language, "videos").report}
                      </Link>
                    </>
                  )}
                </p>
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

      </div>
      <div className="border-t border-[#e7e5e4] pb-1 md:px-5 md:pb-4">
      {/* Always drawn, open or not: what someone typed stays when the conversation closes under them (composer.tsx).
          A new one for each conversation: what was typed to one person never follows into another conversation. */}
      <Composer
        key={conversation.id}
        compact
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

      </div>
      </InboxFrame>
    </SitePage>
  );
}
