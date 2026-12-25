# Plan 164: "We talked 7 times" — a host knows the customer before a call

A plan only. Nothing here is built.

The founder, 22 December 2026, on keeping the customers a host already has: "know what the customer's story before
the call. Have an affinity with the customer". And later the same day: "the goal is try to build affinity of the
customer and the host and have host know that they have a relationship and know what they have talked about".

His first idea had a graph of past calls, the customer's posts, and how much the customer spent. Over the day,
with drawings, it became simpler. What he decided, in his words:

- In place of a heading "You and Sam": "their photos together ... side by side even overlapping a bit and it seems
  like they took the photo together".
- Without a photo: "just do "Sam and I"? something like that, just text".
- The words under the photos: "I prefer "We talked 7 times"".
- No graph: "maybe instead of a graph, we just have a "last call" date ... along with the notes for everything
  (notes starting from the most recent on top?)".
- The length of a past call: "I think drop it is better."
- On the customer's side, beside the count: "l like the "Since March" thing". For a first call in an earlier
  year: "Since March 2025", with no dot before the year.
- "host can see the customer "Member since" yes?" She can today, inside "Manage membership"; on his page it will
  stand in the open (rule 17).
- He asked what is "the best/most useful experience" for two points, and got my answer (decisions M1 and M2 below).
  He then asked for this plan.

Astra (GPT-6.3 Astra) was asked twice for its own view of the drawings, the second time without mine. It said: no
graph anywhere; a note for each call, the newest on top, shown as one notebook; the customer's own words beside
each past call; the whole history on a page about the customer, only the latest note in the call's box.

## What it will look like

Maya is a host. Sam has had 7 calls with her, the last on 2 December. He has a call booked for 29 December.

**In the box of that call** (the box a press on her calendar opens), under the call's own lines and buttons:

- Maya's photo and Sam's photo, side by side, Sam's a little over hers.
- Beside them: "We talked 7 times · Since March", and smaller under it "Last time Dec 2".
- "My notes", then "Dec 2" and what she wrote after that call, open, at most four lines, with "Show more".
- A link "Sam's page".

**Sam's page** is new. Only Maya can open it. From top to bottom:

- Sam's photo large, Maya's own photo small on its corner; his name; his linked accounts.
- "Message" and the reminder bell; where he stands with her membership.
- "We talked 7 times · Since March", "Last time Dec 2".
- "My notes with Sam": first her lasting lines about him ("Training for his first marathon in April."), then one
  entry for each call, the newest on top: the day, what Sam wrote when he asked for that call, in grey and in
  quotation marks, and her note for that call. A call without a note shows "Add a note…". The three newest calls
  are open; "4 earlier calls" opens the rest.

**"People you have talked to"** becomes a list of short rows: photo, name, "Talked 7 times · Member". A row opens
that person's page.

**Sam, on Maya's page**, sees his own photo small on the corner of hers and, under her name, "We talked 7 times ·
Since March" and "Last time Dec 2". Nothing else is new for him: he never sees her notes.

## The rules

### The sentence and the photos

1. **What counts as a time.** A call the two really had: over, not cancelled, joined by both, not a test call. It
   is the rule "People you have talked to" already counts with (`talked` in `src/lib/people/contacts.ts`), in
   either role. The number in the sentence and the number on the list can never differ.
