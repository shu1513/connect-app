# Plan 160: told when she is "Available now", in the hours I marked

**The founder said "Go, as recommended" on 21 December 2026**: choices A to E as recommended. Part 1 (server
and website) is built; part 2 (phone apps) follows.

The founder, 21 December 2026, from a line of the brainstorm behind plan 157 ("a bell on her page: a follower
chooses to get a phone notice when she is available now"):

> "that could apply to people who say notify me when the host is available between these hours? so if the host is
> ever 'online now' during those hours, the customer can get a notification (but no email, just phone or web)
> during that time. maybe a pop on the customer's screen just like the reminder pop up on top of the host's
> screen."

## What it does

Sam is a customer. Maya is a host. On Maya's page Sam has pressed "Notify me" and marked weekday evenings, 6 PM
to 9 PM (plans 149 and 150). Today that tells him one thing: when a time he could **book** opens inside those
hours. It says nothing when Maya switches on "Available now" (plan 149 left that out on purpose).

This plan adds the second thing. One Tuesday at 7 PM Maya switches on "Available now". About a minute later:

1. **On Sam's home page**, website and apps, a row stands on top: Maya's photo and "Maya Chen is available now".
   A press opens her page, where "Call now" is. No other word, no button of its own.
2. **On Sam's phone**, a notification. Touching it opens her page in the app.
3. **No email, and no message "From Creator Blvd"** in his messages. (The founder: no email. No message is my
   choice: a message would still stand there tomorrow, when it is no longer true.)

If Maya switches on at 2 PM, outside his hours, Sam hears nothing. If she is still on at 6 PM, when his hours
begin, he is told then.

## The rules

1. **Who is told.** Only someone who marked hours for that host himself, and only while "now" is inside one of
   his hours, on the clock his marks are in. Following her is not enough, and plan 31's switched-off "available
   now" emails to followers stay off and are not touched.
2. **Only when "Call now" would really be there for him.** She is offered as available now by the one rule the
   Following list already asks (`instantOffer`: her page is open, she is not paused, not in a call, nothing booked
   in the next minutes, her line of callers is not full), and he is someone "Notify me" would tell at all: the
   looks plan 149 already makes (his account is not paused, no block between the two, he owes nothing for a
   call, no request of his waits for her answer, her ID rule). And the looks a request for a call now makes of
   him: he has no other request for a call now waiting, she did not just say no to him (the 15 minutes after a
   "no"), no call of his own is under way or about to start; and he may make a new payment (no bank dispute of
   his is open). So the row does not lead to a refusal, but for the rare limits listed under "Astra's read of
   part 1".
3. **The phone notification waits a minute**, the row does not. The row is drawn from what is true at that
   moment, so it comes and goes with her switch. The notification is written at the look (every minute, and only
   for hosts who are available now, who are few) and held for one minute; before it goes it is looked at again,
   and it goes only if she is still on in the same stretch. A host who switched on by mistake and off again
   notifies nobody. An hour of his that begins while she is already on is found by the same look.
4. **How often.** At most one phone notification about one host in 24 hours. A host who switches on and off all
   evening does not pester him. This count is apart from the one message a day about bookable times.
5. **The row is not counted.** It stands whenever rule 1 and rule 2 hold, also on the second evening running, and
   goes by itself when she switches off, is taken by a call, or his hour ends. It has no "Done": nothing waits
   for him. **It has an "×" since 24 December 2026** (see "The row's arrow and its "×"" below): he puts the row
   away, and it is back when she switches on again.
6. **A notification that is no longer true is not sent**: it is looked at again before it goes (she is still
   available for him, now is still inside one of his hours), and it runs out at the end of his marked hours. One
   that was delivered and is touched late still opens her page as it is then, the way a touched "new message"
   still opens its conversation; the looks at his account, a block and whether he may open her page stay.
7. **It ends as "Notify me" ends**: when he books a call with her, or stops it. Nothing new to switch off.
8. **Nothing for Maya changes.** She is not told who was told, and her calendar's numbers stay as they are.
9. **The switches.** Nothing of this happens while "Notify me" is switched off (`timeWaitsOff`) or requests for
   calls are switched off (`requestsOff`); in the apps, row and notification also follow the apps' own
   "Available now" switch (`appAvailableNow`).

## The founder's choices (each with what I would do)

- **A. What the phone says.** Every notification of ours names nobody on a locked screen (plan 45 part 12,
  decision 4): it would read "A host you asked about is available now." I would keep that rule here. The other
  way is "Maya Chen is available now", which is more useful and shows on a locked phone whom he calls.
- **B. The website when it is closed.** The website cannot alert a closed browser today. That is a piece of its
  own (the browser asks "Allow notifications?", and iPhones only allow it for a site saved to the home screen).
  I would leave it out: on the website he sees the row when he has Creator Blvd open.
- **C. Phone notifications are still switched off** in the apps (`enableRemoteNotifications` is `false`). Until
  they are switched on, the row is all he gets. This plan does not switch them on.
- **D. Once a day per host** (rule 4), and **the one-minute wait** (rule 3).
- **E. The row on the home page only**, not as a pop-up over whatever screen he is on.

## Parts

1. **Server and website.** The rule as plain logic with tests; the look every minute; the new kind of phone
   notification with its two looks; the row on the website's home page; a check script on a private database;
   the lawyer file; pictures for the founder.
2. **Phone apps.** The row on the home screen and the touched notification, walked on the iPhone simulator and
   the Android test phone. The apps show it only while their own "Available now" switch is on.

Each part: build, Astra reads the code, fix, pull request, merge when green, real check again after review edits.

## How it would be built

- **No new table and no new column** (the plan first asked for one column, "when he was last notified"). The
  notifications themselves are the record: one that reached him, or is on its way, in the last 24 hours counts;
  one that was dropped before it went (she switched off inside the minute) does not, so the next real stretch
  still tells him.
- **The rule** in `src/lib/waits/rules.ts` beside `lookAt`: from "is she available now for him", "is now inside a
  mark" (`markAt`), "when was he last notified" and "is he in a call", whether to notify.
- **The look** in `src/lib/waits/waits.ts`: a round of its own over the waits of hosts who are available now,
  using `openFor`'s looks at the person (not its open times), `instantOffer` once for each host, and the looks
  of a request for a call now (`src/lib/booking/bookings.ts`); it writes the notification with `queueNotice`
  under a key of the wait and her availability period, with `notBefore` a minute on and `expiresAt` at the end
  of his run of marked hours, so one period never makes two.
- **The notification**: a new kind in `src/lib/notifications/phone-words.ts`, a `stillSo` look and a touched
  look in `phone-notices.ts` (she is still available now for him; leads to `/h/{handle}`).
- **The row**: `gatherHome` in `src/lib/home/gather.ts` hands the home page the hosts for whom rules 1 and 2
  hold now; drawn in `src/app/page.tsx` and sent to the apps through `src/lib/app-door/home.ts`. The home page
  already refreshes itself.
- **Words** in one place, shared by website and apps: "{name} is available now".

## What part 1 built (21 December 2026)

- **The one question** "could he call her now, inside his hours" is `mayCallNow` in `src/lib/waits/waits.ts`:
  his marked hour (`markedNow`), no block or pause, nothing owed, no request of his waiting for her, her ID
  rule, nothing of his own running or starting in the next minutes, and the limits of a request for a call now.
  Those limits were pulled out of `checkMayAskNow` into `askNowRefusal` (`src/lib/booking/bookings.ts`), so
  the request and this feature ask the very same question; nothing about a request changed.
- **The row**: `availableNowFor` (asked by `gatherHome`), drawn on top of the website's home page, over a
  host's due reminders, as a light green row with her photo that is one link to her page. The page already asks
  again every minute.
- **The round**: `runNowRound`, every minute, from the helper (`worker/closer.ts`), only for hosts whose
  calendar says "available". Not for someone with no phone signed in.
- **The notification**: the kind `host_available`, "A host you asked about is available now." It is about the
  host (`aboutId`) and the stretch she is available in (`variant`), keyed by both, held a minute
  (`notBefore`), and runs out at the end of his run of marked hours (`markedUntil`, which asks his clock a
  quarter of an hour at a time, so half-hour zones and the nights a clock is moved come out right). Before it
  goes: `nowNoticeStillSo`. Touched: `hostHandleForNow`, which opens her page for as long as he may open it,
  also after she switched off or he stopped waiting.
- **The check**: `scripts/available-now-in-hours-check.ts` (45 looks, on a private database). Also run:
  `time-waits-check` and `app-now-check`. Not run: `now-check`, which needs a host with a real Stripe test
  payout account.
- **Pictures** of the website's row were taken with a hidden browser and sent to the founder.

## What part 2 built (21 December 2026)

- **The apps' home answer** carries `nowForYou` (`src/lib/app-door/home.ts`, `types.ts`): for each such host her
  name, her page, her photo or none, and the row's words, which are the website's (`WAIT_WORDS.availableNow`).
  Empty while "available now" is switched off for the apps. A server from before it sends none; an app from
  before it does not read it.
- **The row** on the app's home screen (`mobile/src/home/available-for-you.tsx`): light green, her photo and
  "Maya Chen is available now", all of it one touch to her page, where "Call now" is. It stands where the
  website has it, over a host's due reminders, and comes and goes when the screen asks again.
- **The touched notification** needed nothing new: it already leads to her page (`{ screen: "host" }`).
- **Checked**: the app's own tests (the validator takes the rows whole, and a broken one not at all),
  `scripts/app-home-check.ts`, section 13, against a running website (no row, one row with exactly its four
  parts, the same row on the website, none while the apps' switch is off, none when she blocked him, gone when
  she switches off), and a look on the iPhone simulator and the Android test phone.
- A real phone notification was not sent: they are still switched off in the apps (choice C).
- Read by Astra (two points, both taken): the app takes a row only with a handle its host screen can open, and
  the check removes its test ID check even when a step before it fails.

## The row's arrow and its "×" (24 December 2026)

The founder, looking at the row: "is this clickable that takes to the booking page of Zoe? also no way to close
it. should we have a "x"? you decide". My decision: yes to both.

- **A small arrow "›"** at the end of the row, as on every row that is pressed whole. The row already led to her
  page; nothing said so.
- **An "×"** beside it. Sam presses it and the row "Zoe Hart is available now" is gone. It stays away for as long
  as Zoe stays switched on. When she switches off and on again, the row is back. Only the row is put away: his
  marked hours stay, and so do his phone notifications. Zoe is told nothing.
- **How it is kept.** One new field on his marked hours for that host (`time_waits.now_hidden_period`): the
  stretch of her "Available now" (`host_calendars.available_period`) he put away. The row is left out only while
  that is the stretch she is in (`availableNowFor`). Nothing to clean up: a new stretch has a new mark.
- **Website:** a small form beside the link (`hideAvailableNowAction`), never inside it. **Apps:**
  `POST /api/app/hosts/[handle]/wait/hide-now`, the same answer whatever there was to put away; the app is sent the
  button's name (`nowForYou[].hide`) and draws no "×" for a server from before it.
- **Checked** by `available-now-in-hours-check` (the rule) and section 13 of `app-home-check` (website and app).

## Astra's read of part 1 (GPT-6.3 Astra, 21 December 2026; eight points)

Taken:

1. Someone who may make no new payment (an open bank dispute) is not told about a call that is paid for, and
   someone without a passed ID check not about one that is not: both requests would have been refused.
5. A notification that was dropped before it went (she switched off inside the minute, he was in a call just
   then, his hour ended) no longer silences the whole stretch: it is written again once it is true again, under
   a key of its own, at most three times in one stretch.
6. The minute it is held is counted from the moment it is written, not from the start of the round, and it is
   not written when his hours end before the minute is over.
8. The home page asks the whole question only about a host whose page said "still here" in the last seconds
   (the helper's round does the same).

Not taken, and why:

2. The ordinary limits on requests (ten waiting in all, a daily number with one host, a host with a hundred
   waiting): someone at one of those still gets the row, and the button then says why. They are limits against
   misuse that an ordinary customer never meets, and sharing them would mean taking apart the check every
   booked request goes through.
3. A call that is not paid for and whose every length is too long for his next call: no real host is without a
   price, so this path exists for tests only.
4. The 24 hours are counted from when a notification was written, not from when it reached the phone: the two
   can be minutes apart.
7. Two helpers at once would both count one notification; only one is written. The count is a number for the
   check script.

## Astra's check of the plan (GPT-6.3 Astra, 21 December 2026; eight points)

Taken, and written into the rules above:

1. "Available now" is asked of `instantOffer`, as the Following list does, not of the bare switch (rule 2).
2. The one-minute wait had nothing reliable to count from (the follower emails' time is empty while they are
   off): it is the notification's own `notBefore`, with a second look at her availability period (rule 3).
3. The switches are asked by name (rule 9).
4. Someone who could not call her anyway is not told: another request of his waiting, the 15 minutes after her
   "no", a call of his own about to start (rule 2).
5. A touched notification would have been refused once it was stale: it gets the way of "new message" (rule 6).
7. The hour is looked at again when the notification goes, and it runs out with his marked hours (rule 6).
   Time zones and daylight saving are fine with `markAt` on the clock his marks are in.

Known and left as it is:

6. Stopping "Notify me" and asking again starts the 24 hours afresh, as in plan 149. And someone with no phone
   registered gets no notification written at all: the row is what he has.
8. What a locked screen, a block and other waiting people could give away: fine with choice A.

## For the lawyer (written into `docs/for-the-lawyer.md` with part 1)

- He asked for it himself, per host and per hour, and it stops when he books or presses "Stop". It is not an
  email. Is a phone notification "she is available now" still an advertisement that needs its own consent or its
  own way to stop, in the countries hosts and customers are in?
- The Privacy Policy says what the marked hours are used for (section 93). Does "and to tell you when she is
  available now in those hours" need its own sentence there?

## What is not built, and why (kept up to date)

- **An email.** The founder's decision.
- **A message "From Creator Blvd".** It would outlive the moment (my choice).
- **A browser alert for the closed website.** Choice B.
- **Switching phone notifications on.** A step of its own, with the app stores' set-up.
- **Telling followers who marked no hours.** That is plan 31, which the founder keeps switched off.
- **A second set of hours "only for available now".** He marks once; both kinds of news use the same hours.
- **Telling Maya how many people will be told when she switches on.** It could nudge her to switch on in those
  hours. Left out of a first version; say if it is wanted.
- **A pop-up over every screen.** Choice E.
- **An "×" that also stops the phone notification, or that lasts longer than her stretch.** The "×" clears the
  row he is looking at; "Stop" on her page is the way to end all of it (my choice, 24 December 2026).
