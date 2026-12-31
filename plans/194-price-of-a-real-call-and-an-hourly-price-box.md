# Plan 194: a card says the price of a real call, and a host types her price per hour

**Nothing in this plan is built yet.** It was written on 30 December 2026, after the founder looked at pictures of
the real screens with the new wordings laid over them.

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

## Part 6: a booked call's page and a receipt

The founder's rule again: no fixed 15 minutes. The builder's wordings, shown in the same pictures; **his yes is
still to come**:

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

About thirty check scripts name "per 15 minutes" or one of these screens (`git grep -l` finds them). Each one
that pins a changed sentence is changed and run in the same pull request.

## What is not built, and why (kept up to date)

- **Everything.** This is a plan. The founder has not yet said "build it".
- **The Payment Terms** keep "the host's price for each 15 minutes". That is still true (it is what is stored and
  what a charge is counted from), and customers are not shown an hourly price.
- **Translations.** A changed sentence shows in English in every language until the founder says "translate"
  (plan 171). All 24 languages are closed today. To check when building: a changed sentence must wait in
  English, never stand as the old "per 15 minutes" in another language beside an hourly number.
- **Phone apps built before part 2** would show the server's new label over the old box. Nobody uses the apps
  yet; the test phones get a new build with part 2.
- **Parts 4 (a member's other lines) and 6** wait for the founder's yes to the wordings he was shown.

## Astra's check of this plan (30 December 2026)

Eight points, seven taken: the founder's own top-price box reads its amount by itself; the limits and the amounts
in refusals and emails come from more files than were named; a member's screens are a customer's and stay; the fee
sentence uses the price as taken; the card names the shortest length a card can be charged for; the link preview
and the suggestions need her lengths; a post shows no price, so the feed is left alone. Not taken as a change:
search engines and Insights keep the length closest to 30 minutes, and the plan now says so.

## For the lawyer

Point 146 of `docs/for-the-lawyer.md`: the Host Agreement says a host sets a price for each 15 minutes, while
the screen would ask for a price per hour; the rounding of an hourly price to one that can be divided by four;
the fee sentence worked out for a 1-hour call; "70% off Maya's regular price." in an invitation; and a call now
that shows only the price per minute.
