# Plan 202: Messages is a speech bubble in the top bar, and a split screen

31 December 2026. Asked for by the founder, after plan 201 (the magnifying glass).

## What the founder asked for

1. "Messages" in the top bar becomes an icon, as Facebook has it. It stands **before** the magnifying glass.
2. Someone who has no message yet sees **no icon at all**.
3. The red number **goes down as soon as the item is opened**. At zero there is no red number.
4. The Messages screen becomes a **split screen**, as Facebook, Instagram and Airbnb have it: the list on one side,
   the open conversation on the other.
5. A message not seen yet looks **darker** than one already seen.
6. A better place for Creator Blvd's own notices than the line "From Creator Blvd: You have no messages."
   (left to Astra and me).
7. "I just don't want us to have the same problems Facebook had."

## What was checked before planning

Read on the companies' own pages, 31 December 2026:

- Google's Android guide ("Canonical layouts"): list and detail side by side on a wide screen, one at a time with a
  back button on a narrow one, an empty placeholder on the right until something is chosen. It names messaging apps
  as the case this layout is for.
- Apple's guidelines ("Notifications"): a badge shows only how many unread items there are, is brought up to date as
  soon as the person opens them, and is gone when none are left.
- Slack's help: a bold name means unread messages; opening the conversation reads them.
- Airbnb's help: the company's own support messages are in the same Messages tab as the others.

Not confirmed: how Facebook's and Instagram's own lists look (their signed-in screens cannot be opened from here).

## The rules

### A. The top bar

1. For a signed-in person the word "Messages" leaves the top bar and the "Menu". In its place stands a speech
   bubble, before the magnifying glass. On a phone: the name, the bubble, the glass, "Menu", on one line.
2. The bubble is there only when the person's Messages page has something on it: a notice from Creator Blvd, or a
   conversation that holds a message. (Not "has received something": someone who wrote first must find the
   conversation again.) With nothing there, no bubble. The address `/messages` still works for everyone.
3. On the bubble, a red number: **how many lines of the list are unread** (rule B3). No unread line: no number.
   More than 99: "99+". "Menu" no longer carries a number.
4. A screen reader hears the words it heard before: "Messages", or "Messages (2)".

### B. The list

1. One list. Each line is a conversation with one person. Creator Blvd itself is one line among them, present only
   once it has written something to this person.
2. A line shows: the round photo or first letter, the name, the first words of the latest message (with "Me: "
   before them when the reader wrote it), and a short time ("1:30 AM" today, "Dec 30" before).
3. An unread line: name and words in bold and dark, the time coloured, a dot. A read line: regular and grey. No
   "New" label anywhere.
   - A conversation is unread while the other person has written something the reader has not been shown (the rule
     that is there today, unchanged).
   - Creator Blvd's line is unread while any of its notices is unread. It counts as **one** in the red number, so
     the number is always the number of bold lines the person can see.
