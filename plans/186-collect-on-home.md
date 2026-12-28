# Plan 186: "Collect earnings" on a host's Home page

The founder, 28 December 2026, after plan 185 took away the 24 hours between two collections. Uber and Lyft
have their cash-out button "somewhere central", so he asked for the same on a host's Home page. He was
shown pictures of each step before anything was built, and then said "Build it".

## What the founder decided, in his words

- A first picture showed a green row "Ready to collect: $94.80 ›" that led to the earnings box. He
  rejected it: "I don't like this row thing. I was thinking a direct button right there to collect …
  maybe after 'calendar'".
- "the ready to collect box should only appear after there is actually some money to be collected".
- After the amount: "(from 2 calls)" with "2 calls" clickable, to see each call for those earnings. Not a
  list inside the box: "if there are a lot of calls, it stretches out the screen vertically".
- The page that "2 calls" opens shows only those calls, so "maybe it shouldn't be called 'My calls'".
- "should we also have a confirmation for the 'Collect earnings' button like Uber and Lyft?" Yes.
- After the press, "some kind of indication … where hosts know that things were getting paid into their
  account".

## What a host sees (website)

Maya has two calls whose money is ready, $94.50 together.

1. On her Home page, right after "My calendar" and before "Last 30 days", a small box reads
   "Ready to collect: $94.50 (from 2 calls)", then "$94.25 to your Stripe account after the $0.25 payout
   fee.", then the button "Collect earnings". With nothing she can collect, the box is not there.
2. "2 calls" is a link. It opens a page headed "Ready to collect: $94.50" that lists the two calls: when
   each started, who it was with, her share, and "Details" for the call's own page. "All my calls" at the
   bottom leads to the whole list. Nothing is collected on that page.
3. She presses "Collect earnings". The button turns into "Collect $94.25?" with "Yes, collect" and
   "Cancel", inside the box. Nothing has been collected yet. "Cancel" puts the button back.
4. She presses "Yes, collect". She is on her Home page again, and where the box was a green line reads
   "$94.25 sent to your Stripe payout account", and under it "After the $0.25 payout fee. Stripe then pays
   your bank."

The earnings box on her Hosting page ("Getting paid", "My earnings") asks the same question now, so both
places behave alike. Until now the website collected on the first press; only the phone apps asked.

## How it is built

- `src/app/home-collect.tsx` (`HomeCollect`): the box on Home. It reads her payout settings (never writes
  them), her ready earnings and what a press would do (`previewOfCollection`, the earnings box's own
  reading). It draws itself only when a press would be accepted: something is ready, more than the payout
  fee, her payout account is ready, and no dispute message is waiting. The Home page does not wait for it
  (`Suspense`).
- `src/app/host/collect-form.tsx` (`CollectForm`): the sentence of what a press would do and the button,
  moved out of the earnings box so that both boxes draw the same form, for every kind of host (paid in
  her own name, abroad, earnings in two places after a move).
- `src/app/host/collect-button.tsx` (`CollectButton`): the first press shows the question; only
  "Yes, collect" sends the form. "Yes, collect" cannot be pressed in the first half second, so a double
  tap is not a collection, and it cannot be pressed twice while the press is on its way.
- `src/app/host/actions.ts` (`collectEarningsAction`): a press from Home that was accepted goes back to
  Home (`/?collected=<number>`). A press that was refused, or whose outcome is not known, leads to the
  earnings box as always.
- `src/app/host/ready/page.tsx`: the page of what is ready. What has no call of its own (a tip, a
  contribution, a membership month, added time) is named as the earnings box names it
  (`src/app/host/earning-what.tsx`, moved out of the earnings box).
- `src/lib/payments/ready-link.ts` (`readyLinked`): cuts the earnings box's own sentence around what the
  money is from, so that "2 calls" can be a link in any language.
- Words: the area "earnings-web" (`earnings-web-words.ts`), website only: "Collect {amount}?",
  "Yes, collect", "Cancel", the two lines after a collection, "My earnings", "My share", "All my calls".
- Real check: `scripts/home-collect-check.ts` (a hidden Chrome on the running app; with `--payouts` it
  collects real test money through Stripe's test area).

## The phone apps (the second change)

The same on the apps' home screen, right after her calendar and before "Last 30 days":

- The box: "Ready to collect: $94.50 (from 2 calls)", what a press would send, "Collect earnings". Only
  while a press would be taken. `mobile/src/home/collect.tsx`, asked for by `mobile/src/home/use-collect.ts`
  when the home screen comes to the front (its own question, as her numbers are: the screen does not
  wait for it). It asks for the answer of "My earnings", so the box and that screen always agree.
- "2 calls" opens a new screen, `mobile/src/app/hosting/ready.tsx`, headed "Ready to collect: $94.50":
  each call with its time and her share, and the way to the call's own screen; "My calls" at the bottom.
- A press asks the website's question, in the box: "Collect $94.25?", "Yes, collect", "Cancel". The
  apps' screen "My earnings" asks the same now (it said "Are you sure?", "Yes: Collect earnings", "Not
  now"). The three sentences moved from the website's own words to the ones both read (the area
  "earnings-terms").
