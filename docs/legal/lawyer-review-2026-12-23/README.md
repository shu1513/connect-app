# The legal review of 23 December 2026

The founder asked, on 23 December 2026: "change the agreements of users if necessary to resolve
each of these points and maximize our protection", with as much research as needed, "including
how other companies handled these scenarios".

This folder is the answer. **Nothing in it was written or checked by a licensed lawyer, and no
agreement is in force.** It is the best a careful reading of the laws, the regulators' own
pages, the courts' decisions and other companies' published terms could produce. A licensed
lawyer can start from it.

## How it was made

- **Nine research helpers**, each with one group of points from `docs/for-the-lawyer.md`. Each
  went to the source (the statute, the regulator, the court, the company's own terms), cited
  only what it opened and read, and wrote "not checked" beside anything it could not read.
  Sections 44 to 116 were answered for the first time. Sections 1 to 43, answered on 3 December
  (`../lawyer-review-2026-12-03.md`), were checked again against today's documents and against
  the law where the first review had left a question open.
- **Five writers**, one for each large document and one for the four small ones, put the
  wording into new versions. Their rule: every sentence must be true to what the app does
  today.
- **Two checkers** then read the new versions: one compared the seven documents with each
  other, one read them as the other side's lawyer would.
- The builder led, ruled on the points the helpers left open, and applied the checkers' fixes.

## The files

Research (the answer, the law with links, how others do it, the exact wording, the risk that
stays, what is the founder's, what the app would need):

- `g1-hosts-countries-fees.md`: sections 44, 47, 52, 61, 62, 67, 74, 92, 105.
- `g2-cards-payments.md`: sections 48, 70, 71, 75, 76, 80, 81, 83, 84, 88, 94, 99, 114.
- `g3-calls-pauses-acceptance.md`: sections 46, 51, 54, 55, 63, 66, 68, 69, 79, 86, 87, 89, 95
  to 98, 100 to 104, 107, 116.
- `g4-privacy-records.md`: sections 45, 49, 53, 64, 65, 73, 77, 78, 82, 106, 108, 110, 111, 113.
- `g5-platforms-content.md`: sections 50, 56 to 60, 72, 85, 90, 112.
- `g6-emails-calendars.md`: sections 91, 93, 109, 115.
- `g7a-earlier-points-1-to-24.md` and `g7b-earlier-points-25-to-43.md`: the follow-up on the
  first review.
- `g8-core-protection-clauses.md`: the protective clauses (C1 to C12) measured against the
  newest court decisions and the terms of Airbnb, Uber, DoorDash, Discord, Patreon and others.

What went into the documents, clause by clause, what was joined, and what was held back:
`applied-terms-of-service.md`, `applied-host-agreement.md`, `applied-payment-terms.md`,
`applied-privacy-policy.md`, `applied-small-documents.md`.

The checks: `check-consistency.md` (20 points) and `check-opposing-counsel.md` (16 that must be
fixed, 27 improvements, 11 cuts for length).

The hunt for edge cases, asked for by the founder on 23 December ("maximum protection for us that
cover as much as possible including all edge cases"): `edge-money.md`, `edge-calls-people.md`,
`edge-content-data.md` and `edge-contract-company.md`. Together they tested 285 situations; 143
were covered already, and each of the other 142 has a clause ready to paste.

## Where this stands (24 December 2026)

**Not finished.** The new versions hold the answers to the lawyer points. They do **not** yet hold
the checkers' fixes or the edge-case clauses: those wait in the six files above. What is left:

1. Put the checkers' fixes and the edge-case clauses into the seven new versions. Several hunters
   picked the same new clause numbers (Terms 2.5, 19.4, 1.7; Host Agreement 7.8) and several
   rewrite the same clause (Terms 3.2, 8.2, 16.2, 24.3; Host Agreement 17.8): each is joined into
   one clause, never two.
2. Read the result once more as a whole, run every check, and look at the pages.
3. Open the pull request.

## The new versions

All are drafts, as before. Terms of Service, Payment Terms, Community Rules, Host Agreement,
Copyright Policy and Identity Check Notice: version 2026-12-23. Privacy Policy: version
2026-12-25 (23 and 24 December were taken). The Face Check Notice needed no change. The summary
of each is in `src/legal/versions.ts` (`SECOND_REVIEW`), and the site shows it on the
document's page.

The documents grew: the Host Agreement by about half, the others by about a third. None of it
adds a word to any screen.

## The findings that matter most

1. **The agreements hold up well.** Measured against the 2025 and 2026 court decisions, the
   sentence beside the sign-up button binds people as built, and the way the terms are changed
   is stronger than at any of the companies read (g8, C1 and C2).
2. **Nothing protects the founder in person until a company exists.** "Claims are against the
   company only" works from the day there is a company. Until then the founder is the business
   (g8, C8).
3. **The arbitration section had four gaps, now closed in the Terms:** a way out for us when a
   law firm files many claims at once, our own deadline for paying fees, an offer-to-settle
   rule, and the states where a one-year time limit is void (g8, C3).
4. **Sentences that had become untrue are corrected.** The Terms and the Payment Terms still
   said a customer is asked again before "End call now"; the Privacy Policy still said "no
   other company's tracking tools" although YouTube's player is on host pages; the Community
   Rules made three promises of safety (g7a, g7b, g3, g5, g8).
5. **What was missing is now written:** calendars, the YouTube player, the two fee names, the
   card statement, moved calls, the automatic stops and what they do to members, a refund that
   cannot reach the card, a host's notes and reminders about customers, hosting in the United
   States, the right to object, and more.
6. **European Union, hosts: a pause must be decided by a person.** Directive 2024/2831,
   Article 10(5). It bites only where a country has made it law (Italy, Slovakia and Estonia by
   30 November 2026) and only if Connect counts as a "digital labour platform", which is
   arguable both ways. No wording cures it (g1 section 62, g7a section 15, g7b section 26).
7. **United Kingdom and European Union, customers: several things must be in view or pressed,
   not folded or implied.** The button that books a paid call must name the payment; "business
   or private person" must be in plain view; keeping a card needs its own unticked box; the
   introduction video may not load YouTube before a press; a post's "view" may not be counted
   from the device without a yes (g3 section 79, g1 section 74, g2 section 76, g5 section 85,
   g4 section 110). In the United States all of these are fine as built.
8. **Advertising email: one link must stop all of it.** United States law (15 U.S.C.
   7704(a)(3)) does not allow a "stop" that ends only one kind unless one choice ends every
   kind. All three kinds are switched off today (g6 section 115). The host's invitation email
   is advertising too and needs the postal address and a stop link (g3 section 100).
9. **YouTube's own rules bind every YouTube player on Connect**, also without a key: the "made
   for kids" look-up, no Connect box over a playing video, and stored names and pictures
   refreshed or deleted after 30 days (g5 sections 56 and 58, g4 section 78).
10. **A block from the host's pages says "cancelled at no charge" and then charges** when the
    person who blocks is also the customer of a booked call with the same person (g2 section
    88). Until the sentence is fixed that call should not be charged.
11. **Money that cannot be paid is never Connect's.** A refund that cannot reach a card, and a
    payout that comes back, fall under the unclaimed-property laws of the states (g2 sections
    80 and 81, g7b sections 30 to 32a).
12. **Stripe has not yet said yes in writing** to several things the app relies on. One letter
    can ask them all (below).

## What only the founder can do

**Before the first real user**

- Form the company. Put Stripe, the web address, the video, email and app-store accounts in
  its name. Then insurance.
- Put the lowest price back to US $5.00 or more (it is US $1.00 for the trial).
- Get a postal address. A post office box or a registered private mailbox in the founder's own
  name is valid until the company exists. It unlocks the three advertising emails.
- Get a telephone number that is answered or takes messages. Apple requires one in the app's
  terms; it is the new blank [SUPPORT PHONE].
- Register the name "Creator Blvd" (or the final name) as a trade name where the company is
  based, have it searched as a trademark, and set the same name on Stripe's statement line, on
  receipts, as the email sender and in the app stores. It is the new blank [TRADE NAME].
- Register a copyright agent with the United States Copyright Office; open the reporting
  account with the national centre for missing and exploited children; choose the arbitration
  provider and send it the clause (the research recommends NAM, with the AAA as fallback).
- Find out how the picture on the page for creators was made, and keep the proof: a licence, a
  signed release from both people, or, if a tool made it, a line that says so.
- Make the code repository private. It is still public.
- Keep a dated picture of every screen on which a person agrees to something or pays, each
  time its layout changes. With less text on the screens, this picture is the proof.

**One letter to Stripe, in writing**

- The nine questions of plan 78, above all the name on the card statement and who carries
  which fee.
- Does the holding limit (90 days outside the United States, 2 years inside) also count for
  money that waits in Connect's own balance for a host, and from which day?
- Does "Collect" (earnings that wait until the host asks) fit Stripe's payout rules?
- Are tips, and later contributions, covered by Stripe's licences as Connect uses Stripe?
- May Connect reverse transfers, and may Stripe debit a host's bank, in each host country?
- A call paid in several holds after it began; refusing prepaid cards for a call now only.
- The identity check: tell Stripe that Connect reads the document number to keep one ID to one
  account. And ask whether sending the selfie to Amazon for the face check before a call is
  allowed, since Stripe's terms forbid passing identity data to a third party.
- Who reports a returned payout as unclaimed property; two Stripe accounts for one person
  after a country change; the higher top price for one host.
- In Stripe's settings, fill in Connect's own support address, phone, email and web address,
  so that a host's home address does not reach a customer's bank.

**With an accountant**

- Before the first host in the European Union is paid: register in one EU country for the
  yearly report of hosts' earnings (DAC7) and for VAT on Connect's fee. Before the first
  private host in the United Kingdom is paid: UK VAT on the fee.
- Tax forms for hosts in the United States (Stripe's tools); tax on the sale in Australia, New
  Zealand, Singapore and Japan; how the payment processing fee is booked.
- Once a year: the list of money that could not be paid (hosts and customers), against each
  state's unclaimed-property period.

**Before people in the United Kingdom or the European Union are invited**

- A representative in the EU and one in the UK; the UK risk assessments for illegal content
  and for children; age checks that are more than a tick; the agreements translated before the
  app opens in a language there; and the app changes listed below.

**Google, YouTube, Meta, TikTok**

- Choose for YouTube's 30-day rule: a job that fetches each connected channel's name and
  picture again every 30 days, or a written question to YouTube.
- Before asking Google to verify the app: the company formed, the blanks filled, "Draft" off
  the Privacy Policy, the policy linked from the home page, and the use described to Google as
  the Privacy Policy describes it (also that channel names stand on public pages, and that a
  customer's account name is shown to hosts).
- Before Instagram or TikTok posts are built: ask Meta and TikTok for that exact use.

**Choices that are the founder's, where no law forces either way**

- One short line in view on the booking page that ending a call early still costs the whole
  booked time. It would restore most of the proof the removed second question gave.
- Three words on the waiting line of a call now ("camera will be on").
- One line in the confirmation email that confirming means agreeing to the terms.
- Whether readers that only collect text to train AI stay let in, or are kept out by one line
  in the robots file until Google has verified the app.
- Whether a refund request that arrives by email within the 24 hours counts like the button.
  The builder left that sentence out (Payment Terms 9.1).
- The narrower carve-out for injury caused by our negligence (Terms 17.3). The builder took it,
  for the most protection; keeping the old wording is safer before a judge and protects less.
- Whether the tip box opens with nothing chosen; whether a typed time comes back as a second
  way beside the calendar; whether the measuring member shows as a small dot in a call.

## What the app would need

Each of these is asked by a law or by a rule of Google, Apple or YouTube. **None is built, and
none was asked for.** They are listed so nothing is lost.

**Everywhere, or in the United States**

- One choice that stops every advertising email from Connect, before any of the three kinds is
  switched on; and the postal address and a stop link in a host's invitation email.
- The box shown to a person who blocks from her host pages must tell the truth about her own
  booked call, or that call must not be charged; and a block must stay free for a call booked
  before the person accepted a version that holds Payment Terms 6.1a.
- A member's yes to a higher monthly amount: the email says how to cancel; a yes in the last 7
  days of a month takes effect one month later; the record is kept 3 years (California and New
  York).
- "Nothing is owed" must not take the host's share back when the money was never owed or the
  member gave it up.
- "Report" and "Block" on a request that carries words (Apple's and Google's store rules).
- In the phone apps, read the store's age-group signal where a state law requires it (Texas,
  Utah, Louisiana; California from 1 January 2027).
- YouTube: the "made for kids" look-up before a video's player is offered; no Connect box over
  a playing video; names and pictures refreshed or deleted after 30 days; the word "YouTube"
  on the row of a customer's videos.
- If a tool made the picture on the page for creators: a line that says so (New York).
- The step on the page for creators: "from 24 hours after the call ends".
- The receipt number of a report to the national centre; refusing sign-up from embargoed
  places; a way to hold a conversation's messages when an authority asks; emails that are
  legal notices kept longer than two years.
- A way for staff to stop counting for one person who objects, and to give a customer a copy
  of a host's notes about him or delete them.

**For people in the United Kingdom and the European Union only**

- Hosts: a person confirms a pause before it takes effect; the pause email says in general
  words what the reports were about, and how to object, also the first time.
- The button that books or asks for a paid call names the payment ("Book and pay"), where the
  host sells as a business.
- "Business seller" or "Private seller. EU consumer rights do not apply." in view where a call
  is asked for and a membership is joined.
- An unticked box "Save this card for my next calls", or the card deleted after the call; the
  14-day sentence in view with its own tick.
- One email when a call now is agreed, before it starts.
- "Cancel within 14 days": the email states the day and time of the press; the second step
  reads "Confirm withdrawal"; time used after the press is not charged.
- The introduction video loads nothing from YouTube until a press on play.
- A post's "view" counted when the server sends the feed, not from a signal the device sends;
  visit counting, if ever switched on there, only after a yes.
- For a hidden or removed post and a refused photo: the reason, whether a person or the Service
  decided, and how to object.
- No invitation email to a person who did not choose such emails.
- A way for one host to keep her page out of search engines and AI readers.
- Before a language other than English opens: one sentence at sign-up, in that language, that
  the terms and the help are in English; for Germany, France and Quebec the agreements
  themselves in the language first.

**For hosts in Japan**: a way to show the seller notice, or the sentence that her details are
given on request.

## Wording that waits for a switch

Written and ready in the research files, and held back because the feature is switched off or
not built. Each goes into the version that is published just before its switch is turned.

- Connected Google Calendar, Outlook and Apple's Calendar: g6, section 91, changes 3b, 10b and
  14 to 16.
- One payment for a whole call now (plan 152, part 1): g2, section 99.
- The clause on a host's invitation email: g3, section 100.
- "stops advertising emails from us" in place of "stops such emails": g6, section 115, once
  one link stops every kind.
- A host's own switch against search engines and AI readers: g5, section 112.
- TikTok's key and Instagram captions: g5, 56-K.

## What a licensed lawyer still has to settle

The research files mark every point they could not settle. The largest:

- Whether Connect is a "digital labour platform" under each EU country's own law.
- Whether "agent of the payee" keeps Connect out of money-transmitter licensing in every state,
  above all for contributions (projects are switched off and should stay off until Stripe
  answers).
- The unclaimed-property law of the state the company is formed in, and of Delaware.
- Whether the arbitration provider will run the staged process for many claims as written.
- The unfair-terms rules of the United Kingdom and the European Union for the new clauses, and
  the laws of the six countries paid the second way.
- Every regulator's page that refused to be read (the UK Information Commissioner and Ofcom,
  California's and New York's official statute sites, Canada's and Australia's regulators):
  the laws themselves were read instead, and each such point says "not checked".
