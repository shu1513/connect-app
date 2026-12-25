# Plan 171, part 5: emails, phone notifications and calendar files

Written on 25 December 2026, against main after part 4 (pull requests 663 to 671). The count this plan
stands on is beside it: `05-emails-and-notices-inventory.md` (about 165 emails to people with about 1,000
sentences, 21 phone notification sentences, 8 sentences the apps write about notifications, 2 calendar
sentences; 15 pieces). The main plan is `../171-the-app-in-your-language.md`; the rules of parts 2, 3 and 4
hold here too and are not repeated.

## What the founder will see after this part

Sam set German. **After part 5 every email he gets is still English**, because a new or changed English
sentence stays English until the founder says "translate", and because every language stays closed. Part 5
makes every email, every phone notification and every calendar entry ABLE to be written in the language of
the person who receives it: the code knows who the receiver is and which language they chose, and each
sentence stands in a group that can be translated. No new email (plan 140). No email changes its words,
its moment or its receiver.

When the founder says "translate", one round fills parts 2 to 5 together.

## Rules that are new in this part (my choices, each can be changed in one place)

1. **An email is written in the receiver's language, not the sender's.** Almost every email is written for
   another person than the one who pressed, or by the always-on helper. Where the code reads the receiver's
   time zone for an email today (about 20 places), it reads their language beside it (`languageToWriteIn`,
   `src/lib/language-kept.ts`). A person whose language is closed, or unknown, gets English.
2. **Written once, kept as written.** An email in the outbox, a "From Connect" message and a calendar
   entry keep the language of the moment they were written, also when the person changes their language
   afterwards or a try is sent again. Nothing old is rewritten.
3. **The founder's own emails stay English** (about 45 notices), and so does her Emails page: she sees
   other people's emails there in the language they were written in, as the main plan says.
