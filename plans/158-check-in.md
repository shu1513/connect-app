# Plan 158: "Haven't called lately" and "Remind me to check in"

The founder, 21 December 2026, in the talk about how hosts keep the people they have already talked to (the talk
plan 157 came from). The idea has two halves, both for a host:

1. **"Remind me to check in."** Beside her private note about a person she picks "Next week" or "Next month". On
   that day she is reminded ("Check in with Sam"), and the reminder opens Sam's box with her note and "Message".
2. **"Haven't called lately."** Her home page shows up to three faces of past customers who have no call coming and
   have not called for a while, each with the day of the last call. One press opens a message to that person.

The founder then asked how long "a while" is, had the question researched twice (by me and by Astra, apart), and
decided, in his words:

- "how about we have an algorithm for each person's own rhythm based on the past call frequencies (also ask astra
  for an algorithm and compare then do the best algorithm from both). if someone has no sufficient data to form a
  rhythm, then 45 days."
- Asked whether the line should rather sit on the customer's own screen ("You haven't talked to this host lately",
  to save the host the work): I answered to keep it on the host's side first, and he went on with the host's side.
- "yes the plan flow, then build part by part until finish building it."

The research, the two algorithms and the try-out on made-up call histories are written up under "The rhythm rule"
below, with what is proven and what is only judgement.

> **Changed since by plan 159** (`plans/159-reminders-on-the-calendar.md`, part 1): a reminder can carry words of
> her own and be about none, one or several people, so "one reminder for each person, with no text of its own" no
> longer holds. The bell still makes one about that person with no words, and takes the place of her nearest one of
> that kind. The person moved out of `check_ins` into `check_in_people`.

## What is built

Maya is a host. Sam, Priya and Leo have been her customers.

### A. The reminder

**1. Setting it.** On "People you have talked to", Sam's box has "Message" and the pencil for her note. A third
round button, a bell, stands beside the pencil. A press opens two buttons under the row: "Next week" and "Next
month". A press on one saves the reminder; the box then shows one line, "Reminder: Dec 28", with a small grey
"Remove" after it, and the bell carries the same orange dot the pencil has for a note. Pressing the bell again
lets her pick the other; the new day replaces the old. One reminder for each person, with no text of its own: her
note is the text.

- "Next week" is the day seven days from today. "Next month" is the same day number in the next month (31 January
  gives 28 February). "Today" is the day in her own saved time zone.
- The bell is there for the same people the pencil is there for on that page: someone who was her customer in a
  call that happened.