- After "Yes, collect", where the box was: "$94.25 sent to your Stripe payout account, after the $0.25
  payout fee.", with the way to "My earnings".

The server (`src/lib/app-door/earnings.ts`) sends two new parts with the earnings answer: the ready
sentence cut around what it is from (`readyFrom`), and the lines of what is ready (`readyLines`, written
by `readyShown` in `earnings-shown.ts`). A press from the home screen says so (`from: "home"`) and is
answered with what the collection did. An app from before reads none of it; a server from before sends
none of it, and the home screen then has no box.

As everywhere in the apps, a tip or a contribution is never named: such money is one line, "Other
earnings", with its amount alone. No person is named on the list either (a host's earnings in the apps
name nobody); the call's own screen says who it was with.

Looked at on the iPhone simulator against a private database: the box, the list, a call's screen from
it, the question, "Cancel", and a real collection of test money through Stripe's test area.

## The builder's own choices (not the founder's words)

- The wording "Collect $94.25?", "Yes, collect", "Cancel" (shown to him in the pictures).
- The amount in the question is what she gets, to the cent. Where that is only known as "about" (a host
  paid in her own name whose amount Stripe converts), the question is the apps' "Are you sure?".
- The green line is drawn only for a collection that was sent whole. One that was sent in part, is still
  being checked or was not sent is said in the earnings box's own sentences, in a plain box, with a link
  "My earnings".
- A collection paid from her own Stripe account is said, in the green box, as the earnings box says it.
- The page of what is ready lists everything that is ready, not only calls, so that its rows add up to
  its heading. The link's words are the whole "from" part ("2 calls and 1 tip").
- The column is headed "My share" (the pictures still said "Payment", and he was told).
- The line about the fee reads "payout fee": the fee was renamed on the same day by another change
  (#747). The pictures still said "collection charge".
- The half second before "Yes, collect" can be pressed.
- In the apps: the list names no person, the notice after a press has a link "My earnings", and the apps
  show no green box (the app's ordinary notice).
- In the apps "Yes, collect" has the website's half-second wait too, and while fresh numbers are on their
  way no button can be pressed (both found by Astra). The box and "My earnings" draw the same buttons
  (`mobile/src/hosting/collect-buttons.tsx`).
- A press counts only for the host the form was drawn for (`src/lib/payments/press-mark.ts`): a form left
  open in one tab collects nothing for someone else who signed in in another (found by Astra).
- Home says what a collection did for ten minutes; after that the same address shows nothing. A payment
  her bank sent back never gets the green line (both found by Astra).
- The box is for everyone with a host profile, also a paused host with nothing on her calendar.

## What is not built, and why

- **Refusing a press when the amount changed since the page was drawn** (Astra's point). For US dollars a
  press collects what is ready at that moment, as the earnings box always did; the line afterwards says
  what was really sent. For payments in her own money the exact figures already go back with the press
  and it takes those or none (`seen`).
- **Asking Stripe on every look at Home whether her payout account is ready** (Astra's point). Home
  goes by what was last written down: her Hosting page asks Stripe and writes it down, and Home reads
  itself again every few seconds, which would be a question to Stripe each time. A press that is
  refused leads to the earnings box, which says why.
- **A fix for the exact amount of a host paid in her own money when Stripe cannot be asked** (Astra's
  point). The question repeats the figure of the sentence above it, which the earnings box already said;
  the line afterwards says what was really paid.
- **An own sentence for a press on the apps' home screen whose outcome nobody can say** (Astra's point).
  The rare sentence still says 'Look at the time of "My last collection" below'; on the home screen the
  link "My earnings" stands right under it.
- **The box for a host who cannot collect** (too little, payout account not ready, a dispute message
  waiting). Home shows nothing; the earnings box keeps its sentence that says why.
- **A page for the box's question without scripts.** With scripts switched off in the browser the button
  does nothing; the whole site needs them.
- **Translations.** The new sentences are English until the founder says "translate".
- **For the lawyer:** nothing new. The fee is said before the press, and the press is now asked twice.
