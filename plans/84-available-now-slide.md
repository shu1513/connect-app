# Plan 84: "Available now" is a slide, with no time to choose

**Status:** written 5 December 2026. The founder asked for it that day and said to build it.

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
   her 2 minutes, "Available now" is switched off, in the same step. Anyone else still waiting
   for her is told at once that she is no longer available; nothing was held or charged. She can
   slide it on again whenever she likes. A host who does not want one call presses "Decline",
   which leaves her on.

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

## What stays as it is

- 2 minutes to answer; the call starts a minute after she accepts; accepting switches her off.
- Closing or leaving the page, or leaving the app, switches her off at once; 15 seconds of
  silence does the same when the page could not say goodbye.
- Only the tab or phone that switched it on keeps it alive; any other can switch it off.
- A customer can ask the same host at most 3 times in 24 hours and 10 times a day in all, and
  has to wait 15 minutes after a "Decline". "Decline and block" ends it for good.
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

## What is not built, and why (kept up to date)

- **A 15-minute wait after an unanswered request.** Today that wait follows only a "Decline".
  The founder asked what stops a customer from asking again and again; the answer given was the
  cap of 3 requests to one host in 24 hours, plus decision 2 (an ignored request switches the
  host off, so there is nobody to ask). The founder was told the 15 minutes could be added there
  too and has not asked for it.
- **Staying on while the phone is locked** (plan 45, part 11, the second step of its decision 1)
  is not built and not touched. When it is, its "until its time is up" rule needs a new end,
  since there is no time any more; decision 2 here is already the rule that part wanted.