4. Newest first, by the latest message. A line does not jump when it is opened. (Today unread ones stand first.)
5. Photos follow the rules there are, through the two functions that hold them (`openPhotosOf` for a host's photo
   as anyone may see it, `photosForHost` for a person's photo a host is handed). Otherwise the first letter.

### C. The split screen

1. **Wide screen (768 points and wider):** the list on the left, the opened line on the right, in one box about as
   tall as the window. Each side scrolls on its own. The opened line is tinted in the list. With nothing opened the
   right side is empty, with a faint bubble and no words.
2. **Phone:** the list fills the screen. A press on a line opens it full screen, with an arrow back to the list.
3. **A conversation with a person**, on the right: her photo and name on top, the three dots (Stop messages, Block)
   at the right of that line, the messages as bubbles (the reader's own on the right, the other person's on the
   left, each with its time, and "Report" under the other person's), the box to write in at the bottom with "Send"
   beside it. It opens with the newest message in view. Everything the page says and does today stays: who may
   write, the closed sentences, "Book a call to write to her again", "Show earlier", the 5-second look for new
   messages.
4. **Creator Blvd's line**, on the right: its notices, newest first, each as today (subject, time, words, "Open",
   a host's own words, the calendar of proposed times). No box to write in. Links that name a proposal
   (`/messages?proposal=…`) open this side with that proposal, as they do today.
5. Someone whose only line is Creator Blvd sees its notices at once on `/messages`, with no extra press. (Most
   customers: their notices are where they were.) There is then no arrow back on a phone: it would lead to the
   same screen.
6. The link under every email ("every message can be read at …") leads straight to Creator Blvd's line.
7. A conversation that was only opened and holds no message yet still opens with its box, as today; it has no line
   in the list until something is written.

### D. When something counts as read

1. A conversation: when its page has really been shown in the person's browser (as today). New: the page is drawn
   again in the same answer, so the red number and the bold line change **at once**, not at the next page.
2. Creator Blvd's notices: when its side has really been shown. **Opening the list alone no longer reads them**
   (today any visit to Messages does). The number changes at once here too.
3. Nothing else about reading changes: the mark only goes up, and a page fetched ahead by the browser reads nothing.

### E. Not having Facebook's problems

Each is a known problem of theirs; beside it, why it cannot happen here, and the check that proves it.

1. **The red number that said "1 new" with nothing new** (their own talk, F8 2014, "Rethinking Web App Development
   at Facebook": several parts of the page each kept their own copy of what was unread, and one change set off
   others, until the copies disagreed). Their cure: one place holds the truth and every part of the screen reads
   from it.
   Here: nothing in the browser keeps a count. The number and the bold lines are worked out from the database with
   the same two tests each time a page is drawn. (Two readings a moment apart can differ by a message that arrived
   in between; the next drawing, at most 5 seconds later on a conversation, puts it right.) Check: in every state
   the check script builds, the number on the bubble equals the number of bold lines; after a line is opened and
   all of its new messages were on the page, it is one less; at the end there is no number.
   A number nothing can clear is the other half of that problem. Three cases are closed on purpose: an unread
   conversation is always in the list, however many newer ones there are; unread notices older than the 50 the page
   shows are read with a full page (as today); and a blocked or muted conversation stays in the list and can be
   opened and read.
2. **Private messages shown to the wrong person** (several bugs of theirs over the years). Here: a conversation is
   read only after the code has checked that the reader is one of its two people, and the new list takes its first
   words only from the reader's own conversations, by the conversation's own number, from the latest message that
   still exists (never from a removed one, never from a copy kept for a report). The pages are never kept for the
   next reader. Check: a third person's list and page hold none of the words; someone else's conversation is "not
   found".
3. **A block that stopped working** (2018: blocks were lost for a week). Here: this plan does not touch blocks or
   who may write. Check: the existing conversation checks, run again.
4. **Old messages coming back as new** (2018). Here: what a person has been shown is one number that only ever
   goes up; this plan does not change it.
5. **Being sent to a second app to read messages** (2014). Here: messages stay inside the website and inside the
   one phone app.

### F. The phone apps (part 2, a pull request right after part 1)

The apps have their own Messages place with a number already. It gets the same list: Creator Blvd as a line among
the others instead of an entry on top, first words and short time on each line, bold with a dot when unread, no
"New" label, and Creator Blvd counted as one in the number. The apps' conversation screen and notices screen stay
as they are. The server sends the new parts; the apps decide nothing.

## How it is built (part 1, the website)

- `src/lib/conversations/inbox.ts` (new): `inboxFor(person)` gives the lines (rule B) and how many are unread. The
  top bar's `topBarCount` uses the same two tests (`hasNewFor`, and "a notice with no read moment"), Creator Blvd
  counted once; `topBarHasMessages` for rule A2.
- `src/components/inbox-frame.tsx` (new): the frame of rule C and the line on top of the right side.
  `src/components/short-time.tsx` (new): the short time, in the reader's own time zone.
- `src/app/messages/page.tsx` and `src/app/conversations/[id]/page.tsx`: drawn inside the frame. Their marks for
  the check scripts stay.
- `src/app/conversations/composer.tsx`: a one-line box with "Send" beside it.
- `src/app/messages/actions.ts`, `src/app/conversations/actions.ts`: after marking as shown, `refresh()` (this
  Next.js version's own function for a server action), so rule D is met.
- `src/components/site-page.tsx`, `warm-ui.css`, `warm-ui.ts`: the bubble.
- No new words: every word on these screens exists already, so nothing waits for a translation.
- Checks: a new browser check for rules A to E on a wide screen and a phone; the older scripts that read these
  pages brought up to date (`conversation-check`, `phone-size-check`, and whatever `git grep` turns up).

## How it is built (part 2, the phone apps; 1 January 2027)

- The server's answer for the apps' Messages place (`conversationsFor` in `src/lib/app-door/conversations.ts`) is
  made from the same lines as the website's list (`conversationLinesFor` in `src/lib/conversations/inbox.ts`):
  newest first, each with `words` and `photoId`. Creator Blvd's entry gains `name`, `at` and `words`, taken only from
  the kinds of notice the apps may show (`appMessagesOf`). Nothing was taken away, so an app installed before reads
  the answer as it did. It draws the server's order, so its list too is newest first from now on (before: unread
  first); its "New" labels still say which lines are new.
- The app (`mobile/src/app/(tabs)/messages.tsx`) draws what `linesOf` (`mobile/src/lib/conversation-rules.ts`)
  hands it: the conversations in the server's order and Creator Blvd's line among them by its moment. Against a
  server from before, that line stands on top and lines have no words.
- The number on the place counts lines (`messagesTotal`): Creator Blvd is one. Each time the list is read, the
  number is set from the bold lines of that very answer, so the two cannot disagree (rule E1).
- The apps' conversation screen and Creator Blvd's own screen are as they were.

## Astra's read of the code, part 2 (1 January 2027): "OK after fixes", 6 points

No leak past the apps' filter of notices, nothing of one conversation shown in another, no break for an app
installed before or a server from before.

1. After a pull, a line could be bold while the place showed no number. Fixed: the number is set from the lines of
   the answer just read. Looked at on the iPhone simulator.
2. A first notice arriving between two readings could give "1 new" with no line. Fixed: "how many are new" is read
   first, so the worst case is a line that is not bold until the next reading.
3. With large text the time left the name no room. Fixed: from text size 1.3 on, the time stands under the words.
   Looked at on the simulator with very large text.
4. A screen reader heard only the name. Fixed: it hears the first words and the time too.
5. No test draws the row itself: the app has no drawn-screen tests at all. Not added; the row was looked at on the
   simulator (under "not built").
6. The check gave every line the same words and no photo. Fixed: one line has words of its own, one host has a
   photo anyone may see, one a locked photo.

## Astra's read of this plan (31 December 2026): "ready with changes", 11 points

Taken, and written into the rules above or kept for the build:

1. With newest-first, an unread conversation behind 200 newer ones would vanish and its number could never be
   cleared. The list still fetches unread ones first, then sorts by time (E1).
2. Unread notices older than the 50 shown: the full-page rule stays, and the line is unread by the count of all
   unread notices, not only the 50. The comparison for "older" goes by moment and number together, as the list does.
3. Opening a conversation does not always take one off: the page may not mark past messages it did not show
   (`mayMarkShown`). The check expects one less only when all new messages were on the page (E1).
4. `refresh()` in the two "shown" actions is what this Next.js version means it for; no loop. For the build: the
   box to write in keeps what was typed through a redraw and starts empty in another conversation; the page goes
   to the newest message when a conversation is opened or the reader sends, not on every redraw; the notices are
   read only while their side is really open and the tab is in front.
5. E2 said "one question to the database"; the code checks membership after loading. Reworded.
6. Blocked, muted, empty and partly removed conversations: each gets a line in the check script.
7. Part 2: the apps keep their own filter of which notices they may show (`APP_MESSAGE_KEYS`), and the answer the
   apps get stays readable for an app that was installed before.
8. Rule C5 would trap the phone's back arrow. No arrow in that case (C5).
9. Emails link to plain `/messages`; with several lines that is one more press. The email's last line now leads to
   Creator Blvd's line (C6). Links that name a proposal work as before.
10. Photos: through the two existing functions, by role; their rules are not written a second time (B5).
11. Section E was too absolute about two readings never differing. Reworded; the checks stay.

Not taken: nothing.

## Astra's read of the code (31 December 2026): "OK after fixes", 7 points

No fault found in the counting, in who may see which words, in the photos, in the email's link, or a loop.

1. A draft could vanish: when the conversation closed while someone typed, the one-line box was replaced by
   another box, empty. Fixed: open and closed are one form around one text area. A check types, has the other
   person block, and reads the words again.
2. A long message arriving while the reader was at the end could stay out of view (the distance was measured
   after it took its room) and still count as read. Fixed: "at the end" is noted when the reader scrolls. Checked.
3. A proposal older than the newest 50 notices: as before this plan. Written under "not built".
4. More than 200 conversations: written under "not built".
5. Sending from the page of earlier messages left the sent message out of view. Fixed: the reader's own message
   always comes into view.
6. The check "the number drops by itself" waited long enough for the 5-second look to put it right. It now allows
   2.5 seconds; and the draft check now proves the page was drawn again (a message arrives meanwhile).
7. The checks counted marks, not looks. A check now reads that an unread line is really drawn bold with a dot and
   a read one is not, and that no "New" label is drawn while lines are unread.

## Only my choices (the founder has not decided these)

- Creator Blvd's line counts as one in the number (B3).
- Newest first, and a line does not jump (B4).
- Rule C5: someone with only Creator Blvd's line sees the notices at once.
- The right side is empty until a line is chosen (C1); the newest line is not opened by itself, because that would
  read it without the person choosing to.
- A read line is grey; the colours are the app's own orange, not blue.

## What is not built, and why (kept up to date)

- "Typing…", "online", "Seen" marks, search in messages, folders, pictures in messages: not asked for, and each is
  a feature of its own.
- Messages arriving without the 5-second look: the look is there and works; a live line is a bigger piece.
- The phone apps' conversation screen as bubbles: the apps' screen is its own and was not part of the request.
- How Facebook's and Instagram's own lists look could not be read (signed-in screens).
- More than 200 conversations for one person: the list shows 200 (the unread ones always among them), as the page
  did before. Once a very old unread one is opened and read, it leaves the list at the next drawing. It needs a
  list that loads more as one scrolls, which nobody needs before there are hosts with that many conversations.
- A link to a proposal that is older than the newest 50 notices opens Creator Blvd's side without that proposal, as
  before this plan: the page shows the newest 50.
- A phone's on-screen keyboard over the box to write in was looked at in a desktop browser at phone size only, not
  on a real phone.
- Part 2 was looked at on the iPhone simulator only: no Android phone, no real phone, no language read from the
  right. The app has no tests that draw a screen, so none was added for the row.
- In the apps, Creator Blvd's own screen still marks a new message with the word "New": that screen was left as
  it is (rule F).
