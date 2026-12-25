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
