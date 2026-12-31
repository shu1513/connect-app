# Plan 194: a card says the price of a real call, and a host types her price per hour

**Built so far: part 1 (a host's card), part 3 ("Call lengths I offer"), part 2 (the host types her price per hour), part 4 (memberships), part 5 (a call that starts right now) and part 6 (a booked call's page and a receipt): the whole plan.** The founder said "build it" on 30 December 2026: piece by piece, in the
build flow, the whole plan. It was written that day, after he looked at pictures of the real screens with the new
wordings laid over them.

## Why

Everywhere in the app a host's price is counted "per 15 minutes". The founder asked two things:

1. Do people read "per 15 minutes" as "calls can only be 15 minutes long"?
2. Most people know an hourly rate. Would a price per hour, with the price per minute beside it, be better?

Two made-up hosts are used below. **Maya** charges $25.00 per 15 minutes and offers 15 minutes, 30 minutes and
1 hour. **Leo** charges $40.00 per 15 minutes and offers 30 minutes and 1 hour. He has no 15-minute call.

What was found:

- **When a customer books, nothing is wrong.** The host's page shows each call length with its own price
  ("30 minutes … $80.00"), and the booking page says "$80.00 for 30 minutes".
- **A host's card is wrong for Leo.** In search and on Home his card says "$40.00 per 15 minutes". That is a
  call he does not sell.
- **The host's own price box asks an odd question.** Maya has to work out what she charges for 15 minutes. She
  thinks "I charge $100 an hour".

## What the founder decided (30 December 2026)

- **A host's card:** "definitely C", the cheapest price and the shortest time she really offers. His words:
  "$25.00 per 15 minutes" "forces an artificial 15 minutes call which may not exist".
- **The hourly price, with the price per minute, is for the host**, where she sets her price. Customers do not
  read an hourly price: "$160.00 per hour" looks dear next to "$80.00 for 30 minutes", although it is the same
  price.
- **The booking page stays as it is.**
- **The host's call lengths.** He asked whether the heading should be "Call lengths I offer" and whether the word
  "minutes" should stand beside each number. The builder answered yes to both, he saw the picture, and then
  asked for this plan. So both are in part 3.

Astra was asked once, before the pictures, and came to the same split on its own: hosts set an hourly price,
customers read the price of a call they can really buy. It would write "From $25" on a card. The word "From" is
left out, as the founder left "at most" out of the booking page on 13 December.

## The founder's answers (30 December 2026, after a second set of pictures)

The plan first asked him three things. He answered from pictures.

1. **The fee sentence under the price box** is worked out for a 1-hour call: "If a 1-hour call costs $100.00, you
   get $94.80: …". ("go with your pick, the 1 hour call". He was shown that the 30 cents per call weigh less on an
   hour: Maya keeps 94.8% of a 1-hour call and 93.9% of a 15-minute call.)
2. **What a member reads in an invitation.** He does not want "Your member price is $7.50 per 15 minutes. Maya's
   regular price is $25.00 per 15 minutes, so the same time would cost $200.00 the ordinary way.": "this is
   ridiculously long. If there is a discount, we just say what percentage of discount it is." And the heading:
   "instead of '$60 a month for 2 hours of calls', how about '$60 a month for 2 hours of call time'". A little later
   he changed that: "actually 'talk time' is better than 'call time'", so "$60.00 a month for 2 hours of talk time
   with Maya". See part 4.
3. **A call that starts right now** says only the price per minute on the screens ("we can go with your idea").
   See part 5.
4. **No "(at least $4)" in the label of the price box.** "if it is below $4, we can just have a red warning". The
   same rule as in the refund box of 24 December (no "(50 cents or more)", a red line only when it is too much).

## Part 1: a host's card says her shortest real call and its price

**The rule.** Wherever a host is shown as a card or a short row, her price line is the price of the shortest call
length she offers, with that length: **"$25.00 for 15 minutes"** for Maya, **"$80.00 for 30 minutes"** for Leo,
"$100.00 for 1 hour" for a host who only offers an hour. These are the same words as the price line on the
booking page, so the sentence exists once.

**Where it stands.**

- Website: the cards of the search page, "Hosts to explore" on a visitor's front page, and the suggested hosts
  (off today, but the code is there).
- Phone apps: search and Home. The server writes this sentence, so the apps show the new words without a new
  build.
