# Plan 84: "Available now" is a slide, with no time to choose

**Status:** built 5 December 2026. The founder asked for it that day and said to build it.

## For the founder: what this is

Until now a host who wanted calls right away pressed one of three buttons: "Available for 30
minutes", "1 hour" or "2 hours". The time she picked did little, because "Available now" already
switched off the moment she closed the page, left the app, or pressed "off".

Now there is one slide. Anna slides it on and she is available. She slides it off, closes the
page or leaves the app, and she is not. Nothing to choose, no clock running out.

## The founder's words (5 December 2026)

"why not just have a toggle (slide) button where a host becomes available now by clicking on it
and it would slide and then when the host doesn't want to be available, the host just slides it
off or turns off the app by closing the browser or closing the app."

The founder was then told the two things the time choice did (see decisions 2 and 3), and the
safety net proposed in decision 2, and answered: "you can build the plan".

## Decisions

1. **A slide, no time (the founder's).** On the website's "Available now" page and on the same
   screen in both phone apps, one slide switches it on and off. It stays on until she slides it
   off, her page or app goes (as today), she accepts a call (as today), or decision 2 happens.

2. **The first request she does not answer slides her off (the builder's, told to the founder
   before building).** The old time limit was also the safety net for a forgotten tab: Anna leaves
   the page open on her computer and walks away, and the page keeps saying "still here". With no
   time limit she would stay "available" all day, and customer after customer would wait two
   minutes for nothing. So: when a request for a call now runs out because she did not answer in
   her 2 minutes, "Available now" is switched off, in the same step. ("Runs out" is the moment
   the always-on helper ends the request, a few seconds after the 2 minutes are up, as it always
   was.) Anyone else still waiting for her is told at once that she is no longer available;
   nothing was held or charged. She can slide it on again whenever she likes. A host who does not
   want one call presses "Decline", which leaves her on. The app cannot tell a host who ignores a
   request from one who has walked away, so silence counts as away.

3. **The call lengths offered no longer depend on an end time (the builder's).** Before, a
   customer was only offered a call that would be over before the host's chosen time ran out.
   Now every length of hers is offered that fits before her next commitment (a booked call, as
   host or as customer, with her break), as before.

4. **She is told why it went off (the builder's).** When her own "Available now" ends without
   her sliding it off, the page says so in one sentence that names the ways it happens (a
   request not answered in time, the connection dropping, the page hidden or the app left,
   switched off somewhere else). The phone apps already said such a sentence; the website's page
   now does too. No separate reason is stored for each case: one sentence covers them.

5. **The email to followers (the builder's).** It said "can take a call right away, until about
   3:00". There is no end time any more, so it says "can take a call right away". An email that
   could not be sent within 30 minutes is dropped (before: at the end of the host's time).

6. **Nothing changes in the database (the builder's).** The host's row has a column "available
   until". It stays, and still means "on" (a date) or "off" (empty), so every place that asks "is
   she available?" (her page, search, the Following list, the emails, accepting a request) reads
   it as before. While she is on it holds a date far ahead (the year 9999), under one name in the
   code (`NO_END`). No new column and no migration.

7. **A page that was open when this goes live keeps working (the builder's).** Such a page still
   sends "30 minutes" or "off" in the old form. The server reads any number of minutes as "on"
   and the old "off" as "off".

8. **The 15-minute wait also follows a request she did not answer (the founder's, 5 December
   2026: "I think the 15 minute wait should also apply after an ignore request").** Ben asks
   Anna for a call now and she does not answer in her 2 minutes. Ben cannot ask her again for 15
   minutes, the same as after a "Decline". He is told: "This host did not answer your last
   request. You can ask again 15 minutes after it ended." Only his own unanswered request
   counts: someone who was waiting too, and lost her place because Anna was slid off, can ask
   again as soon as Anna is back.

9. **A call of hers starting slides her off, and it stays off (the founder's, 5 December 2026:
   "the 'online now' shouldn't automatically turn on. make the app match the website
   always").** Anna slides it on, and five minutes later her booked call starts. On the website
   she was switched off anyway, because going to the call leaves the page. The phone app stays
   open, so there the slide stayed on underneath and she showed as available again after the
   call. Now the server does it, the same for both: at the first "still here" after a call of
   hers has started (booked or not, as host or as customer), "Available now" is switched off,
   and after the call she slides it on again herself. The sentence of decision 4 names this way
   too ("when a call of yours starts").

10. **A new host's calendar starts with calls from 15 minutes, not 30 (the founder's, 5 December
   2026: "I think shortest can be 15 minutes instead of 30").** The app fills in "shortest call"
   and "longest call" for a new host until she chooses her own; that was 30 minutes to 2 hours
   and is now 15 minutes to 2 hours. A host who already has a calendar keeps what she has. A
   customer is still shown 30 minutes first.

## What stays as it is

- 2 minutes to answer; the call starts a minute after she accepts; accepting switches her off.
- Closing or leaving the page, or leaving the app, switches her off at once; 15 seconds of
  silence does the same when the page could not say goodbye.
- Only the tab or phone that switched it on keeps it alive; any other can switch it off.
- A customer can ask the same host at most 3 times in 24 hours and 10 times a day in all, and
  has to wait 15 minutes after a "Decline" (and now after an unanswered request, decision 8).
  "Decline and block" ends it for good.
- A call now is only offered when it would be over, with her break, before her next booked call.
  Anna has a booked call at 2:00: at 1:30 a 15-minute call is offered and a 30-minute one is
  not; from about 1:47 none is, and her page does not show "Available now". So no call now is
  cut short for a booked call. More time during a call is only offered as far as it fits.
- Who may switch on: an approved page, payouts set up, the identity check passed, no call under
  way.

## What gets built

**The rules (`src/lib/booking/now-rules.ts`, `now.ts`, `bookings.ts`):**
- `setAvailableNow` takes `on: true | false` in place of minutes. The three durations go.
- `fittingLengths` and `instantOffer` lose the end time.
- `endUnanswered`: where a request for a call now runs out unanswered and belongs to the period
  that is running, the host's row is cleared in the same step, under the calendar lock it
  already holds, and her other waiting requests for a call now end as "the host is no longer
  available".

**The website (`src/app/host/now/`, `/api/host/now`):** the slide (a button that says to screen
readers that it is a switch, on or off), the greyed slide for a host who has not passed the
identity check, no countdown, and the sentence of decision 4.

**The phone apps (`src/lib/app-door/now.ts`, `types.ts`, `/api/app/now/on`, `mobile/src/app/now.tsx`,
`mobile/src/lib/now.tsx`, `now-rules.ts`):** the phone's own switch in place of the three
buttons and the "off" button; "Until 3:00" goes.

**The words (`now-words.ts`), the follower email (`src/lib/follows/emails.ts`).**

## How it is tried

- Unit tests: the rules, the words, the app's reading of the answer.
- `scripts/now-check.ts` and `scripts/app-now-check.ts`, brought up to date, with new checks: on
  without a time; every length offered; an unanswered request switches her off and ends the
  other request waiting for her; a declined request leaves her on; a request left over from an
  earlier period that runs out does not switch a newer period off; the old form of "on" and
  "off" is still understood.
- The other check scripts that switch "Available now" on, run again.
- The website's page in a browser, at computer and phone width.
- The app's bundle (`npx expo export`), and the screen on a phone if one can be started.

## Astra's check of the plan (5 December 2026, gpt-6.2-astra, effort high)

Five points. What was done with each:

1. *Say when exactly an unanswered request switches her off.* Taken: decision 2 now says it is
   the moment the helper ends the request. The step is done under the host's calendar lock, and
   only when it really ended a request of the period that is running, so an acceptance that got
   there first, or a quick off-and-on, is left alone. Astra found no way to a double booking or
   a wrong hold.
2. *A page open at the moment this goes live would switch her on without end when she presses
   "30 minutes".* Not taken. Such a page shows "You are available now" with no countdown (the
   server no longer sends an end time), and closing it switches her off as always. Keeping the
   old time limits alive for those few pages would mean keeping all the code this plan removes.
3. *Phone apps already installed would not understand the new answer.* Not needed today: the
   apps are in no store, they run only on the test phone and the simulators, built from this
   same code. If an app is ever released before a change like this, the "oldest app version"
   setting on the founders' page is the tool for it.
4. *Update the check scripts, not only run them.* Taken (the follower email's check, and every
   script that switches "Available now" on).
5. *Three small facts in the wording.* The website's sentence keeps "when this page stays
   hidden for a few minutes", which is what the page already told hosts: a hidden tab is slowed
   down by the browser and stops saying "still here".

## Astra's check of the code (5 December 2026, gpt-6.2-astra, effort high)

Two points, both taken:

1. *The "it has switched off" sentence could show after she slid it off herself.* The page asks
   the server every few seconds. A look that came back in the moment between her press and the
   server's answer to it saw "off" and showed the sentence; if that answer got lost, it stayed.
   Now the page remembers that she has just slid it off here, and says nothing then.
2. *The line under the slide said her page shows "Available now" "until you slide it off".*
   Closing the page or missing a request ends it too, so those words are gone.

Astra found the rest sound: the calendar lock and the period keep a newer period safe, ending a
waiting request holds and charges nothing, the website's slide has a name, a state and works
from the keyboard, the phone's switch settles on what the server says and cannot send twice,
and nothing left in the code uses the removed times or shows the far date.

## CodeRabbit's review (5 December 2026)

Three small points:

1. *After a "slide off" that never reached the server, a later switch-off was not announced.*
   Taken: once the page sees that she is still on, a later "off" is news again.
2. *The search for "who is available now" reads every row that is switched on, also rows left
   behind by a page that went without saying goodbye; with no end time these pile up.* Taken:
   the search now asks the database only for rows whose page said "still here" a moment ago.
   Who is shown does not change.
3. *A host who is on at the moment this goes live still has her old end time and is switched
   off then.* Not taken: her page was opened before the change and shows a countdown to that
   very time, so this is what she expects. The next time she slides it on, there is no end.

## Astra's check of the two added rules and CodeRabbit's fixes (5 December 2026)

CodeRabbit allows one review an hour and had none left, so Astra read this part in its place.
It found the two rules sound (decisions 8 and 9) and one small point in the page, taken: a look
at the server that began before her "slide off" was over can no longer undo the page's memory
of that press.

## What is not built, and why (kept up to date)

- **Call now with no length chosen, charged by the minute until someone hangs up.** The founder
  raised it on 5 December 2026 while this was being built. Today a customer picks a length, and
  that length is only the most they can pay: after the call they pay for the minutes both were
  in it, and near the end they can ask for more time. The length is there because the bank
  needs an amount to hold before the call starts, and because it keeps a call now from running
  into the host's next booked call. A call with no end would need the app to hold a first
  amount and then more and more in the background, and a new rule for a booked call coming up.
  The founder was given both ways and has not chosen; nothing of it is built.

- **A line in the call that says "your next call is at 2:00".** The founder asked whether the
  host sees this. She does not need it for the call to end in time (see "What stays"); it was
  offered and not asked for.
- **Staying on while the phone is locked** (plan 45, part 11, the second step of its decision 1)
  is not built and not touched. When it is, its "until its time is up" rule needs a new end,
  since there is no time any more; decision 2 here is already the rule that part wanted.
