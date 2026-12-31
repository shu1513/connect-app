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

## For the founder to answer

Each has the builder's pick first. Parts 1 and 3 need none of these answers.

1. **The fee sentence under the price box.** Today it says "If a 15-minute call costs $25.00, you get $23.47: …".
   With an hourly price in the box it would say **"If a 1-hour call costs $100.00, you get $94.80: …"** (the
   builder's pick, and what the picture showed). One thing to know: the payment company's 30 cents are taken
   once per call, so they weigh less on a long call. Maya keeps 94.8% of a 1-hour call and 93.9% of a 15-minute
   call. The other choice is to work the sentence out for her shortest call. Yes to the 1-hour sentence?
2. **Memberships.** A host types "Member price per 15 minutes", and a member reads "2 hours a month at $7.50 per
   15 minutes". The builder's pick: both become per hour ("Member price per hour"; "2 hours a month at $30.00
   per hour"), because member time is counted in hours and the month's total already stands first. Yes?
3. **A call that starts right now.** It has no fixed length, and today the customer reads "$20.00 per 15 minutes
   ($1.33 a minute)". The builder's pick: the screens say only **"$1.33 a minute"**. The sentence the customer
   agrees to beside the button, and the Payment Terms, keep the price for 15 minutes as well until the lawyer
   has answered, because that is the exact number the charge is counted from. Yes?

## Part 1: a host's card says her shortest real call and its price

**The rule.** Wherever a host is shown as a card or a short row, her price line is the price of the shortest call
length she offers, with that length: **"$25.00 for 15 minutes"** for Maya, **"$80.00 for 30 minutes"** for Leo,
"$100.00 for 1 hour" for a host who only offers an hour. These are the same words as the price line on the
booking page, so the sentence exists once.

**Where it stands.**

- Website: the cards of the search page, "Hosts to explore" on a visitor's front page, the suggested hosts (off
  today, but the code is there), and the host named on a post in the feed.
- Phone apps: search, Home, the host named on a post. The server writes this sentence, so the apps show the new
  words without a new build.
- The link preview of her page ("Book a video call with Maya. $25.00 for 15 minutes."). What search engines are
  told about her page already says it this way.

**Small rules.**

- Her lengths are the ones saved on her calendar. A host who has not saved any yet is shown with the lengths a
  new calendar starts with.
- A member sees the ordinary price on a card, as today. Their member price stands on her page.
- A host whose price was set to zero before 19 November keeps "Free calls". No new host can have that.

## Part 2: the host types her price per hour

**The box.** Its label is **"Price per hour, in US dollars (at least $4)"**; for another money, "Price per hour,
in {money} (at least {lowest})". Maya types 100.

**Under the box, as she types:**

- **"$1.67 per minute"**: her hourly price divided by 60, to the nearest cent.
- The fee sentence (question 1).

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
  for it, so that support and the host speak of the same number;
- the form that asks for her price again when she moves to a country with another money, and the steps after
  "Start".

**Not changed by this part:** what a customer reads (parts 1 and 3 of the customer's side are settled; call now
and memberships wait for questions 2 and 3), the evidence sent to a bank in a dispute, and her Insights, which
already say "your price changed from $25.00 to $30.00 for 15 minutes".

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

## How it is built, and in which order

Three pull requests, each with its tests, the older check scripts that name the changed screens, Astra's look
at the code, and CodeRabbit.

1. **Part 1 (cards).** One function gives the card's price line from her price and her lengths; `cardPrice` in
   `src/lib/home/host-card-words.ts` and its six callers use it (`src/components/host-card.tsx`,
   `src/components/suggested-hosts.tsx`, `src/lib/app-door/home.ts`, `src/lib/app-door/host-page.ts`,
   `src/lib/posts/views.ts`, `src/lib/profiles/preview-words.ts`). The search (`src/lib/profiles/search.ts`) and
   the feed read her saved lengths with her price. The sentence is the booking page's `price`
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
   and `src/lib/payments/payout-email-words.ts`; the admin page is `src/app/admin/people`. The database and
   `src/lib/payments/pricing.ts` keep counting per 15 minutes. Phone app: `mobile/src/app/hosting/profile.tsx`.

About thirty check scripts name "per 15 minutes" or one of these screens (`git grep -l` finds them). Each one
that pins a changed sentence is changed and run in the same pull request.

## What is not built, and why (kept up to date)

- **Everything.** This is a plan. The founder has not yet said "build it".
- **Memberships and a call that starts right now** keep "per 15 minutes" until questions 2 and 3 are answered.
- **The Payment Terms** keep "the host's price for each 15 minutes". That is still true (it is what is stored and
  what a charge is counted from), and customers are not shown an hourly price.
- **Translations.** A changed sentence shows in English in every language until the founder says "translate"
  (plan 171). All 24 languages are closed today. To check when building: a changed sentence must wait in
  English, never stand as the old "per 15 minutes" in another language beside an hourly number.
- **Phone apps built before part 2** would show the server's new label over the old box. Nobody uses the apps
  yet; the test phones get a new build with part 2.
- **A length too cheap to charge.** At the trial price of $1.00 per 15 minutes a 5-minute call costs 33 cents,
  less than a card can be charged, and is refused at booking (plan 146). A card would still say "$0.33 for 5
  minutes". It can only happen at the trial price, so nothing is built for it.

## For the lawyer

Point 146 of `docs/for-the-lawyer.md`: the Host Agreement says a host sets a price for each 15 minutes, while
the screen would ask for a price per hour; the rounding of an hourly price to one that can be divided by four;
and the fee sentence worked out for a 1-hour call.