2. **The words.** "We talked once", "We talked twice", "We talked 3 times" and so on. From the second call on,
   "· Since March" follows: the month of their first call, with its year when that is not this year ("Since March
   2025"). Under it "Last time Dec 2", in the reader's own time zone, with the year when it is not this year.
3. **The photos.** Hers is her host photo. His is handed to her by the rule that hands her his photo today
   (`photosForHost`). Both are needed. When either is missing there are no two photos together, and the sentence names
   him: "Sam and I talked 7 times". (A call's row keeps the one photo or letter it has today.)
4. **Before a first call** there are no two photos and no sentence. Today's "First call with you" stays.
5. **A block or a closed account**: nothing of this is shown, as today.

### Where a host sees it

6. **The box of a call on her calendar** (it opens only on her press): the photos, the sentence, and her latest
   note open. This replaces "3 calls before, the last on …" and the folded note there. The box of her very next
   call shows them too: today it leaves these details out, because the card over the calendar has them.
6a. **The call's own page, where she waits to enter the room**: the same as the box. Today it shows her whole
   lasting note there.
7. **Places that show without a press** (the card of her next call on the home page, the rows of the list view):
   the photos and the sentence too, but her note stays folded as today, because she may be sharing her screen.
8. **The latest note** is the newest call's note that has words. If no call has one, it is the first lines of her
   lasting note. If there is none either, "Add a note…" leads to his page. That link and "Sam's page" are shown
   only when she has hosted a call with him that counts (rule 16).
9. Everything else in the box stays: the time, his words for this call, "ID confirmed", "Your member", the buttons.

### A note for each call

10. Today Maya has one running note about Sam. She keeps it, unchanged, as her **lasting note** about him, on top.
    Nothing already written is moved or cut.
11. New: **one note for each call she hosted**, kept with that call. Same feel as today: she types, it saves by
    itself, no Save button, "Saving…" then "Saved". Same length limit as the lasting note. Only she ever reads it.
12. **Right after a call**, the notes part of "Call results" opens that call's own note, empty, with her earlier
    notes under it: her lasting note, then "6 earlier calls", folded shut so the page stays short. The date line the page writes into the running note today is no longer written. A call has a
    note of its own once both were in it and it has ended, also when it ended early; the count of rule 1 still
    waits for the booked end, as today. A missed or cancelled call has none: "Call results" then shows her
    lasting note, as today.
13. **Sam's own words** for a past call are what he typed when he asked for it (`bookings.note`). Maya sees them
    today on his request, on "Earlier requests" and on the coming call. New is only that they stand beside each
    finished call in her notes. In quotation marks; a call he asked for without words shows none. A report still
    gives Connect its copy as today (`src/lib/safety/reports.ts`); nothing else reads them.
14. Who may write or read a call's note is the rule of today's note (`holdForNote`, `hostNoteAbout`): she may keep
    a note about someone who really asked her for a call, while neither has blocked the other and both accounts are
    open. On top of that, the server checks the call itself each time: she was its host and he its customer. A
    call where she was the customer shows its day only.
14a. When either account is wiped, the call notes go with her other notes about him (`src/lib/profiles/wiping.ts`).
15. When the same note is open in two places, the second save is refused as today ("This note was changed
    somewhere else…"), never written over.

### A page about one person

16. **Whose page exists.** Everyone on her "People you have talked to" who was her customer. Nobody else can open
    it: any other address answers "not found". It is not a public profile, and Sam fills nothing in.
17. **What moves there** from his box on the list: "Message", her notes, the bell, the membership lines
    ("Invite Sam to your membership", "Manage membership"), and the sentences those steps answer with. Her notes
    stand open on his page, as in the drawing: the pencil that opened them in the box is gone (part 3). For a member
    the page says "Member since Dec 16, 2026" in the open, where the box said "Member".
18. **The list** keeps one row per person, newest call first. Someone who was her host keeps the link to their host
    page, as today.
19. **Ways to his page**: his row on the list, "Sam's page" in a call's box, on the card of her next call and on
    the call's own page, and "Check in with Sam". An address of the old list that named him (a link she kept)
    leads on to his page.

### The customer's side

20. Signed in, with at least one call that counts in which he was her customer, and not while he has blocked her
    (her block of him changes nothing here, so his page never gives a block away): on her page, his own photo small on the corner of
    hers, and under her name "We talked 7 times · Since March" and "Last time Dec 2". Without a photo of his: the
    two lines alone.
21. Signed out, or never talked: her page is as today.

### The phone apps

22. Everything above, in the apps: the call's box, the next call, the rows, the person's screen, a note for each
    call, the short list, and the host's screen for a customer. An installed app that does not know the new parts
    keeps working: the server still sends it what it reads today, and its address for saving a note after a call
    (`/api/app/calls/[id]/note`) keeps saving the lasting note, never a call's own.

### What he paid

23. On the page about one person, under "Last time Dec 2", one more grey line: "Sam supported me with $420.00 in total". The
    founder, 23 December 2026: "Show what he paid", "with tips and membership".
    (Until 25 December 2026 it read "Sam paid $420.00 in total". The founder found "paid" too commercial.)
    - It is what Sam's card was really charged for her: his calls with her that a card paid for (added time and a
      late cancelling included), his membership months with her, and his tips to her. Less what went back to his
      card: a refund, a month's money paid back or owed back, and a charge his bank took back for good.
    - It is what HE paid, not what she earned, so the fees are in it. Always in US dollars.
    - One number, with no list of what it is made of. Nothing is shown while he has paid nothing: never "$0.00".
    - Only on the page about him, and so only for the host he paid. Not beside a call, not in the list's rows,
      not in an email, not on the founder's pages, and never to Sam or anyone else.
    - In the phone apps the same sentence stands on his screen, but only while the founder's tip switch for the
      apps is on. A tip is part of the sum, and the apps are told nothing about a tip while that switch is off
      (plan 45); a sum without the tips would be a second, different number for the same person.

## The parts

One pull request each, in this order, each with the build flow (build, Astra reads the code, pull request,
CodeRabbit, merge when green).

1. **The sentence and the photos, website.** Rules 1 to 7 and 9, without the note of rules 6 and 6a (it stays as
   it is until part 3). No change to the database. The words and the small rules go into `src/lib/home/` (the
   phone apps read that folder), with tests. `CustomerDetailsLines` (`src/components/customer-details.tsx`) draws
   them; `customerDetailsFor` already reads the count, the last call, the photo and the note for each call she
   hosts, and now also hands her own photo. `talkedBefore` also answers when the first call was, for "Since
   March". The calendar stops taking the details off her next call's box (`calls-calendar.tsx`). The call's own
   page gets the same lines (`src/lib/call-page/gather.ts`).
2. **A page about one person, website.** Rules 16 to 19, with her lasting note as it is today. A new page
   `src/app/contacts/[id]/page.tsx`; the list (`src/app/contacts/page.tsx`) becomes rows. What only one person's
   page needs is read when that page opens, not for the whole list (`contactsOf` is also read by the pickers of
   reminders and kept times). The older check scripts that press buttons in a person's box are moved to the page.
3. **A note for each call, website.** Rules 6, 6a, 8 and 10 to 15. A new table `host_call_notes` (host, call,
   text, changed at; one row per host and call). The notes page (`src/components/note-page.tsx`) gets the lasting
   note on top and the calls under it, read for that one person. "Call results" opens the call's own note.
4. **The phone apps.** Rule 22, for parts 1 to 3: `mobile/src/app/contacts.tsx`, a new screen for one person,
   `mobile/src/home/` (calendar, call row, next call), and for the note after a call `mobile/src/app/results.tsx`
   with `mobile/src/requests/note-page.tsx`. New addresses under `/api/app` are added to
   `src/lib/app-door/addresses.ts` and `scripts/app-sweep-check.ts`.
   As built: the screen for one person is the list's own screen opened for that person
   (`connect://contacts?person=<mark>`), so the links an installed app already has ("Check in with Sam", a
   reminder's notification) lead to it. Two new addresses: `GET /api/app/contacts/[key]/notes` (her notes for
   each call with that person) and `POST /api/app/calls/[id]/call-note` (one call's own note). Everything else
   is new fields in answers the apps already read.
5. **The customer's side, website and apps.** Rules 20 and 21: the top of a host's page
   (`src/app/h/[handle]/page.tsx`, read through `gatherHostPage`, which already knows about a block either way
   and about a hidden page's photo; `mobile/src/app/h/[handle].tsx`).
   As built: `gatherHostPage` hands `together` (how often, since when, when last, by `talkedBefore`, the one
   count her own side uses, and the visitor's own photo), and nothing for someone signed out, for herself, for
   someone who was only ever HER host, for someone who has blocked her, or before a first call. The apps are sent it as one new field, `together`, on the answer
   for her page. The two lines stand under her name, her accounts and her rating.

6. **What he paid, website and apps.** Rule 23. No change to the database. The sum is `paidTo` in
   `src/lib/people/paid.ts`, read for one person when their page opens, never for the whole list. The words are
   `paidWords` in `src/lib/home/we-talked.ts`. The apps are sent the finished sentence as one new field, `paid`,
   with her notes about that person (`GET /api/app/contacts/[key]/notes`), and the address hands it over only
   while the apps may know of a tip.

Each part is looked at in real pictures before its pull request, on the website and, for parts 4 and 5, on the
iPhone simulator and the Android test phone.

## Which points are whose

The founder's: the goal; the two photos together; words alone when a photo is missing; "We talked 7 times"; no
graph; a "last call" date; "Since March" on the customer's side; her notes with the newest on top; no length of a past call; that a host sees this on a
booked call and on the customer; that the customer sees it on her page; "Show what he paid", "with tips and
membership" (rule 23).

Mine (he has seen each in a drawing or in an answer, and has not said yes or no in words):

- **M1. Her note stands open in a call's box**, and stays folded where it shows without a press (rules 6 and 7).
  Astra would keep it folded everywhere.
- **M2. What she already wrote stays on top as her lasting note** (rule 10). Astra would put it under "Earlier
  notes" at the bottom.
- **M3. A note for each call**, in a table of its own (rule 11). He asked about a note per call twice before
  (plan 139) and thought of "notes for everything" today; Astra recommended it.
- **M4. A private page about one person**, and the list as short rows (rules 16 to 18). He asked "should we have a
  customer profile?" and saw the drawing.
- **M5. Sam's own words beside each past call** (rule 13). Astra's idea.
- **M6.** "Last time" in place of "Last call"; "once" and "twice"; "Sam and I talked 7 times" without a photo;
  "First call with you" stays; four lines and "Show more"; three calls open and "4 earlier calls"; the row's words
  "Talked 7 times · Member"; on the customer's side his photo small on the corner of hers.
- **M8. "Since March" on the host's side too**, so both read the same line. He said it for the customer's side.
- **M9. "Member since …" in the open on his page** (rule 17). He asked whether she can see it.
- **M12. Around "what he paid"** (rule 23): its place under "Last time";
  no line while nothing was paid; money that went back to his card is taken off; a gift to her project is not
  counted; and in the apps it shows only while his tip switch for the apps is on.
- **M10. The page is built before the notes for each call** (parts 2 and 3), so each call's note is read for one
  person only, on the page that shows it.
- **M11. On his page her notes stand open**, with no pencil to press (rule 17), and on "Call results" their
  earlier calls are folded shut (rule 12). The page is hers alone and opens only on her press.
- **M7. Requests are left as they are.** A waiting request and a call that rings keep what they show today. His
  words were "on booked calls, or callings about to happen"; a ringing call shows no sentences at all (plan 151).

## What is not built, and why (kept up to date)

- **What Sam gave to her project, in "what he paid".** The founder said "with tips and membership"; a
  contribution to her project was not named, so it is not in the sum. One line to add if he wants it.
- **A list of what the sum is made of** (calls, membership, tips apart). One number was asked for, and a list
  would name a tip to the phone apps.
- **The sum in the phone apps while their tip switch is off.** The apps are told nothing about a tip then (plan
  45, to keep the stores' cut away). The founder can switch it on, or say that this one sum may show regardless.
- **What she earned from him.** Her call rows and her earnings page say what she earned. He chose what Sam paid.
- **Sam's posts.** The founder asked for them when Sam has linked Instagram, TikTok or YouTube. Only a YouTube
  channel's public list can be read today; Instagram and TikTok need a new permission from Sam and an approval
  from Meta and TikTok (plan 103, parts 5 and 6). Sam agreed that his hosts see his account's name, not his posts,
  so it also needs new words in the terms and the lawyer's answer. His account's name is a link, one press away.
- **A graph of past calls.** Drawn three ways (12 months, 28 days, short bars); the founder then dropped it.
- **A page about a follower who never asked for a call.** Maya may keep no note about him (rule 14), so his page
  would hold a photo and a name only. He stays on "Your followers" as today.
- **His page from a box of "Haven't called lately".** The first draft of rule 19 had his name there as a link.
  The whole box opens a message to him, with a "Message" button to say so: the founder's own choices (plan 158).
  A name that led somewhere else inside it would undo them, so the box is left as it is.
- **The length of a past call on his page.** The founder: "I think drop it is better." His page lists the days.
- **A public profile of a customer**, or anything Sam fills in about himself. Not asked for.
- **A date line from an installed phone app.** Until part 4, the apps' page after a call still writes the
  call's day into her lasting note, as the website did before part 3. Nothing is lost: it is her lasting note.
- **Moving old notes into calls.** The running note has date lines the page wrote and date lines she typed; they
  cannot be told apart safely. It stays whole (rule 10).

## What Astra's check of this plan changed

Astra (GPT-6.3 Astra, read-only, 22 December 2026) read the plan against the code: ten points, all of fact, all
taken. A call's note is checked against the call itself (rule 14). The notes go when an account is wiped (14a).
A note can be written when a real call ended early, before the count moves (12). The box of the next call and the
call's own page were missing (6, 6a). The apps' right screens are named, and an old app's save keeps to the lasting
note (22, part 4). The customer's side is read through `gatherHostPage` (part 5). The links to his page need a
call she hosted (8). One person's notes are read for that person only, so the page comes before the notes (parts
2 and 3). His words are not new to her, only their place (13).

## For the lawyer

Section 111 of `docs/for-the-lawyer.md`, added with this plan: a host's note tied to one call; a customer's own
words for a call shown to the host again later; one page that puts together what a host is shown about a customer.
