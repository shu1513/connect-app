import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { HostNote } from "@/components/host-note";
import { ProposalChoice } from "@/components/proposal-choice";
import { CONFIRMED_MARK } from "@/lib/safety/identity-rules";
import { hostNotesFor } from "@/lib/booking/host-notes";
import { SitePage } from "@/components/site-page";
import { InboxFrame, NothingChosen, ThreadHead } from "@/components/inbox-frame";
import { APP_LINE, APP_LINE_PATH, inboxFor } from "@/lib/conversations/inbox";
import { APP_NAME } from "@/lib/home/app-name";
import { latestSaid, storedSaid } from "@/lib/home/messages-words";
import { viewerLanguage } from "@/lib/language";
import { messagesOf, MESSAGES_SHOWN, unreadCount } from "@/lib/messages/messages";
import { messagesPathOf, proposalOfMessage, proposalPage } from "@/lib/booking/proposals";
import { isUuid } from "@/lib/booking/rules";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { IntoView } from "./into-view";
import { MessagesShown } from "./shown";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  // The tab is named as the place in the top bar.
  return { title: words(await viewerLanguage(), "frame").messages };
}

// A person's own messages, read fresh every time.
export const dynamic = "force-dynamic";

/**
 * The Messages page (plans/202-messages-bubble-and-split-screen.md): one list, the person's conversations with
 * hosts and customers (plans/49-messaging.md) and one line for the app itself, which holds what the app has
 * written to them (plans/47, decision 2: each of those was also emailed, with the same words). On a wide screen
 * the list is on the left and the app's notices open on the right; on a phone one of the two fills the screen. A
 * conversation with a person has its own page (/conversations/<id>), drawn in the same frame. Only the person
 * themselves ever sees this page's content.
 *
 * The app's notices are open when the address says so ("?with=app", or a proposal), and also when the app's line
 * is the only one: someone with no conversation finds their notices at once, as before.
 *
 * A message that says a host proposes other times holds those times itself (plans/131, the founder, 15 December
 * 2026): her calendar, the box that books the chosen time, and "None of these work", with no page to open first.
 * The address then names that proposal and the chosen time ("?proposal=<id>&start=<moment>").
 *
 * The page's own sentences are said in the reader's language (plans/171, part 4, piece 4e: the area "messages";
 * "Messages" is the top bar's word and "Open" the home page's). A message from the app was written once, when it
 * was sent, and is shown as it was written.
 */
