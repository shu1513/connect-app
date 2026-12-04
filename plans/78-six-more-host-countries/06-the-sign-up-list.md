# Plan 78, part 6: the six countries on the sign-up list

Status: a short record for part 6 of `plans/78-six-more-host-countries.md` ("The order of
work"), the last part. Written and built 4 December 2026.

## For the founder

Until now nobody could apply as a host from Australia, Gibraltar, Hong Kong, Japan, New Zealand
or Singapore. Everything behind it was ready (a paid call, a tip, a membership, refunds and bank
disputes), and the form simply did not offer these countries. This part puts them on the form.

**Your decision of 4 December 2026:** build it with a switch, and the switch is **on**. So from
the day this is merged, a person can apply from the six countries. I read your message ("it is
on instead of on") as "on instead of off"; if you meant the other way, the switch is one tick
on your page.

**My own caution, which you decided against, written down so it is not lost:** Stripe has not
said in writing that it accepts this way of charging for Connect, and the nine questions to
Stripe are still open. The Host Agreement's new section was written by me, not by a lawyer.

## What Aiko sees

Aiko lives in Tokyo and wants to be a host.

1. On "Become a host" the list of countries now has 39 names. Her phone is on Tokyo's time, so
   the form already shows **Japan**.
2. Under the list a framed note appears as soon as Japan is picked. It tells her that her fee
   is different from the example beside the price, and works it out in cents: of a 15-minute
   call at $20.00 she gets $18.48; Stripe's part is $1.12 (5.6%) and Connect's part is $0.40
   (2%), 7.6% in total. It also tells her the two things that are different for her. First: on
   the customer's card statement a short form of her display name stands after "CONNECT*"
   (in Latin letters; a name written only in Japanese becomes "CALL"). Second: her earnings
   wait in her own Stripe account, in her own money, until she collects them, and once money
   has waited there 75 days, what is ready is paid to her bank without her asking. For Tom in
   Australia the note also says what he gets when the customer's card is not Australian
   ($18.30).
3. She ticks the Host Agreement and applies. The agreement has a new section 21 for hosts in
   these six countries. **The form shows this draft from 9 December 2026,** because the
   drafts written this week are lined up one day apart. Someone who applies before that day
   accepts the draft of the day, reads on her Hosting page that section 21 is coming, and is
   asked to accept it from 9 December, like every host. (It stays a draft like all of them:
   nothing is in force until the lawyer has read the documents.)
4. From there on everything is what parts 2 to 5 built.

The phone apps show the same list and the same note.

## The switch

On your page (Admin, Reports, at the bottom: "Hosts in six more countries") there is one box,
"People can apply from the six countries". It is ticked.

- **Unticked:** the six are not on the form, nobody can apply from them, and no host can change
  her country to one of them.
- **A host who is there already goes on as before.** Aiko's calls, members and earnings are not
  touched. Closing the list only stops new hosts.

## How it is built

- The six countries are a second list beside the 33 (`src/lib/profiles/countries.ts`). Whoever
  asks for the list of countries says whether the six are open, and that answer comes from the
  switch (`sixCountriesOpen` in `src/lib/safety/switches.ts`; a new column
  `site_switches.six_countries_off`, database step 0107).
- The four places that accept a country ask the same question: applying, a change of a wrongly
  picked country, a move, and the country the form guesses.
- The note is made in one place (`signUpFeeNotes` in `src/lib/payments/pay-way.ts`) from the
  same rates the payments are charged with, so it cannot drift from them. The website shows it
  with a small piece that reacts to the list (`src/app/host/country-field.tsx`); the phone apps
  are sent the six notes and show the one for the picked country.
- The Host Agreement has a new draft, version 2026-12-09, with section 21 and one more line in
  the short version. Like every version so far it is a draft: nothing is in force until the
  lawyer has read the documents and the company's name is in them.

## Tried for real

- **A new check, `scripts/six-countries-sign-up-check.ts`** (29 checks, all passed): the form's
  list and its guess; the six notes with their cents; a person applies from each of the six; a
  wrong pick is put right into and out of one of the six; the founder closes the six (the form
  has 33 again, Tom cannot apply from Australia, Aiko in Japan goes on as before); the founder
  opens them again.
- **In Stripe's test mode,** the checks of the earlier parts were run again: see "What the
  checks said" below.
- **In the browser,** on my own test copy of the website: see "The browser try" below.

## The browser try

A made-up person with a device on Tokyo's time signed up and opened "Become a host".

- The list had 39 countries and stood on Japan, with the note for Japan under it. Picking the
  United States took the note away; picking Australia showed Australia's note.
- She applied from Australia through the form. Her Hosting page said "Based in: Australia" and
  announced section 21 of the Host Agreement for 9 December.
- "Set up payouts" opened a test account for Australia at Stripe, as a private person, and led
  to Stripe's own form in test mode. Stripe asked for a phone number, then for the kind of
  business. **Seen there:** the first page stands on "Company"; a private host has to pick
  "Individual / Sole Trader" herself, and Stripe then asks an Australian "ABN or no ABN".
- **Where I stopped:** Stripe's next pages ask for a person's details and a bank account. I do
  not type bank numbers into a form, not test ones either. That an Australian, Japanese, New
  Zealand, Hong Kong and Gibraltar account becomes able to be paid is covered by the account
  check below, which gives Stripe its test values directly. **Still open for a person:** the
  rest of Stripe's form by hand, once for Australia and once for Japan.
- Not tried in the browser: the box on your page (it needs your sign-in code). The same switch
  was moved by the new check, through the same function the box calls.
- Afterwards the test account at Stripe was removed by its exact number and the made-up person
  was deleted. It ran on my private test database; the shared one was not touched.

## What the checks said

All in Stripe's test mode, on my private test database, with made-up people only:

- The new sign-up check: 29 checks, all passed (26 at first; three were added for Astra's
  points 1 and 3, and it was run again after those changes).
- Accounts for hosts in all six countries (`host-way-account-check.ts`): 70 checks, all passed.
- A paid call, refunds, a bank dispute and a tip, for Australia, Japan, New Zealand, Hong Kong
  and Gibraltar (`host-way-call-check.ts`): 431 checks, all passed.
- A membership for Japan, New Zealand and Hong Kong (`host-way-member-check.ts`): 114 checks,
  all passed. (Australia: 42 checks, passed with piece 5e the same day.)
- A change of country and a move (`country-change-check.ts`): 63 checks, all passed.
- After Astra's changes, run again: the sign-up check (29), the change of country (63) and a
  paid call in Australia (95), all passed. Projects for hosts of today (`project-check.ts`):
  its 289 checks passed; its last step, a walk through the website, needs the website running
  on the shared test database and was not run.
- The small tests: 1,884, all passed.
- Singapore: a paid call cannot be tried by a script, because Stripe wants a "proof of
  liveness" from a host in Singapore that only its own form can take. Its account opens, and
  its rates and its note are checked.

## Astra's check

No hole in the money paths the earlier parts built. Six points; four taken.

1. **Taken.** A host who has had something with money, has no payout account, and changes her
   country into or out of the six was changed at once. A tip taken Connect's way could then
   never have been sent to her Australian account. Such a change is now refused with the same
   sentence as every other move into or out of the six (plan 83, part 3, is the place for it).
2. **Not taken.** A phone app from before today does not know the note and would show the
   list with the six but without their fee. The phone apps are not in the stores yet; every
   installed app is a test build, and the next build has the note.
3. **Taken.** If you switched projects on for a host in the six, she could start a project that
   nobody could give to (a contribution is refused for these hosts). Projects now count as off
   for such a host, whatever your switch says.
4. **Not taken, told to you above.** The form shows the Host Agreement with section 21 from
   9 December, so someone who applies before accepts the draft of the day.
5. **Taken.** The note said "your name stands on the card statement". For a name written only
   in Japanese the statement says "CONNECT* CALL". The note and section 21.2 now say: a short
   form of the display name, in Latin letters, or "CALL".
6. **Taken.** The note said earnings wait "until you collect them". After 75 days the app has
   them paid out by itself. The note now says so.

## CodeRabbit's review

Seven small points, none about money. All taken, each as a small change.

1. A host who has had a request and has no payout account was offered a list with countries
   the press would then refuse. Now the list matches: a host in the 33 is offered the 33; a
   host in the six in that state is offered no change and reads why.
2. One check accepted any refusal where it meant one sentence. It now asks for that sentence.
3. Section 21.9 named "a request or booking". It now says "anything with money" and names a
   tip and a member too.
4. The short version of the Host Agreement gave the usual fee as if for everyone. The line for
   the six now says "not the one above", and "for 75 days at most".
5. This record said the new draft "takes effect" on 9 December. It is a draft; the form shows
   it from that day.
6. The note said that what has waited 75 days is paid out. It is what is ready (money held for
   an open bank dispute is not). The note now says so, like section 21.7.
7. In the phone app, a picked country that is no longer on the list (you closed the six while
   someone was on the form) stayed picked without a name. It is now cleared.

After these changes the sign-up check (now 31), the change of country (63), the small tests
and a paid call in Australia were run again.

## Only my choices, not confirmed

- The note's words, and that it names the card statement and where the earnings wait.
- Closing the six leaves hosts who are there already untouched.
- A host for whom nothing has happened with money can change into or out of one of the six at
  once (plan 83, part 1, already allowed this between the 33).
- (Decided since: the 75-day send takes the usual 25 cents. See the end of this record.)

## Not built, and why

- **A move into or out of the six for a host who already has customers** (plan 83, part 3). It
  is refused with a sentence she can read. That part has its own draft plan and waited for
  this one.
- **Contributions to a project** for these hosts. Still refused (part 5 says why).
- **Japan's notice for a seller** (name, address and phone, which Japanese law may ask a seller
  to publish). Nothing asks a host in Japan for it. It is a question for the lawyer and for
  Stripe (lawyer's file, section 44, point 18), not something I can decide.
- **The customer's documents** do not yet say that for these hosts the seller on the card
  statement is the host. Lawyer's file, section 44, point 16.

## Added the same day: the 75-day send takes the 25 cents

**Your decision of 4 December 2026:** when the app pays Aiko's earnings to her bank by itself
after 75 days, it takes the usual 25 cents, as when she presses "Collect" herself. Until now
this one send was free, which was my choice in piece 2e.

- **What changed for Aiko.** Of A$84.93 that is ready, she gets A$84.93 less 25 US cents in
  her own money. The email that tells her about the send names the charge, and so do her
  earnings page and section 21.7 of the Host Agreement's draft of 9 December (changed in
  place: the form does not show that draft before 9 December, so nobody has accepted it).
- **Everything that is ready goes,** in one payment to her bank, not only the old payment.
  That was so before and stays.
- **What stays as it was.** An old payment that is stuck (held back for a refund request, say)
  does not start a collection of her newer earnings day after day.
- **Not built, and why.** If 25 cents or less is all that is ready after 75 days, nothing is
  sent, as for every collection; the app looks again the next day. The same already holds for
  an amount below the smallest one Stripe pays to a bank in her country. What Stripe does
  with such a small rest after 90 days is one of the questions to Stripe.
- **In the code.** The option "without the charge" is gone from the collection
  (`collect.ts`, `pricing.ts`); the helper's send only keeps its condition that a 75-day
  share is among those sent.

**Astra's check of this change:** five points. Taken: the email no longer names "25 cents" in
its first sentence (when very little is ready the charge can be less, and the next line names
the real amount); section 21.7 of the draft says in so many words that the charge of section
6.4 is kept for this send too; two notes in the code and one small test still spoke of a free
send. Not taken, because both are as old as the
host's own press and only delay a payment in a rare case: when Stripe has a little less
available than the books expect, the charge can be taken a day before the payment to the bank
follows; and after a part refund the look at the bank's smallest amount can be a few cents too
strict.

**Tried for real:** a paid call in Australia in Stripe's test mode, 95 checks, all passed,
before and after Astra's points. On day 76 the app paid the bank everything that was ready
less the 25 cents, wrote the 25 cents into the books once, and told the host both amounts.