- The link preview of her page ("Book a video call with Maya. $25.00 for 15 minutes."). The shared picture is
  made again when her shortest length changes, as it is today when her price changes.
- Not a post in the feed: a post shows no price (the founder's earlier decision), on the website and in the apps.
- Unchanged: what search engines are told about her page, and her Insights. Both already name a real call with
  its price, the length closest to 30 minutes ("$50.00 for 30 minutes").

**Small rules.**

- Her lengths are the ones saved on her calendar. A host who has not saved any yet is shown with the lengths a
  new calendar starts with.
- "Shortest" means the shortest length a card can be charged for. A 5-minute call that costs under 50 cents is
  refused at booking today (it happens under $1.50 per 15 minutes), so the card names her next length.
- A member sees the ordinary price on a card, as today. Their member price stands on her page.
- A host whose price was set to zero before 19 November keeps "Free calls". No new host can have that.

## Part 2: the host types her price per hour

**The box.** Its label is **"Price per hour, in US dollars"**; for another money, "Price per hour, in {money}".
Maya types 100. The label names no lowest price (the founder's answer 4).

**A price that is too low or too high** gets one red line under the box as she types, in place of the two lines
below: "Your price must be at least $4.00 per hour." or "Your price can be up to $4,000.00 per hour." These are
the sentences the server refuses such a price with today, said per hour.

**Under the box, as she types:**

- **"$1.67 per minute"**: her hourly price divided by 60, to the nearest cent.
- The fee sentence for a 1-hour call (the founder's answer 1), worked out for the price as it is taken, not as
  it was typed.

**What is stored does not change.** The app goes on keeping her price as cents per 15 minutes: a quarter of what
she typed. Every price, hold, charge, receipt and refund is counted exactly as today.

**A price that cannot be divided by four.** $99.99 per hour would be $24.9975 per 15 minutes, which cannot be
stored. The app takes the nearest cent, $25.00, and says so under the box while she types: **"Taken as $100.00
per hour."** The line stands only when the two differ. (The builder's choice. Refusing "99.99" and asking her to
type 99.96 or 100.00 would be harder on her. The membership form already has a line of this kind.)

**The limits are the same prices, said per hour.** Lowest: $4 per hour (the trial price of $1 per 15 minutes).
Highest: $4,000 per hour. The most the founder may allow one host: $10,000 per hour. The other moneys' limits
are multiplied by four in the same way. A new host's form starts at $80 per hour, which is today's $20.

**Every other place where a host reads her own price says it per hour too:**

- the grey words of the row "My host profile" on the Hosting page: "$100.00 per hour";
- the sentences that refuse a price ("Your price must be at least $4.00 per hour.", "Your price can be up to
  $4,000.00 per hour.", and the one about a member price);
- the email and the page about a top price that the founder raised or lowered, and the founder's own admin page
  for it, so that support and the host speak of the same number. The founder's box there has its own reader of
  the typed amount, which divides by four too;
- the form that asks for her price again when she moves to a country with another money, and the steps after
  "Start".

**Not changed by this part:** what a customer reads (parts 1, 4 and 5), the evidence sent to a bank in a dispute, and her Insights, which
already name a real call ("your price changed from $50.00 to $60.00 for 30 minutes").

**Phone apps.** The same box, the same two lines under it. The label and the fee sentence come from the server;
"$1.67 per minute" and "Taken as …" need a new build of the apps.

**The Host Agreement.** Section 6.1 says "You set a price for each 15 minutes." A new draft says that she sets a
price per hour, that a call's price is her price in proportion to its length, and that a price is taken to the
nearest amount that can be divided by four. The limits in 6.1 are said per hour. See "For the lawyer".

## Part 3: "Call lengths I offer", with "minutes" beside each number

On the host's "Available hours" page (website and phone apps):

- The heading is **"Call lengths I offer"** (it was "Call lengths").
- Each row reads: the box with her number, the word **"minutes"**, the price of that length, and the ×.
  "15 minutes … $25.00" is how the customer reads the same row when booking.
- The small headings "Minutes" and "Price" above the rows go: the word and the amount say it themselves, and
  "minutes" would otherwise stand twice. (The builder's addition, shown in the picture.)
- Unchanged: the length in words under a box from 1 hour on ("1 hour", "2 hours 15 minutes"), "Add length", and
  the prices themselves.

## Part 4: memberships

**Maya's own box** reads "Member price", the money's sign, her number, and **"per hour"** behind it (today: "per 15
minutes"). She types 30. (The builder's pick; he saw the picture and did not object.) The app stores a quarter
of it, as for her regular price, with the same "Taken as …" line. Her own lines follow: "Members pay $60.00 a
month for 2 hours ($30.00 per hour).", the line of a member on her people list, and the sentences that refuse a
member price.

**Sam's invitation** (the founder's wording):

- The heading is **"$60.00 a month for 2 hours of talk time with Maya"** (it was "… of calls"). "Talk time" is
  the phrase the box that shows an invitation once already uses.
- Under it stands one line, in the founder's words: **"70% off Maya's regular price and you do not need approval
  to book calls with Maya."** The long sentence with both prices per 15 minutes goes. (The builder had offered
  "… and you book without waiting for her answer."; he did not like it.) The percentage is a whole number,
  rounded down, so it never promises more than is true. With no discount (her member price is her regular
  price) the line says only "You do not need approval to book calls with Maya." (the builder's).
- The paragraph over the card reads only **"This invitation is open until Dec 31, 8:54 PM."** (the founder:
  that "is sufficient"). "A membership is a fixed amount each month … booked at once." and "Nothing is charged
  unless you join." go.
- **One case where the line is not true** (Astra's second check): a member whose time left is shorter than her
  shortest call can ask for that call, part from his time and part by card at the regular price, and that is an
  ordinary request she answers (plan 169). The line stays in the founder's words; he is told, and the lawyer is
  asked.
- When the percentage rounds down to 0, or the two prices are equal (allowed), no "% off" stands, and "at a lower
  price" goes from the other invitation sentences too (the box that shows an invitation once, and the apps).

**A member's other lines** (the founder: they "should also change accordingly rather than sticking to a fixed 15
minutes"). A member pays by the month, so the price per 15 minutes goes. The builder's wordings, shown to him in
pictures on 30 December; **his yes is still to come**:

- Time left: "2 hours left this month, until Jan 30." ("Your price is $7.50 per 15 minutes." goes; the same on
  Maya's page.)
- Next payment: under the heading "My next payment" only **"$60.00 on Jan 30."** The founder found "is held on your
  card when this month ends" "very confusing" ("most people don't know about holding for credit cards") and asked
  whether the line is needed at all. The builder's answer: one short line, so he sees how much and when. The
  founder: "is fine".
- Before cancelling: only **"If you cancel and come back later, you get Maya's membership rate at that time."**
  (the founder's words). The sentence before it goes ("this whole sentence says nothing").
- A month's receipt: "2 hours of talk time: $60.00."
- The invitation email: "Maya invites you to become a member: 2 hours of talk time each month for $60.00 a
  month." (No picture: an email.)
- A call longer than his time left: "10 minutes of this call are from your member time. The rest costs $10.00 by
  card." (No picture: the test call could not be made.)
- The other sentences with "of calls" (the card step: "$60.00 a month for 2 hours of calls with Maya") say "of
  talk time", so that one phrase stands everywhere.
- **The sentences a person agrees to when joining stay word for word** ("Each month gives you 2 hours of calls
  with Maya. …"). They are recorded with a version (`MEMBERSHIP_WORDING_VERSION`), and none names a price per 15
  minutes.
- "$60.00 on Jan 30." names the day the amount is held on his card. It is taken at his first booking of the
  month or 72 hours later. The date has to be handed to the sentence on the website and in the apps.

## Part 5: a call that starts right now

Such a call has no fixed length, so there is no real call length to name.

- **The customer** reads only the price per minute: **"$1.67 a minute. You pay for the minutes you talk."**
  (today: "$25.00 per 15 minutes ($1.67 a minute). You pay for the minutes you talk."). The same on the call's own
  page and in the room.
- **The host** reads her hourly price in the request and in the room ("no fixed length, $100.00 per hour"), as
  everywhere else on her screens.
- **Kept as it is until the lawyer answers:** the sentence the customer agrees to beside the button ("… charge it
  $1.67 a minute ($25.00 per 15 minutes) …") and the Payment Terms. The charge is counted to the second from the
  price for 15 minutes; the price per minute is that price rounded to the cent.

**From Astra's second check.** The host's hourly amount has to be worked out (four times the stored price) in
every place that hands her the price of such a request, not only reworded: the request list, the apps' Home and
requests, the question before she accepts, and the room. And the Payment Terms (4a.4) say "The page shows you the
price for 15 minutes and by the minute before you ask": that stays true only because the agreed sentence beside
the button keeps both numbers. If the lawyer lets that sentence drop the price for 15 minutes, 4a.4 changes in
the same change.

## Part 6: a booked call's page and a receipt

The founder's rule again: no fixed 15 minutes. The builder's wordings, shown in the same pictures, with the
founder's own sentences where he gave them; he then said "build it" (30 December 2026). **Built 31 December:**

- The page of a booked call, where the customer confirms his card: **"$80.00 for 30 minutes."** (today: "This
  call costs $40.00 per 15 minutes, up to $80.00 in total."). The line under the title keeps "up to $80.00", and
  the points under it keep saying that he pays for the time the host is in the call.
- More than 2 days before the call, the same page says **"$80.00 will be held on your card 2 days before the
  call starts. Nothing is charged until after the call."** (the founder's words) in place of "You can confirm your
  card for this call from Dec 30, 12:00 AM. That is 2 days before it starts." It is also truer: the card he gave
  when he booked is held by itself at that moment, as the booking email already says.
- A call that is sooner than 2 days away keeps its line, shortened to match: **"$80.00 is held on your card now.
  Nothing is charged until after the call."** (the founder; today it goes on ", and you are never charged more
  than that.")
- The blue button reads **"Confirm the call"** (the founder), in place of "Hold $80.00 and confirm the call". The
  amount stands in the line over it. The word "held" stays (his own sentence uses it).
- A receipt: **"Price: $50.00 for 30 minutes"**, the call he booked (today: "Price: $25.00 per 15 minutes"). For
  a call that started right now: "Price: $1.67 a minute".
- A payment that did not go through keeps its own sentence until it is looked at ("… at $20.00 per 15 minutes").

**From Astra's second check.**

- The founder's sentence for more than 2 days ahead stands where the booking has a card on file, which the app
  then holds by itself. A paid call with no card on file (one the admin made) keeps today's sentence, "You can
  confirm your card for this call from …". If the app's own try fails, the page shows the "Confirm my card" box,
  as today.
- A receipt belongs to one payment, and a call can have several. Each receipt's row names what that payment was
  booked for and the time it covers: "$50.00 for 30 minutes" for the call, "$25.00 for 15 minutes" for time added
  during it, the card's minutes alone for a call partly from member time, and "$1.67 a minute" for a call that
  started right now. A moved call keeps its length.
- "Nothing is charged until after the call" is today's sentence already. A late cancellation is charged when he
  cancels, and the cancelling rule stands beside the sentence. Left as it is; the lawyer is asked.

## How it is built, and in which order

Six pull requests, one per part in the order 1, 3, 2, 4, 5, 6, each with its tests, the older check scripts that name the changed screens, Astra's look
at the code, and CodeRabbit.

1. **Part 1 (cards).** One function gives the card's price line from her price and her lengths; `cardPrice` in
   `src/lib/home/host-card-words.ts` and its callers use it (`src/components/host-card.tsx`,
   `src/components/suggested-hosts.tsx`, `src/lib/app-door/home.ts`, `src/lib/app-door/host-page.ts`,
   `src/lib/posts/views.ts`, `src/lib/profiles/preview-words.ts`). Three readers hand out a price without her
   lengths today and get them: the search (`src/lib/profiles/search.ts`), the suggestions (`candidates` in
   `src/lib/suggestions/suggestions.ts`) and the link preview (`publicProfile` in `src/lib/profiles/profiles.ts`;
   `previewCode` takes the shortest length in). The card does not use `firstLength` (`src/lib/booking/rules.ts`),
   which is the length closest to 30 minutes. The sentence is the booking page's `price`
   ("{price} for {length}", `src/lib/home/booking-words.ts`).
2. **Part 3 (call lengths).** `src/components/call-lengths-field.tsx`, `src/lib/home/hours-words.ts`
   (`lengthsLabel`; `lengthsMinutes` becomes the word beside the box and stays the box's spoken label),
   `src/lib/app-door/calendar.ts` and `mobile/src/app/hosting/calendar.tsx`.
3. **Part 2 (the hourly box).** The one place that turns what she typed into cents per 15 minutes
   (`priceCents` in `src/lib/profiles/hosting-steps.ts`) and the one that fills the box from the stored price
   (`src/app/host/page.tsx`, `src/app/start/page.tsx`, `src/lib/app-door/hosting.ts`) divide and multiply by
   four. `src/components/price-field.tsx` draws the two new lines; `src/lib/home/fee-line.ts` works the fee
   sentence out for an hour. The words are in `src/lib/home/host-profile-words.ts`,
   `src/lib/profiles/host-profile-refusals.ts`, `src/lib/payments/fee-parts.ts`, `src/lib/payments/fee-terms.ts`
   and `src/lib/payments/payout-email-words.ts`. The lowest and highest amounts the boxes accept and print come from
   `src/lib/profiles/price-currency.ts` and `src/lib/profiles/host-profile-lines.ts`; the amounts inside refusals and
   emails from `src/lib/payments/pricing.ts`, `src/lib/profiles/profiles.ts` and `src/lib/profiles/top-price-email.ts`.
   The admin page is `src/app/admin/people` (`readSum` in its `actions.ts`). The database and
   `src/lib/payments/pricing.ts` keep counting per 15 minutes. Phone app: `mobile/src/app/hosting/profile.tsx`.

Parts 4 and 5 are words in `src/lib/membership/host-sentences.ts`, `member-sentences.ts` and `member-words.ts`,
`src/app/host/membership.tsx`, `src/lib/home/call-now-words.ts`, `call-words.ts`, `room-words.ts` and
`host-requests-words.ts`, with the member-price box read and filled like the price box of part 2.

More places for parts 4 to 6, from Astra's second check. The member price is read and written in
`src/lib/membership/host-page.ts`, `src/lib/home/membership-total.ts`, `src/app/host/membership-actions.ts` and
`src/lib/app-door/host-membership.ts` (its rounding check must also catch an hourly price like $29.99), with the
words in `host-words.ts`, `refusal-words.ts`, `time-sentences.ts`, `email-sentences.ts` and the admin's
`src/app/admin/memberships/page.tsx`. The invitation is drawn in `src/app/h/[handle]/membership/page.tsx` and
`src/lib/app-door/membership.ts`. The host's price of a call now is handed out in
`src/app/host/requests/request-list.tsx`, `src/lib/app-door/home.ts`, `requests.ts`, `room.ts`,
`src/lib/booking/host-request-terms.ts` and `src/lib/home/now-card-terms-words.ts`. The booked call's sentence
and the receipt are in `src/lib/call-page/words.ts`, `results-words.ts`, `results.ts`, `receipt-said.ts`,
`src/app/calls/[id]/page.tsx` and `src/lib/app-door/calls.ts`; the length has to be handed through both.
The phone needs the lowest and highest price as numbers for its red line (`src/lib/app-door/hosting.ts`), and
`src/lib/home/fee-line.ts` reads a typed zero as nothing typed.

**Installed phone apps.** The fields they read stay and keep their meaning: `member.price`, `terms.headline`,
`terms.prices` (empty where the sentence is gone) and the amounts saved in cents per 15 minutes. The host's
membership screen works the month's total out by itself from the typed price
(`mobile/src/app/host-membership/index.tsx`, `mobile/src/lib/host-rules.ts`, `membership-rules.ts`), so it needs a
new build with part 4, like the price box of part 2.

About thirty check scripts name "per 15 minutes" or one of these screens (`git grep -l` finds them). Each one
that pins a changed sentence is changed and run in the same pull request.

## What is not built, and why (kept up to date)

- **Every part is built**; each is live once its pull request is merged.
- **Part 6, what keeps a price for 15 minutes.** A payment that did not go through keeps its sentence ("… at
  $20.00 per 15 minutes"), as the plan says. The sentence a too-early press is refused with ("You can confirm your
  card for this call from 2 days before it starts.") stays. A payment that covers no time would show the stored
  price; no call makes one.
- **Part 6, a paid call with no card on file** (one the admin made) keeps "You can confirm your card for this
  call from …" more than 2 days ahead. The founder's sentence stands where the booking has a card, which the app
  then holds by itself.
- **Part 6, a receipt** names what that one payment was booked for and the time it covers, read from the payment
  itself: "$50.00 for 30 minutes" for the call, "$25.00 for 15 minutes" for time added, the card's minutes alone
  for a call partly from member time (the member's minutes have their own receipt, with what was set aside for
  them), and "$1.67 a minute" for each part of a call that started right now. The host reads the same row.
- **Part 6, the phone apps** are handed these sentences by the server, so an installed app shows them at once.
- **Part 6, Astra's check of the code** (31 December): two points, one taken (while an account is paused or
  closed, or one of the two blocked the other, the website went on promising the hold; it now says "This call can
  no longer go ahead.", as the phone apps do). Not taken: a host who can no longer be paid after she accepted. The
  helper then holds nothing and the booking is cancelled at no cost when its time to pay is over, while the page
  says the card will be held. Rare, and the customer loses nothing; left as it is.
- **Part 5, the points under "Full details"** in the box of a call that starts right now keep one sentence with
  both numbers: "You pay $25.00 per 15 minutes ($1.67 a minute) for the time you and Maya were both in the call."
  It is one of the card terms, like the sentence beside the button, and waits for the lawyer with it (point 4).
  The words beside the tick box of an older phone app keep both numbers too.
- **Part 5, the host's lines** name her price per hour, worked out as four times the stored price, in every
  place that hands her such a request: the request's page, the list "Requests for calls", the apps' Home and
  requests, the question before she accepts, the call's page and the room. The receipt of such a call is part 6.
  Astra's check of part 5 (31 December): one point, taken (the amount a request list colours green was still the
  price for 15 minutes, so nothing was coloured in the line that now names the hour).
- **Part 4, "at a lower price"** went from the invitation box on her page for every invitation, not only where
  there is no discount: that box does not know the two prices, and the invitation's own page says the percentage.
- **Part 4, the invitation email** keeps its second sentence ("As a member you book without waiting for an
  answer, also in times kept for members."). The founder gave the first sentence only; he is told.
- **Part 4, the phone apps** write the next payment's moment their own way, with its hour ("$60.00 on Jan 30,
  11:37 PM."); the website writes the day alone. An app built before plans/171, piece 4c, still draws "Your price
  is $7.50 per 15 minutes" on her page from a field the server keeps sending for it.
- **Part 4, the member price box in a browser** is no longer held back by the browser for a price under the
  lowest or above her regular price: the server says so in words on the same row, for the price as it is taken
  ($29.99 as $30.00). Under the box stands "Taken as $30.00 per hour." as she types; the phone app says it on the
  next screen, as before.
- **Part 4, a membership screen that was open while the change went online**, and an app and a server of
  different ages (Astra, 31 December): a member price typed under the old "per 15 minutes" would be read per
  hour, a quarter of what she meant, and an older app counts the month's total four times too high. Nothing is
  built against it, as for the price box of part 2: there are no hosts yet, and the unit never changes again.
  Astra's check of part 4: four points, two taken (a price taken as the one she has is said on the phone before
  "There is nothing to save"; one test typed a price that could not lead to its result).
- **Part 4, the email "Your membership will cost less"** where an offer of less time is still open no longer
  names the new price per 15 minutes: it says what a month would cost.
- **Part 4, the Payment Terms** (what a customer agrees to) still speak of the member price for each 15 minutes.
  That is how member time is counted; the lawyer is asked (point 12).
- **My own review of the four pull requests CodeRabbit did not read** (31 December; its limit is one review an
  hour): one point, taken. The page for people who want to host still answered "Can I choose my own price?" with
  "Yes, from $1.00 for 15 minutes, in US dollars."; it now says "Yes, from $4.00 per hour, in US dollars.", as her
  price box does. Left as they are: the founder's own request pages name a call that starts right now "per 15
  minutes", and the file sent to a bank in a dispute names the stored price for 15 minutes.
- **Part 2, an installed phone app** shows the new label and the fee sentence for an hour at once (both are the
  server's), and what she types is read per hour. It does not draw "$1.67 per minute", "Taken as …" or the red
  line until it is updated, and its fee sentence is worked out for the price as typed, not as taken ($99.99, not
  $100.00).
- **Part 2, one sentence of an installed app** still speaks of 15 minutes: "For example, of a 15-minute call at
  $20.00 you get …", which the server sends for someone who applies and which no screen draws today.
- **Part 2, the sentence "Your regular price cannot be lower than your member price ($5.00 per 15 minutes)"**
  changes with the member price box, in part 4.
- **Part 2, a screen that was open while the change went online.** An installed app, or a browser tab, that
  still shows her price for 15 minutes and is saved after the change would be read per hour, a quarter of what
  she meant (Astra, 30 December). Nothing is built against it: there are no hosts yet. Before launch day this
  cannot happen again, because the unit never changes again. A half-filled form of someone who applies that a
  browser tab kept from before is not read back.
- **Part 2, Astra's check of the code** (30 December): eight points, five taken (the browser held back $3.99
  although it is taken as $4.00; a wrong red line at a host's own top price with cents; the phone app's field for
  a change of country had no lines under it; a host's own top price was said twice; the kept form above). Not
  taken: the open screen above, an app and a server of different ages, and the member-price sentence, which is
  part 4.
- **Part 2, a typed price is not kept as typed.** $99.99 per hour is stored as $25.00 for 15 minutes, and the box
  shows $100.00 the next time. The line "Taken as $100.00 per hour." says so before she saves.
- **Part 3, an installed phone app** goes on drawing the two small headings "Minutes" and "Price" over the rows
  until it is updated: the server sends it the word "minutes" as something new, which only a new build reads. Its
  heading changes to "Call lengths I offer" at once.
- **Part 1, two edges Astra named in the code and that stay** (30 December): a host whose every length is too
  short to charge (only a call of 5 minutes at under $1.50 per 15 minutes) has her shortest length named, though
  asking for it is refused; and a calendar whose stored lengths cannot be read is shown with the lengths a new
  calendar starts with. Neither can be saved through the forms in a way that leaves a page to book from. Its
  third point, an older check script that pinned a changed line, is fixed.
- **The Payment Terms** keep "the host's price for each 15 minutes". That is still true (it is what is stored and
  what a charge is counted from), and customers are not shown an hourly price.
- **Found while building part 1, left as it is:** the booking page's own price line writes its length in the
  reader's language while the sentence still waits in English ("$50.00 for 30 Minuten" for a German reader). The
  card does it right (English until the sentence is translated). No language but English can be chosen today.
- **Two older check scripts fail for reasons this change does not touch** (not run on main to compare), and were
  left alone: `link-preview-check.ts` ("she cannot be
  paid yet: no invitation, no offers") and `phone-size-check.ts` (the menu's "Hosting" link now leads to /start).
- **Translations.** A changed sentence shows in English in every language until the founder says "translate"
  (plan 171). All 24 languages are closed today. To check when building: a changed sentence must wait in
  English, never stand as the old "per 15 minutes" in another language beside an hourly number.
- **Phone apps built before part 2** would show the server's new label over the old box. Nobody uses the apps
  yet; the test phones get a new build with part 2.
- **The sentences agreed to when joining a membership** keep "of calls": changing them means a new recorded
  version for no gain.
- **Not asked of the founder yet:** whether "you do not need approval to book calls with Maya" should say
  anything about the one call that does need her answer (part 4).

## Astra's check of this plan (30 December 2026)

Eight points, seven taken: the founder's own top-price box reads its amount by itself; the limits and the amounts
in refusals and emails come from more files than were named; a member's screens are a customer's and stay; the fee
sentence uses the price as taken; the card names the shortest length a card can be charged for; the link preview
and the suggestions need her lengths; a post shows no price, so the feed is left alone. Not taken as a change:
search engines and Insights keep the length closest to 30 minutes, and the plan now says so.

## Astra's second check, of parts 4 to 6 (30 December 2026)

Twelve points, eleven taken into the parts above: the app holds a card by itself only where one is on file; a
call partly from member time needs the host's answer; the member price has more readers and writers than were
named; installed apps keep their fields and the host's membership screen needs a new build; a receipt belongs to
one payment; the host's hourly price of a call now must be worked out in six places; the Payment Terms say the
page shows both prices of a call now; a discount of 0% says nothing; "$60.00 on Jan 30." is the day of the hold;
the agreed membership sentences are recorded with a version; and a list of files, tests and check scripts. Not
taken as a change: "Nothing is charged until after the call" against a late cancellation, which is today's
sentence and goes to the lawyer.

## For the lawyer

Point 146 of `docs/for-the-lawyer.md`: the Host Agreement says a host sets a price for each 15 minutes, while
the screen would ask for a price per hour; the rounding of an hourly price to one that can be divided by four;
the fee sentence worked out for a 1-hour call; "70% off Maya's regular price." in an invitation; and a call now
that shows only the price per minute.