export default async function MessagesPage(props: PageProps<"/messages">) {
  const query = await props.searchParams;
  // The proposal the address names, and the time chosen out of it. Someone who has to log in first comes back to both.
  const asked = typeof query.proposal === "string" && isUuid(query.proposal) ? query.proposal : null;
  const startDate = typeof query.start === "string" ? new Date(query.start) : null;
  const askedStart = startDate && !Number.isNaN(startDate.getTime()) ? startDate.toISOString() : null;
  // (So does someone who came by the link under an email, which names the app's own line.)
  const user = await requireUser(asked ? `${messagesPathOf(asked)}${askedStart ? `&start=${encodeURIComponent(askedStart)}` : ""}` : query.with === APP_LINE ? APP_LINE_PATH : "/messages");
  const now = new Date();
  const messages = await messagesOf(user.id);
  // The proposals among the messages, for the person who chooses. (The one who sent it has no such message.)
  const found = await Promise.all(
    messages.map(async (message) => {
      const id = proposalOfMessage(message.key);
      // A proposal that cannot be read takes only its own times away: the message stays, with its words and its link.
      const page = id
        ? await proposalPage(user.id, id, now).catch((error: unknown) => {
            console.error("[messages] a proposal could not be read", error);
            return null;
          })
        : null;
      return page?.kind === "found" && page.role === "chooser" ? ([message.id, page] as const) : null;
    }),
  );
  const proposals = new Map(found.filter((one) => one !== null));
  const language = await viewerLanguage();
  // A host's own words with a "no", with proposed times or with an invitation (plans/155): under the message, as hers.
  const hostNotes = await hostNotesFor(user.id, messages, language);
  const notice = asked ? readNotice(`/messages#proposal-${asked}`, query) : null;
  // Nothing is written while the page is drawn. The notices count as read once the person's own browser says it has
  // shown them (shown.tsx), and only while their side is open: the list alone reads nothing (plans/202, rule D2).
  // Asked for whenever anything of theirs is unread, also when none of it is on this page (older than the page shows).
  const said = words(language, "messages");
  // "Report" under a host's own words: the word stands once, under a host's video (the area "videos").
  const report = words(language, "videos").report;
  const inbox = await inboxFor(user.id, { nobody: said.nobody, appName: APP_NAME, stored: (text) => storedSaid(said, text) });
  const onlyApp = inbox.lines.length === 1 && inbox.lines[0].app;
  const appOpen = messages.length > 0 && (asked !== null || query.with === APP_LINE || onlyApp);
  const anyNew = appOpen && (await unreadCount(user.id)) > 0;

  return (
    <SitePage className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <InboxFrame title={words(language, "frame").messages} lines={inbox.lines} chosen={appOpen ? APP_LINE : null} pane={appOpen ? "thread" : "list"} you={words(language, "room").chatYou} isNew={said.isNew} none={said.noMessages}>
        {appOpen ? (
          <>
            {/* No arrow back when this is the only line: it would lead to this same screen. */}
            <ThreadHead back={onlyApp ? null : said.allMessages} name={APP_NAME} app />
            <div className="min-h-0 flex-1 md:overflow-y-auto md:px-5" data-thread-scroll>
              <IntoView />
              {anyNew && <MessagesShown shownIds={messages.map((message) => message.id)} />}
              <ul className="space-y-4 py-4" data-messages>
                {messages.map((message) => {
                  const proposal = proposals.get(message.id);
                  const mine = proposal !== undefined && proposal.proposal.id === asked;
                  return (
                    <li key={message.id} id={proposal ? `proposal-${proposal.proposal.id}` : undefined} className="scroll-mt-20 rounded-2xl border border-[#e7e5e4] bg-white p-4 text-sm" data-message={message.readAt ? "read" : "new"}>
                      {/* The subject and the words of a message from the app: as they were written when it was sent, in the language
                          of that moment (plans/171, part 5: written once, kept as written).
                          Only what the app put in place of a removed message is looked up, and said in the reader's language. */}
                      <p className="font-semibold">{storedSaid(said, message.subject)}</p>
                      <p className="mt-0.5 opacity-70">
                        <LocalTime iso={message.createdAt.toISOString()} />
                      </p>
                      {proposal ? (
                        <div className="mt-3" data-message-proposal={proposal.state}>
                          {/* Her own words come before the calendar, right under Creator Blvd's sentence. */}
                          {hostNotes.has(message.id) && (
                            <div className="mb-3">
                              <HostNote note={hostNotes.get(message.id)!} report={report} />
                            </div>
                          )}
                          {mine && notice && (
                            <p role="status" className="mb-3 rounded border border-neutral-400 p-3">
                              {notice}
                            </p>
                          )}
                          <ProposalChoice page={proposal} base={messagesPathOf(proposal.proposal.id)} start={mine ? askedStart : null} on="messages" now={now} confirmed={mine && query[CONFIRMED_MARK] === "1"} />
                        </div>
                      ) : (
                        <p className="mt-3 whitespace-pre-line">{storedSaid(said, message.body)}</p>
                      )}
                      {!proposal && hostNotes.has(message.id) && <HostNote note={hostNotes.get(message.id)!} report={report} />}
                      {!proposal && message.path && (
                        <p className="mt-3">
                          <Link href={message.path} className="inline-flex min-h-11 items-center underline underline-offset-2">
                            {words(language, "home").open}
                          </Link>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              {messages.length === MESSAGES_SHOWN && <p className="pb-4 text-sm opacity-70">{latestSaid(said, MESSAGES_SHOWN, language)}</p>}
            </div>
          </>
        ) : (
          <NothingChosen />
        )}
      </InboxFrame>
    </SitePage>
  );
}