- Each setting has a number of its own, and "Done" and "Remove" name that number. So a page she left open cannot
  take away a reminder she has set afresh since (Astra's read, point 1).

**2. On the day.** From the start of that day (her time zone) her home page has a yellow row on top, over
everything else of the day but the card of a call that is about to start: "Check in with Sam" and, at its right,
"Done". A press on the words opens Sam's box on "People you have talked to" with her notes about him open, and
"Message" beside them. A press on "Done" takes the reminder away and leaves her where she was. The row stays, day after day, until she
presses "Done" or "Remove": a reminder she has not looked at is not lost. Several due reminders are several rows,
the oldest day first.

**3. On her phone.** At 9 in the morning of that day (her time zone) her phone gets a notification that says only
"You have a reminder." with no name on a locked screen (plan 45 part 12, decision 4). Touching it opens Sam's box
in the app. It is sent only once phone notifications are switched on, which they are not yet (see "What is not
built"). If she is in a call at that moment, it waits until the call is over (the founder, 19 December 2026).
There is no email for a reminder, ever (the founder, 19 December 2026).

**4. Who a reminder can be about, and when it is shown.** Someone who was her customer in a call that happened
(the people with a box on her "People you have talked to"), and whom she can keep a note about by the notepad's
own rule: his account is open, with no block between the two. The
reminder is checked again whenever it would be shown or sent: if Sam has closed his account or one of them has
blocked the other since, the row, the line in his box and the notification do not come, and she is not told why.
It is kept meanwhile, a page she left open cannot take it away then, and it is back when the block is gone. A
reminder is hers alone: Sam never learns of it, and it is on no page of the founder's.

### B. The row "Haven't called lately"

**5. The row.** On her home page, under her requests and coming calls and over the calendar (since 21 December 2026 directly under the calendar: see "Under the calendar"), a box "Haven't called
lately" with up to three people side by side: photo, name, and "Last call Nov 2". A press on a person opens her
conversation with him ("Message", as in his box). A small grey "×" at the corner of each takes that person off the
row until he has had another call with her. The box is not there when nobody qualifies, and never with a count.

**6. Who is on it.** Someone who was her customer in a call that happened, who is overdue by the rhythm rule
below, and for whom none of these holds:

- he has a call coming with her, or a request to her that is still alive, or she keeps a time for him, or times are
  proposed between the two;
- his account is closed, or one of them has blocked the other, or one has reported the other;
- he has switched her messages off, or he unfollowed her;
- a call between the two was ever ended with the earlier button "End call and report", or his last call has a
  refund asked for or a bank dispute about its own payment (see "Part 3 as built" for why "End call now" alone
  does not count);
- she or he wrote in their conversation in the last 30 days;
- she cannot write to him right now by the rule of messages (messages switched off, her page not open to
  everyone, she is paused);
- she has a reminder set for him (he is on her list already);
- she pressed "×" for him after his last call.

She is never told why someone is not on the row.

**7. Order.** The people with the most calls with her first; among equals, the one whose last call is the most
recent. Three at most. Members are on it like everyone else.

**8. The phone apps.** Both halves, the same: the bell in a person's box on the app's "People" screen with the two
choices, the line and "Remove"; the yellow row on the app's home screen with "Done"; and the row "Haven't called
lately" on the app's home screen, a press opening the conversation.

## The rhythm rule

For Sam and his calls with Maya as his host (calls that happened, by the rule "they have talked"):

1. Calls on the same day or the day after count as one call day (a gap under two days is not a gap).
2. With fewer than four call days Sam is overdue after **45 days** (the founder). One addition of mine: if he has
   shown a gap, and one and a half times his longest gap is longer than 45 days, that longer time is used (two
   calls 60 days apart: 90 days).
3. With four call days or more, his last five gaps are looked at (as many as he has, never more than the five most
   recent). He is overdue at whichever is latest: twice his usual gap (the middle one of those gaps), one and a
   half times his longest of those gaps, or 21 days.
4. Never more than 180 days.

"Overdue" means: more days than that have passed since his last call with her.

Examples: weekly, 21 days. Every two weeks, 28. Gaps of 30, 28, 35 and 31 days, 61. Uneven gaps of 5, 40, 10 and
60 days, 90. Weekly a year ago and monthly for the last four calls, 60. Every 120 days, 180. One call only, 45.

**What it rests on.**

- A randomised test with 16,790 customers of an online card and gift shop (Holtrop and Wieringa, "Timing customer
  reactivation initiatives", 2023; I read the full working paper): no email 60.0% bought again, an email after a
  fixed two months 61.6% (no real difference), an email timed to each customer's own rhythm 63.5% (a real
  difference). Writing before a customer's usual time lowered his chance of buying; writing late made no measurable
  difference; frequent buyers were the most easily put off. The shop's "two months" had been picked because it
  "seemed good". So: each person's own rhythm, and err on the late side.
- 45 days: studies of psychotherapy count a patient as dropped out after 45 days with no return visit (Simon and
  others, 2012); paid mentoring calls most often happen every two weeks, coaching every two to four weeks. No study
  proves one best number for paid personal calls; 42 and 45 cannot be told apart.
- Everything else in the rule is judgement, Astra's and mine: the two times, the one and a half times, the 21 and
  the 180 days, four call days, five gaps. The two of us designed a rule apart and came out with the same shape;
  the numbers are the mix that did best when both were tried on 40,000 made-up customers (as careful as the more
  careful of the two, and a little quicker to notice someone who had left). Made-up people show direction only.
- Known weak spot: one long break (gaps of 14, 14, 90, 14, 14) keeps a regular off the row for 135 days until the
  break drops out of his last five gaps. That is the late side.

The numbers stand in one place in the code (`RHYTHM` in `src/lib/people/rhythm.ts`) and are meant to be tuned once
there are real calls: by how many more completed paid calls the shown people have, compared with people not shown.

## Which points are whose

**The founder's:** the two halves themselves; three faces with the day of the last call, one press to a message;
"Next week" and "Next month"; the reminder opens the person's box with her note and "Message"; each person's own
rhythm from past calls; 45 days when there is too little to go on; the host's side first; no email for a reminder;
a reminder during a call waits.

**Mine (he read each in my report and built on it, but did not say yes to each in words):** the heading "Haven't
called lately"; the bell and its dot; "Reminder: Dec 28" and "Remove"; one reminder a person, no text of its own;
the row stays until "Done"; 9 in the morning; "You have a reminder." without a name; everything in rule 6 (who is
never shown); the "×"; the order in rule 7; the one-and-a-half-times addition to the 45 days; 21 and 180 days;
where the row stands on the home page.

## Parts

1. **The reminder on the website** (with this plan): the table, the bell in the box, the yellow row on the home
   page, "Done" and "Remove".
2. **The reminder in the phone apps**, and the notification: the bell on the app's "People" screen, the yellow row
   on the app's home screen, the new notification kind and where a touch leads.
3. **The row on the website:** the rhythm rule, who is on the row, the box on the home page, the "×".
4. **The row in the phone apps.**

Each part is its own pull request: built, read by Astra, read by CodeRabbit (or by me in its place when it is at
its limit), merged when the checks are green.

## How it is built

- **Tables.** `check_ins` (part 1, migration 0143): its own `id` (new at every setting), host, customer (one row
  for each pair), `due_day` as a plain day ("2026-12-28", the day in her time zone when she set it), `created_at`.
  A row is deleted by "Done", by "Remove", by a new setting, and when either account is wiped.
  `not_lately_hidden` (part 3): host, customer (the key), `hidden_at`; the person is shown again once his last
  call with her is later than `hidden_at`; deleted when either account is wiped. Not `host_dated_notes`: apps
  already installed draw whatever is in that list as a dated note.
- **Rules without a database** (`src/lib/home/check-in.ts`, tested on their own, in a folder the phone apps read
  too): the day for "Next week" and "Next month", today's day in a time zone (the world's clock when she has none
  saved), the words. `src/lib/people/rhythm.ts`: the rhythm rule, with the examples above as its tests.
- **With the database** (`src/lib/people/check-ins.ts`): set, remove, the due ones for the home page, the ones for
  the people page. Setting goes through the step notes go through (`holdForNote`: she may keep a note about him,
  both accounts open, no block, held until the step is over); every read asks the same rule again
  (`haveAskedHost`). `src/lib/people/not-lately.ts` (part 3): the people of the row.
- **Home page.** `gatherHome` hands on the due reminders (part 1) and the row's people (part 3), so the website
  and the apps cannot come to differ; the apps get them through `src/lib/app-door/home.ts`.
- **Notification** (part 2): a new kind `check_in` in `phone-words.ts`, written by the helper's job from 9 in the
  morning of the day (her time zone as saved then; the world's clock when none), once for each setting, and not
  while she is in a call: the job simply leaves it for a later round. It is about the reminder's own number, never
  the customer's. Checked again before sending and when touched (`stillSo`), leading to the app's People screen
  at that person. An app installed before part 2 does not know that screen and says the notification "is no
  longer open"; real notifications are switched off, so nobody has such an app with notifications yet.
- **No explaining text** on any of these screens: no sentence about what a reminder is or why someone is on the
  row.

### Astra's read of the plan (21 December 2026, before any code)

Ten points; "sound enough to build part 1" with points 1, 3 and 4 folded in. What I took, and what not:

1. **Taken (part 1).** A "Done" or "Remove" from a page left open could delete a reminder set afresh since: each
   setting now has its own number.
2. **Taken in part (part 3).** The row can give away that a customer reported or muted her (he is the only one
   missing). A report that matters already makes a block, and a block already stops her messages, so "reported"
   is no rule of its own any more. "He switched her messages off" stays: showing him would lead her to a message
   that is refused, which gives away the same thing. That someone can be worked out by elimination is said to the
   lawyer.
3. **Taken (parts 1 and 3).** A wipe of either account deletes reminders and hidden marks, in both directions; a
   notification is about the reminder's number, not the customer's.
4. **Taken (part 1).** The home row opens his box with her notes open, not only scrolled to.
5. **Taken (part 3).** The row gets a fixed, small number of questions to the database, over the calls she
   hosted only, with its own look for a coming call; it never loads notes or whole histories.
6. **Taken (part 3).** "She cannot write to him right now" is the rule of opening a conversation (`mayWrite`),
   not the limits on how many messages; the apps show the row only while their messages are switched on.
7. **Taken (part 2).** A notification during a call is left for a later round, not dropped; the time zone is the
   one saved when the job runs.
8. **Taken (part 2).** What the plan said about apps already installed was wrong, and is put right above.
9. **Taken in part (part 3).** The rhythm rule is written so that two builders code it the same (below), with real
   gaps for every example. Not taken: dropping my addition to the 45 days. The founder read it in my report with
   "say so if you want plain 45 days" and went on; it stays, marked as mine.
10. **Taken (part 3).** A request he gave up at the card step was never sent to her and is no reason to leave
    him out. A bank dispute about a membership month cannot be tied to one call: for the first version only a
    refund request or a dispute about the last call's own payment counts.

**The rhythm rule, exact (for part 3).** Take his calls with her that happened, oldest first, each by its start
day in her time zone. A gap is the number of calendar days from one call to the next; gaps of 0 or 1 day are left
out (so calls on three days running are one call day). "Call days" are the kept gaps plus one. The limit is a
whole number of days, rounded up. He is overdue when the calendar days since his last call are MORE than the
limit: with 45 he is first shown on day 46.

### Astra's read of part 1's code (21 December 2026)

Five points, all taken: "Remove" in a box that is out of date now answers with the reminder she really has (it
used to look removed); setting and removing tell the home page it changed, so the Back button cannot bring an old
row back; a reminder that is hidden by a block cannot be removed from a page left open (it is kept, as the plan
says); a reminder can only be set about someone she has had a call with (someone who only asked has no box to
open); and the check now looks for her note's words and "Message" in the opened box. Astra found nothing in the
day rules (tried over 400 years of days and 418 time zones), the locking, the wipe or the database step.

### CodeRabbit's read of part 1 (21 December 2026)

Two points. Taken: the list of what is not built now says that part 1 writes no notification at all. Not taken as a
code change: CodeRabbit said a helper from before this part, still running after the website is live, would wipe a
deleted account and leave the reminders about it. An account is wiped 29 days after its owner deleted it, so the
old helper would have to run for a month beside the new website. The helper goes live together with the website,
as with every part; that is the rule, written here so it is not forgotten.

### Part 2 as built (21 December 2026)

As planned above. Choices made while building, all mine:

- The bell in the apps is the pencil's own round button with a bell on it, and the yellow of the rows is the
  website's (a dark yellow in the phone's dark look).
- A notification is worth sending for a day; after that it ends by itself, and the yellow row is what is left.
- A setting is marked as told even when she has no phone, so the helper looks at each setting once. If she
  installs the app later that day, she sees the yellow row and gets no notification for that one.
- While the reminder is hidden from her (a block, his account closed) nothing is written and the setting waits,
  as it does while she is in a call. "In a call" means a call of hers, as host or as customer, that is under way
  by its booked time.
- The helper tells her from 9 in the morning on the day, and at any hour on a later day (a helper that was down
  on the day tells her the next morning rather than never).
- Opened from a row or a notification, the People screen goes to that person's box and opens her notes. It does
  not open the conversation: she reads her note first, then presses "Message".
- The sentence "A reminder can only be about someone you have had a call with." is never met in the apps: the
  app's list holds only people she has had a call with.

### Astra's read of part 2's code (21 December 2026)

Six points. Five taken: a notification that is sent late (the outside service was busy) is put back for two
minutes while she is in a call, as it is not written during one; "Remove" through one person's mark with the
number of her reminder about another person removes nothing; a reading of the People list that began while a
press was on its way is no longer thrown away by the late answer (the list is read once more); while one "Done"
is on its way no row offers "Done"; the little wheel turns on the button that was pressed. Not taken: if Sam
blocks her in the seconds between the writing and the sending, and unblocks later, that one notification is lost
(the yellow row is back, which is the reminder itself). Astra found nothing wrong in the day rules, the two
helpers at once, what reaches the customer, the touch, older servers and apps, or the imports.

One point of my own, found while taking these: a notification now ends by itself a day after it was written.
Real notifications are switched off, so without that every reminder's notification would have waited, and all
of them would have arrived at once on the day notifications are switched on.

### Part 3 as built (21 December 2026)

The box is on the website's home page, between her requests and the calendar: the heading, and three people side
by side (also on a phone-sized screen), each one button with photo (or first letter), name and "Last call Nov 2"
(with the year when it is another year). A press opens her conversation with him, the way "Message" in his box
does. The small grey "×" in a person's corner takes him off and leaves her on her home page; the next person
moves up.

Changed against the plan, and why:

- **"End call now" alone no longer keeps someone off the row.** Since plan 116 the red button's "End call now, for
  both" is the ordinary way to finish a call early, so it says nothing bad about the call. Kept off are people
  with whom a call was ever ended with the earlier button "End call and report" (the rule of messages closes
  their conversation then); a report or a block made after "End call now" keeps him off by its own rule.
- **The limit of unanswered messages is not asked.** That limit is decided when she sends; someone who wrote or
  was written to in the last 30 days is off the row anyway.

My choices in the building:

- Only her 40 past customers with the most calls are looked at (the row's own order), so the page asks a fixed
  number of questions however many customers she has. If all 40 are left out for other reasons, the row is empty.
- Someone whose last call was less than 20 days ago is never read at all (the shortest limit there is, is 21).
- The row is a hint: if reading it fails, the home page is drawn without it.
- A call still to come between the two counts whoever hosts it.
- "×" writes nothing for someone who was never her customer.
- A conversation that exists but that nobody has written in changes nothing.
- Nothing is sent to anyone by any of it, and the customer's own pages contain none of it.

Checked with a new real check, `scripts/not-lately-check.ts`, on a private database with the running site and a
hidden browser.

### Astra's read of part 3's code (21 December 2026)

Six points, all taken:

1. Someone with whom an earlier call was ended with "End call and report" could be shown although their
   conversation is closed. Now any such call between the two keeps him off, not only his last.
2. Requests, kept times and proposed times are now asked in both directions (he may be a host too, and she his
   customer), as a coming call already was.
3. "×" from a page she left open could write about someone whose account had been closed or wiped since. It now
   goes through the notepad's own check, in one step with the write.
4. A kept time that is no longer open (expired) no longer keeps him off: the one rule `keptOpenAt` is asked.
5. Of each person only the 30 most recent calls are read, not his whole history.
6. On a phone-sized screen the "×" lay over the corner of the photo. The photo now stands under it.

Astra found the rhythm rule, the days, the order, blocks, reports, muting, unfollowing, refunds, disputes,
reminders and the screen reader's names right, and nothing that reaches the customer or the founder.

### CodeRabbit on parts 2 and 3

CodeRabbit was at its limit of reviews for both pull requests (#545, #547). By the standing rule I read each
change myself in its place, after Astra's read and the fixes, and merged when the checks were green.

### Part 4 as built (21 December 2026)

The same row is on the app's home screen, over the calendar as on the website: the heading and up to three people
side by side, each with photo (or initials), name and "Last call Nov 23". A touch opens her conversation with him
through the address "Message" in his box uses; the small "×" takes him off, and the screen is read again.

- The app is sent `lately` in its home answer: the title and the people, each named by the mark her People list
  names them by, never an account number. It is null when nobody is on the row and while the apps' messages are
  switched off (a touch would open a conversation); an older server sends none and an older app ignores it.
- One new step: `POST /api/app/contacts/[key]/not-lately-hide`, on the function the website's "×" calls. Like
  every step there it is only for someone who was her customer, and refused as "not found" otherwise.
- The day in "Last call Nov 23" is now held together, on the website too: in a narrow box the line breaks before
  the day ("Last call" / "Nov 23"), never inside it. Found on the simulator.
- With fewer than three people, the other places stay empty, in the app as on the website: a box keeps its width.

Checked with a new real check, `scripts/not-lately-app-check.ts` (14 checks), and looked at on the iPhone
simulator: the row, a touch that opened the conversation, and "×". Not on the Android phone.

### Astra's read of part 4's code

Four points, all in the app's row, all taken:

1. A refusal that says she may no longer be here (signed out, say) was looked at only if she was still on the home
   screen. Now it counts wherever she is by then.
2. The screen was read again for the calendar day it had when she pressed. If Maya pressed "×" and moved the
   calendar on before the answer came, the calendar jumped back. Now the newest reading is used.
3. The buttons came back before the new row was in, so Sam could be touched once more while he was leaving. Now
   they wait for the reading.
4. A sentence about one person (he can no longer be written to, say) stayed over the row after he had left it.
   Now it goes with him.

Astra found nothing wrong in what an app user can learn or change, in older and newer apps and servers together,
in what a screen reader says, or in anything reaching the customer.

### CodeRabbit on part 4

Six small points. Three taken:

- If the "×" did not go through (no connection, say) and the screen could still be read, Sam stayed on the row
  with nothing said. Now the server's sentence stands over the row while he is on it.
- The real check now also removes someone who signed up and then met an error before the check had noted them.
- A clean-up step of the real check that fails now makes the run fail.

Three not taken, and why:

- Buttons that come back a moment early when she changes the calendar day while a "×" is on its way: the worst
  that happens is a touch on a past customer that opens her conversation with him.
- A check that the website under test uses the same database as the script: no page says which database a
  website uses, and the script already stops with that question when the two differ.
- The name of someone who was both her customer and her host: the row is about him as her customer, and a
  customer is named to a host by his account name everywhere.

### A "Message" button in each box (the founder, 21 December 2026)

The founder looked at the row and asked whether each box should have a "Message" button. It has one now, under
"Last call Nov 23", on the website and in the apps, looking like the "Message" button of the People list. The
whole box is still the button, so a touch anywhere on it opens the conversation; the word says what the touch
does. In a narrow box the button takes the box's width and its word stays on one line. The apps are sent the word
with the row (`lately.button`); a server of before it sends none, and the app then draws the box without it.

### Under the calendar (the founder, 21 December 2026)

The box "Haven't called lately" stood over the calendar. The founder: it "should go below the calendar, not above
it". It now stands directly under the calendar, on the website and in the apps: her calls come first, a hint
after. The yellow row "Check in with Sam" stays on top: that is a reminder she set for that day.

## For the lawyer (written into `docs/for-the-lawyer.md` with the part it belongs to)

- Part 1 (section 106): a reminder is one more thing a host keeps about a named customer without his knowing (like
  her note). Does it need a line in the Privacy Policy, and must it be handed over or deleted when he asks for his
  data?
- Part 3: Creator Blvd now suggests to a host whom to write to. Does that make her message, or the suggestion
  itself, advertising that Creator Blvd takes part in (the UK and the EU are strict about marketing messages to
  people who did not ask for them)? Does it matter that the message is written and sent by her, to a past
  customer of hers, inside the app, and that he can switch her messages off?
- Part 3: the row is worked out from a customer's call history with her. Is that "profiling" that the Privacy
  Policy must name?
- Part 3: someone who asked for a refund, reported her or blocked her is never suggested. Is leaving people out in
  this way enough care, or is more needed for people who may not want to hear from her?
- Part 3: because she is never told why someone is missing, she could still work it out (a regular who is not on
  the row has done one of a short list of things). Is that a problem?
  (All four are in section 106 as questions 5 to 8.)

## What is not built, and why (kept up to date)

- **Real phone notifications.** Part 2 writes the notification and checks it with a stand-in for the outside service. No real phone gets it until
  phone notifications are switched on for all kinds, which waits for the founder's Apple and Google accounts
  (`enableRemoteNotifications` in `mobile/app.json`, `PHONE_NOTICES=on` on the server). Until then a reminder
  reaches her only through the yellow row when she opens Creator Blvd.
- **A line on the customer's own screen** ("You haven't talked to Maya lately"). The founder asked about it; I
  advised the host's side first, because a personal note from her is what the research found welcome, and an
  automatic line from the app is the kind of contact that put frequent buyers off. The same rhythm rule could
  drive it later.
- **Other days than "Next week" and "Next month"**, a time of day, a repeating reminder, a text on the reminder.
  Kept small on purpose; her note is the text.
- **A page "See all"** behind the row, **suggested words** for the message, and **a count of who came back**.
  The count is what tuning the rule needs; it can only be built once there are real calls to count.
- **"Offer Sam a time"** (plan 157's waiting idea) stays its own idea; its button would later stand in Sam's box
  beside "Message".
- **Each person's rhythm fitted with a statistical model over all customers** (what the study did). It needs a
  pool of real calls that does not exist yet.