4. **The reminder check looks at facts, not words** (the main plan's condition for this part).
   `membershipReminderProblem` compares what a reminder said with what is true now by the facts kept
   beside the email (the kind, the amount in cents, the minutes, the offer, the reason of a pause as a
   name, whether unused time goes back), in a new column `facts` of the outbox. An email written before
   this change has no facts and is checked by its English words, as today. **The new column is a change
   to the database**: it goes into the private test database with the build; the founder is asked before
   the shared one is touched.
5. **The two places that make a sentence by cutting or swapping English words** become sentences of their
   own (the host's line made from the member's with "you" swapped for "they"; "Paused, because …" cut by
   its length). A stored English reason stays as stored and is looked up when written into an email, as
   on the screens.
6. **A day and a time inside an email** are written in the email's language and the receiver's time zone
   (one helper beside `whenFor`, built on part 4's `whenSaid`). A thing inside a sentence follows that
   sentence's language, as on the screens.
7. **The frame stands once**: "Hi {name},", "Hello,", the footer and the stop-reminders line are one group
   that every email reads. Emails stay plain text, so there is no direction to set for Arabic in an email
   (part 6 looks at whether a mail program needs a mark at the start of a line).
8. **What an email tells a person about money, a deadline or their rights goes into "-terms" groups**,
   one for each feature, so a round of translating can leave them out until the lawyer has answered. Each
   is a lawyer point in the same change. The question for the lawyer is the same for all: when a notice
   that sets a deadline is sent in a translation, which wording counts?
9. **Emails about tips, contributions and projects stay website-only groups**: the phone apps never read
   them. Phone notifications say nothing about a tip, a contribution or a project, as today.
10. **Emails that are switched off today** (to followers, "Notify me", a quiet host) are moved too, last,
    and stay off. The postal address line is written unchanged in every language, because two checks
    read it.
11. **A phone notification is written in the account's language** at the moment it is sent (the server
    keeps the event, not the words). The few sentences the apps write themselves (the permission
    question's lead, Android's channel names, the local notification) follow the app's language.
12. **The sentence a host shares with her link** is written in HER language: she is the one who sends it.

## The pieces, in order

- **5a. The ground for emails** (about 15 sentences; first, alone): the reminder check on facts with the
  new column, the receiver's language beside the time zone, a moment in a language, the frame's group,
  and `tell` (a "From Connect" message) taking a language.
- **Round one, side by side, joined into one change:** 5b bookings, requests and reminders (180); 5c
  kept, proposed and moved times (25); 5e refunds (65); 5l phone notifications on the server (21); 5m
  phone notifications in the apps (8); 5n calendar entries (4); 5o the share sentence (1).
- **Round two, side by side, joined into one change:** 5d memberships (250); 5f bank disputes (85); 5g
  money owed and taken back (200); 5h money to a host (95).
- **Round three, side by side, joined into one change:** 5i contributions, tips and projects, website
  only (125); 5j safety, pauses, profile decisions and deleting (150); 5k the emails that are off (20).
- **The join**: the marks "part 5" taken out of the code (about 74 in 45 files), the tests that say
  "English until part 5" turned round, the lawyer points.

Each change gets the usual flow: tests, the real check scripts on the private database (107 scripts look
at email words and must keep passing in English to the letter), a look at real emails written for a
German reader with the test server's marks, Astra's read, the fixes worth taking, CodeRabbit (or a whole
read in its place at its limit), merge when green. Pull requests stay under 100 files.

## What stays English on purpose

- The founder's notices and pages.
- Every email, message and calendar entry written before this part.
- The postal address line, addresses of pages, amounts, names, what a person typed.
- Emails that Stripe itself sends (not the app's).
- What the code saves and compares (a reason, a state): saved as today, looked up when written.

## What only the founder can decide (asked when a piece reaches it)

- **The new column in the shared database** (piece 5a): asked before the shared one is touched. Not
  blocking the build.
- **Which wording counts when a notice is sent in a translation** (the lawyer; pieces 5d, 5f, 5g, 5i):
  not blocking; these groups can be left out of a round.
- **An old agreed wording quoted in an email** (piece 5i): the contribution email quotes the box "by its
  version", and old versions exist only in English. My choice until told otherwise: an old version is
  quoted in English.

## As built (25 December 2026)

**What moved.** 767 sentences in 30 new groups: the frame of every email (`email-frame`, 10), phone
notifications (`phone-notice` 19 on the server, `phone-notice-app` 7 in the apps), calendar entries
(`calendar-entry` 2), the sentence a host shares with her link (`share` 1), and for each feature a group of
its own with a "-terms" group beside it: bookings (61 + 31), kept, proposed and moved times (21 + 8),
memberships (59 + 112), refunds (16 + 24), bank disputes (32 + 27), money owed and taken back (18 + 54),
money to a host (20 + 37), contributions and tips (48 + 52, website only), safety and pauses (5 + 51),
profile decisions and deleting (12 + 23), and the three emails that are switched off (follow 7, "Notify
me" 6 + 1, a quiet host 2 + 1). 421 of the 767 are in "-terms" groups. No translation file was touched.

**How it is decided what language a person is written to in** (`src/lib/receiver-language.ts`):

- The receiver's kept language, never the language of whoever pressed. It is read beside the time zone,
  in the same read, and one database step asks the founder's list of open languages once, however many
  people it writes to.
- English unless the founder has opened that language AND the emails are translated into it
  (`src/lib/written-in.ts`). "Translated" means: the greeting "Hi {name}," of the group `email-frame` has
  a translation in that language's file. This is the one switch a round of translating sets: **a round
  that translates the emails translates the greeting with them; a round that leaves the emails out leaves
  the greeting out.** Until then every email, message from the app, phone notification and calendar entry
  is English as a whole, also for a person whose screens are in their language. Why: an email is made of
  whole sentences from several groups, and a few are shared with screens that are already translated
  ("Messages", "If you think this is a mistake, write to …"). Without this rule a German reader would have
  got English emails with a German line here and there from the day German opens.
- On a test server that marks waiting sentences every language counts as translated, so a moved email
  shows its marks.

**What stays English on purpose**, beyond the list above:

- Everything the founder is sent, and the frozen English of emails written before this part (the reminder
  check reads it for emails that have no saved facts; nobody changes it).
- A reason or note a person at the app typed: written as typed. A rule's title beside it is looked up.
- An older version of the contribution box: quoted in English as recorded (my choice).
- The last email of an account whose deleting takes more than one round: the language is removed in the
  first round, so that email is English. Carrying the language would change what is kept and when; left
  as it is, written into the lawyer's point 69.
- The Apple calendar list is written anew at each fetch in the person's language of that moment, so an
  old entry can change its words when they change their language. Apple calendars are switched off; to be
  looked at before they are switched on.

**English not to the letter**, on purpose: a count of exactly one minute reads in the singular where the
old code glued a plural ("1 hour 1 minute", "1 minute of it is from your member time"); and one email that
printed "undefined" for an input that cannot happen now prints the support address.

**Not built, and why.**

- A sentence that is translated while a thing inside it still waits (a stand-in such as "your customer",
  a bank's reason, a button's name from another group) is written with that thing in English: "Anruf mit
  your customer". The other direction is built everywhere (a waiting sentence holds no translated word),
  and for bank disputes, take-backs and missed calls both directions are. It cannot happen in the first
  round (everything is translated together); it can after it, when one English sentence changes and waits
  for the next "translate". Part 7's walk looks for it. The same holds for the space between two
  sentences of one paragraph in a contribution email (taken from the receiver's language).
- A founder who types, word for word, the app's own sentence "An identity check gave an age under 18."
  as a note when declining a page gets that note translated for the receiver. Too unlikely to guard.
- A lock timeout for the new column's migration (Astra's suggestion for 5a): the column is added without
  a default, which is instant; said to the founder with the question about the shared database.

**The new column.** `email_outbox.facts` (migration `drizzle/0157_email_facts.sql`): the facts a reminder
states (amount, minutes, offer, reason), so the check before sending compares facts and not English
words. It is in the private test database. **The shared database and the live site need it before this
code runs there; the founder is asked first.**

**Astra's reads** (GPT-6.3 Astra, high effort): piece 5a alone, then the joined change in three parts.
It compared old and new English for more than 88,000 made-up cases and found one difference that was not
meant: an away host's email wrote "1,000 requests" where it always wrote "1000" (fixed). No change to who
is told what, to money, to pauses or to deleting. Taken as well: the "translated yet" test asks the
translation file and not the greeting's wording; a missed-call paragraph is one language whole; one
database step has one look-up of languages; a take-back reads the host's language from the row at hand;
a phone notification's language is asked before the last look at whether its event still stands; five
sentences about whose money it is moved into `takeback-email-terms`. Not taken: the points under "Not
built" above.

**Checked.** Type check and lint clean; 323 test files, 4,605 tests; the apps' checks. Every builder
compared old and new English over its own emails (more than 5,000 cases, none differ but the two named
above).

**The real check scripts**, on the private test database against the joined code: 57 scripts that read
emails, notifications or calendar entries. 42 passed whole. After the fixes from the reads, 26 of them
were run again on the final code (the ones whose code the fixes touch); `notifications-check` was run
from a copy that asks the test server's own port (the script names port 3000) and passes whole. The
ones that do not pass whole, each for a reason that is the same on main:

- they need accounts the private database does not have (`npm run seed`, or a secret of the hidden
  member): `refunds-check`, `owed-check`, `dispute-takeback-check`, `payments-check`,
  `short-notice-check`, `now-check`, `extend-check`, `quality-member-check`, `calendar-connect-check`,
  and two journeys inside `membership-check`;
- they fell behind an earlier plan: `move-call-check` (two lines expect the "Tomorrow" reminder by
  email, which plan 140 cut), `dispute-answers-check` and `membership-check` (lines that count words in
  the source, or expect a subject and a lowest price from before), `host-way-call-check` (a line about
  the membership switch, which another script had set back);
- Stripe's test side answered late: lines of `pay-back-by-hand-check` and `host-way-call-check`.

**Looked at** (the private test database, German open there, the test server's marks):

- Eight real emails written by the app's own writers for the German test person, read whole and then
  undone: a request accepted, a card problem, a call cancelled by the host, a request not answered, a
  lower top price, a page declined (with the reason as typed), a refund request with its deadline. Every
  sentence carries the mark of a moved sentence, from the greeting to the footer; names, amounts, the
  typed reason and addresses carry none; a day inside a waiting sentence is English, as the sentence is.
  The calendar file attached to the accepted and the cancelled email is written in her language too.
- The website: on a call's page the three calendar choices carry the entry in the account's language
  (Google's and Outlook's links, and the file); "Share my link" shows the sentence she shares in her
  language.
- The phones: both run the final code in German. On the Android test phone the three notification
  channels kept their ids and took their new names (read from the phone's own records), and the little
  box before the phone's own question reads in the app's language (its button "Weiter" is translated, the
  new sentences are marked), followed by Android's own question. On the iPhone simulator the box cannot
  be brought up (the simulator had answered the phone's question before, and iOS asks once); the home
  screen and the test screen for notifications were looked at there. A real notification reaches neither
  the simulator nor the test phone, so its words in the account's language are covered by the tests and
  by `app-notices-check`.

**How it went in.** Three stacked pull requests, each under 100 files: #674 (the ground, phone
notifications, calendar entries, refunds, money to a host), #675 (times, memberships, bank disputes,
money owed, bookings) and #676 (contributions, the switched-off emails, safety and deleting, the join,
the fixes). CodeRabbit read #674 (two points on rollbacks and on a failing database, not taken, with the
reasons in the pull request; one comment taken). It was at its limit for #675 and #676: a Fable helper
read each whole in its place. #675: no fault. #676: one, in the join's own sentence "{amount} (about
{own})", which stood outside the "-terms" group of the sentences it is filled into (moved there), and
two wordings in the lawyer's points (put right).
