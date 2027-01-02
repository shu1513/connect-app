# For the lawyer

Every point in the Connect app that a lawyer should look at, in one place.

**How this file is kept.** It was put together on 19 November 2026 from the plans (`plans/`) and
the record of what was built (`docs/module-record.md`). Each point names where it comes from, so
the full background can be read there. Whenever a plan raises a new point for a lawyer, it is
added here in the same change. Nothing here is legal advice: these are the questions, written by
the builder, not the answers.

**A first answer to every point (3 December 2026).** At the founder's request the builder went
through all 42 sections "as the lawyer" and wrote an answer to each, with the cases and laws it
rests on: `docs/legal/lawyer-review-2026-12-03.md`. A second, independent set of answers (Astra's)
is in `docs/legal/astra-review-2026-12-03.md`. New versions of the documents (2026-12-03, still
drafts) carry the changes. **Neither set of answers comes from a licensed lawyer.** The questions
below stay as they are: they are what a licensed lawyer is asked, and the two reviews are what
that lawyer can start from. The points the review itself raised are in section 43.

**A second answer to every point (23 December 2026).** At the founder's request every section was
researched again at the source, sections 44 to 116 for the first time, and seven documents got a
new version (2026-12-23; the Privacy Policy 2026-12-25). The answers, the wording and the links are in
`docs/legal/lawyer-review-2026-12-23/` (start with its `README.md`). **These answers do not come from a
licensed lawyer either.** The points that review raised are in section 118.

**The points added since then (31 December 2026).** Sections 119 to 149 were read against the newest
drafts, and five documents got a new draft (2026-12-31) with the wording that was still missing. Section 150
lists every sentence. No law was researched again for it, and no licensed lawyer has read it.

**A name changed (1 January 2027).** The row of the Hosting page that this file calls "Getting paid" is
named "Earnings" from that day (the founder's choice: the word Uber, Lyft and Airbnb use), and the box inside
it that this file calls "My earnings" has no heading of its own any more. In the phone apps the two screens
are "My payout account" and "Earnings". Sentences that send a host there now say 'under "Earnings"'. Three
of them are read by a person who goes on to delete her account (the three about earnings not collected yet, on
"Delete my account"): only the place they name changed, not what they say about her money. No document
changed. Older sections keep the names they were written with.

**Where the app stands.** Connect is not live. A customer books a private, paid, one-to-one video
call with a host. Hosts can be based in 33 countries (the United States, the United Kingdom and
most of the European Union among them); customers can be anywhere. There is no registered
company yet.

## 1. The three documents every user agrees to

- **First drafts now exist** (20 November 2026): the builder's drafts of the Terms of Service,
  the Payment Terms, the Community Rules, the Host Agreement, the Privacy Policy, a copyright
  and complaints policy and an identity-check notice. Since plan 46 they are shown on the site
  itself, each marked "Draft. Not in force yet." (the texts are in `src/legal/documents/`);
  Astra's own set is in `docs/legal/astra-drafts.md`. `docs/legal/README.md` lists the blanks,
  the choices made and the points where the two drafts differ. Every one of them needs a
  lawyer's reading, and a reviewed version with the blanks filled in is added as a new,
  published version; the drafts themselves are never edited. (One exception so far: section
  7.7 of the draft Host Agreement, changed on 30 November 2026; see section 32.)

- **The terms, the privacy page and the rules page are placeholders.** A lawyer has to write the
  terms and the privacy page and review the rules. (Plans 3, 5, 11.)
- **The two boxes at sign-up:** "I am 18 or older" and "I accept the terms". No date of birth is
  asked. Is that enough? (Plan 3.)

## 2. Money

- **The wording a customer agrees to when saving a card.** It covers placing a hold later,
  keeping the card until the call is over, and using it when the customer asks for more time
  during a call. Stripe requires clear consent. (Plans 4, 9.)
- **When money is taken, and refunds.** The terms must say: the charge for a call is taken one
  to two days after it; a customer can ask for a refund within 24 hours of the call; the host
  decides; a host cannot collect the money for a call with a refund request they have not
  answered. The waiting, cancelling and refund wording needs a look, especially for customers
  outside the United States. (Plans 2, 13.)
- **Hosts' money that nobody collects.** The founder decided not to send it automatically. How
  long may Connect hold money that hosts have earned? (Plan 14.)
- **How and when hosts collect their earnings** must be in the terms. (Module 12 in the record.)
- **Memberships** (a customer pays a host every month for talk time): monthly charges that renew
  by themselves (the wording before joining, the agreement, cancelling, the reminder), and paid
  time that expires. Some places treat prepaid value like a gift card, with their own rules on
  expiry. "Cancel now" and normal cancelling are worded apart and need reading. Memberships are
  on for every host from the first day, so this has to be settled before launch. (Plans 19, 20.)
- **Contributions to a host's project** (once or monthly, with no promised reward): the wording
  (never "donate"); the monthly agreement, and whether a yearly reminder is needed; that the email
  at the hold cannot always come three days before the money is taken, because a bank can shorten
  a hold. (Plans 23, 25.)
- **Tips after a call** (new, plan 44). A customer can give the host a tip after a call, from $2,
  paid by card, held for three days and then taken. The host gets the whole tip and Connect keeps
  nothing of it. What the card payment costs (2.9% plus 30 cents) is added on top for the
  customer as a "payment fee": a $5 tip costs $5.46. The total is shown before they pay.
  **Changed on 11 December 2026 (plan 117, section 70 below):** the fee is no longer added on
  top. The customer pays $5.00 and the host receives $4.55.
  - **The added payment fee.** In the United Kingdom and the European Union a business may not
    add a charge for paying by card, also not under another name; in the United States card rules
    do not allow one on debit cards, and some states have rules of their own. A fee that every
    payment carries, whatever it is paid with, is not such a charge, and Connect takes cards only.
    Is that enough? Must the fee be named or shown differently, or must Connect pay it itself for
    customers in some countries?
  - In some places the law says a tip must reach the worker in full (for example the United
    Kingdom's law on tips of 2023, and rules for employees in several US states). Hosts are not
    Connect's employees, and Connect keeps nothing of a tip. But the 25-cent charge when a host
    collects her earnings can fall on a collection that holds only a tip. Is that allowed?
  - Is the wording right: a tip is a thank-you for a call that took place, it buys nothing, and it
    is not a donation to a charity?
  - What is a tip for tax: the host's income like a call's price? Does sales tax or VAT apply to
    it in any of the 33 countries a host can be in?
  - Refunds of a tip are the host's decision once the money is taken. Is that allowed for
    customers outside the United States?
- **Money when someone deletes their own account** (new, plan 39; not built). A customer who
  deletes their account with a call booked would be treated as cancelling it themselves, so a
  late cancellation would be charged as usual. A host who deletes theirs would still be paid
  what they have earned. Is that allowed, and what must the person be told before they confirm?
  Plan 45 (parts 19 and 19b; not built) adds: the cost of each cancelled call is fixed at the
  moment the person confirms; a deleted host's earnings are sent to her payout account by
  Connect, without the usual 25-cent charge; money that cannot be sent (no working payout
  account, an open dispute) stays owed, with a reference she can claim it by. How long may
  such money be kept, and what must she be told? (Part 19b as built, behind the switch that
  is off: section 30.)
  **As built (plan 45, part 19; built, behind a switch that is off): the question is turned
  round.** The build charges nothing. When a person deletes their own account, every call of
  theirs that has not started is cancelled at no charge, a customer's as well as a host's,
  because the Terms of Service (24.1) say "calls you have booked that have not started are
  cancelled at no charge". Ben, with a call in ten minutes, can so escape one late-cancellation
  charge by giving up his account for good, and the host gets nothing for the time she kept
  free. Is 24.1 the wording to keep, or should a customer's deletion count as their own
  cancellation, with the late charge?

## 3. Safety and children

- **A report about a child.** What the law requires Connect to do, and how. In the United States
  there is a duty to report to the national centre (NCMEC) and to keep the evidence. Connect needs
  a way to file such reports before diary pictures go live, and the exact steps for the founder's
  page. (Plans 5, 23, 24.)
- **Pictures in a host's diary.** A picture a checking service flags is refused and deleted by
  the app alone, with nobody at Connect deciding about it. A picture shown after a check for
  nudity only may have been seen before its full check flagged it. A refused picture's file can be
  kept, unseen, until the child-safety tool has looked at it. Is each of these right? (Plan 23.)
- **Pictures sent to checking companies** (OpenAI, Microsoft, Sightengine): what the terms and the
  privacy page must say. (Plan 23.)
- **Intimate pictures shared without consent** (the US "Take It Down Act", removal within 48
  hours): does it apply to the diary, and to Connect as a whole? (Plan 23; messaging research.)
- **Someone under 13 or under 18.** Connect is not for children. What must happen when a report
  says a user is a child, and is age checking needed for customers? (Messaging research.)
- **How long reports and identity-check results are kept, and how to answer the police.**
  (Plan 5.)
- **What the site may promise about urgent reports:** only what Connect can really do. (Plan 5.)

## 4. What Connect keeps about people

- **Connection grades.** A grade of each person's connection is kept for 60 days for every call.
  With any refund request, a summary of those grades, the customer's sentence and the host's
  message are kept for a year. Connect sees that summary for every request; the two people only
  when the reason is the connection. The privacy page must say so. (Plan 13.)
- **A host's private notes about a customer.** In the UK and the EU a person can ask a company
  what it holds about them. Are these notes covered, and what should the rules tell hosts about
  writing them? (Plans 8, 32.)
- **A host's notes with a date about a customer** (new, plan 69 part 3, 1 December 2026). Besides
  the one notepad, a host can now write short notes about a customer with a day on them ("Sam
  has an exam on 12 Dec, wish him luck"), up to 300 characters each. A note shows on her own
  calendar on that day. Only she ever sees it: not the customer, not another host, not the
  founder's pages; it is in no email. It is deleted with either person's account, as the notepad
  is. This is more information a host keeps about a customer, and it can be personal (an exam,
  an illness, a birthday). The notepad's two questions apply to it as well. Since plan 69 part 6
  (1 December 2026) she also writes, reads and removes these notes in the phone apps. Nothing
  new is kept and nobody new sees one: the app is sent a note only as the host who wrote it, and
  no notification carries one.
- **A copy of a host's profile picture** from Instagram or TikTok, kept at the host's request.
  Meta's and TikTok's terms should be read with that use in mind. (Plans 29, 33.)
- **Suggested hosts** (new, plan 37). To choose which hosts to suggest, the app uses who follows
  whom (a call that took place makes the customer follow the host by itself, so this includes
  most people who called). It records which hosts each person was suggested, which of those
  cards they saw, and whether they opened that host's page from the card (plan 41; it decides
  whether a suggestion comes back or rests), for 90 days; and which suggestions they hid, for as
  long as the account exists. Is using this information for suggestions allowed as it is (in the EU and the UK: on
  which legal ground), what must the privacy page say, and must a person be able to switch
  personal suggestions off?
- **What a suggestion could give away** (plan 37). A host gets points from this only when at
  least three different people who follow one of the customer's hosts follow that host too, and
  the page never says why a host is suggested. In a very small community, someone who knows
  exactly who else follows their host could still guess something. And someone who makes two
  accounts of their own can supply two of the three people, and so learn that at least one more
  person follows the same two hosts (not who). To make that harder, an account only counts once
  it is at least three days old. Is three enough, and does this need saying in the privacy page?
- **Deleting your own account** (new, plan 39; not built). Apple and Google require that a
  person can delete their account and the personal details that go with it, except records
  the law says must be kept. Today an account can only be closed by the founder, which locks
  it and keeps almost everything. Which records must Connect keep, and for how long (paid
  calls and money, refund requests, reports, identity-check results, blocks)? Which must be
  wiped, and how soon? May Connect keep enough about someone it removed for breaking the
  rules to stop them signing up again?
- **The list of what deleting wipes and keeps** (new, plan 45, part 19c; built on 30 November
  2026 behind the switch that is off: what the build really does, and the questions that go
  with it, are in section 31). The
  builder wrote a first version, group by group: erased, kept without anything that says who,
  or kept for a reason and a time. It needs a lawyer's decision line by line. The builder's
  own first values: everything is wiped within 30 days of the request, **with three kinds of
  exception**: (1) reports about the person, whether still open or long closed, and pauses
  and blocks against them, kept 3 years; (2) the records of paid calls and money, kept for as
  long as tax and dispute rules need (to be named); (3) the texts and evidence of a refund
  request or bank dispute that is still open, kept until it is closed and then wiped. Also: there is no way back once a deletion is confirmed; and outside companies
  that hold copies (Stripe for ID checks and cards, the email and video services) are asked
  to remove theirs where they offer a way. Are these right?
- **The phone apps** (new, plan 39; not built). The privacy page must also cover what an app
  adds: the phone's address for notifications, what a notification shows on a locked screen,
  and the camera and microphone on the phone. Both stores ask for a form saying what the app
  collects; it has to match the privacy page.
- **Messages in the phone apps** (new, plan 45, part 17b; a plan only, not built). The apps
  would show the same messages as the website, by the same rules (section 8). Two things are
  new. First, a phone would be told "You have a new message." through Apple's and Google's
  notification services (and the company that passes notifications on to them); the
  notification carries no name and no word of the message, only two numbers made up by
  Connect (the notification's own, and one that lets a newer alert replace an older one for
  the same conversation on that phone). Must the privacy page name this? Second, Apple asks an app in which
  people write to each other for "a method for filtering objectionable material from being
  posted". Connect has reporting, blocking, limits and the founder's look at reported
  messages, but no filter on what is written. Is there anything in the law (not only in
  Apple's rules) that would require one for messages between two adults?
- **Legal documents in the phone apps** (plan 45, part 18; rewritten 30 November 2026 after
  Astra's check; nothing is built on it). The apps must show nothing of projects, diaries,
  contributions or tips. The legal documents speak about them, in sections of their own and
  inside paragraphs about other things (the terms of service, the payment terms and the Host
  Agreement all do). A person's acceptance names one document in one dated version, and a
  version's text is never edited once shown. So the earlier idea in this entry, an apps'
  version that leaves out "the parts that are only about projects", does not work: it does
  not reach the mixed paragraphs, and a shortened text is not the version the person
  accepted. The app already leads to legal text in **four** places:
  1. the last step of signing up, which links to the general documents;
  2. the ID check, which shows the Identity Check Notice inside the app;
  3. the report form, which links to the rules;
  4. Hosting: someone who applies to host from the app, and a host who is asked to accept a
     new version, opens the Host Agreement on the website from the app. That agreement
     expressly covers projects, diaries, contributions and tips.

  The question: how may a frozen, accepted version be shown in an app, or linked from it,
  when the app must show nothing of those features, so that both hold: the apps' rule, and a
  truthful record of which document and which version the person accepted? Is a link that
  opens the whole document in the phone's browser, outside the app, enough for both? And
  what must the apps additionally say about what an app collects (the phone's notification
  address, the camera and microphone)? Until this is answered, the Account screen in the
  apps has no legal links of its own (the website's account page has none of its own
  either: its seven links are in the footer every page has).
- **Saving a card, and the ID check, in the phone apps** (new, plan 45, part 06; built, not
  live). Before a paid request is sent from the app, the customer ticks the same box, with the
  same words and the same recorded version, as on the website. The card is then typed into
  Stripe's own sheet, which adds a line of Stripe's own under the card ("By providing your card
  information, you allow Connect to charge your card for future payments in accordance with
  their terms"). Do the box's words and Connect's terms cover what that line says? The ID check
  opens Stripe's page in the phone's browser over the app; Stripe asks there for its own yes
  to the photo and the selfie. Is anything more needed from Connect before that page opens?
- **Accepting the Host Agreement from the phone app** (new, plan 45, part 14; being built).
  Someone who applies to host in the app is shown the Host Agreement's name as a link that
  opens the agreement on the website in the phone's browser, ticks "I have read and accept",
  and the app sends back the name and version it was shown, which the server records (and
  refuses if that version is no longer the current one). No sentence of the agreement is shown
  inside the app. The app's first step after signing up does the same with the general
  documents. Is a link out of the app, a tick and the recorded version enough for the Host
  Agreement to bind? (The open question above, how legal text may be shown inside the apps,
  is not touched by this: nothing of it is shown there.)
- **Photos sent to checking companies from an app** (new, plan 45, part 14; built, not live).
  Apple asks for a person's plain yes before personal data goes to another company, a company
  that checks pictures by machine included. The app asks once, before the first photo is sent
  or taken from an account: "Before anyone sees your photo, our copy of it is checked
  automatically, to keep out pictures that break the rules. For that check our copy is sent,
  without your name or anything else about you, to these companies: OpenAI, Microsoft (Azure
  AI Content Safety) and Sightengine. Do you agree to that?" ("I agree" / "Not now"). The yes
  is kept on the phone only; nothing of it is recorded on the server. Is the sentence right,
  must the yes be recorded, and does the website need the same step?
- **How long records are kept, in general.** (Plan 5.)

## 5. Emails

- **Emails to followers** ("a host you follow is available", "a new diary post"). US law asks for
  the sender's postal address in such an email, and there is no registered company yet, so these
  emails are built but switched off. Before they are switched on: the address, and a look at the
  emails for the UK and Europe. (Plan 31.)
- **Fewer emails about calls (plan 140, 16 December 2026; asked for by the founder; built).** To
  annoy people less, seven emails are no longer sent. A customer who asks for a booked call gets
  no email saying the request was sent: the page says it. A customer who asks for a call NOW gets
  no email when the host accepts or cannot take it: the page and the phone app say it. A host gets
  no email after pressing "Accept", none about a request for a call now, and none before a request
  runs out. Of three reminders before a call only "In an hour" is still an email. Still emailed: a
  host's yes, no or proposal for a booked call, every cancellation and move, everything about a
  card, and every email about money. Questions:
  1. In the UK and Europe a seller on the internet must confirm that an order was received. Is
     the page a customer lands on after asking enough for that, with no email?
  2. A call now is agreed and paid for with no email at the moment the host accepts. The customer
     is emailed about the money after the call. Must something be sent to him, in a form he can
     keep, at the moment the call is agreed?

## 6. Countries

- **Which countries must not be served.** (Plan 5.)
- **The United Kingdom:** the Online Safety Act has no exemption for small services. Private video
  calls between users are likely covered. A written risk assessment may be needed before UK users
  are let in. (Plan 27; messaging research.)
- **The European Union:** the rules for online platforms (the Digital Services Act) and for
  personal data (GDPR). (Plan 27.)
- **Consumer rules** in the UK and the EU for memberships and monthly contributions. (Plan 27.)
- **Tax:** VAT on Connect's fee; whether Connect must report what hosts in the EU and the UK earn
  to the tax offices there; tax papers for hosts abroad (with the accountant). (Plan 27.)

## 7. How hosts are ordered and suggested (new, plan 37)

- **Explaining suggestions to customers.** The EU's Digital Services Act (Article 27) makes
  online platforms explain, in plain words, the main things that decide what is suggested.
  Article 19 exempts micro and small companies: fewer than 50 staff, and a yearly turnover or a
  balance sheet total of no more than 10 million euros, counted together with linked and partner
  companies. Does the exemption fit Connect? If the rule applies, the explanation has to be in
  the **terms**, not only beside the row. The app shows a short "Why these hosts?" explanation
  in any case.
- **Explaining the order to hosts.** A separate EU rule (the Platform-to-Business Regulation,
  2019/1150, Article 5) may require the **terms** to tell hosts the main things that decide how
  they are ranked. The builder found no exemption for small companies for that article (to be
  confirmed). Does it apply?
- **Search** orders hosts by how well the name matches. If the rule above applies, the terms
  should say that too.
- **A short list of hosts for visitors (plan 75, part 7; built on 2 December 2026).** The
  founder decided on 1 December 2026 that someone who is not signed in sees up to six hosts
  under the search box, on the website's front page and on the phone apps' Search screen. It
  is under the heading "Hosts to explore". In the apps a signed-in person sees it too, before
  typing anything; their own page and any host with a block in either direction are left out.
  This is a third place where hosts stand in an order. The order: hosts who are available
  right now first, the other places by a draw that is the same all day and made anew the next
  day (the day changes at midnight on the world clock, UTC). Ratings, followers and price play
  no part, and nothing about the visitor is used. Only hosts the search can find are in it,
  who have weekly hours open to everyone and, if they charge, have getting paid set up. If
  either rule above applies, must the terms describe this order too?

## 8. Messages between hosts and customers (plan 49, built on 26 November 2026)

A host and a customer can write short text messages to each other, around a call and, from the
host's side, afterwards too. The messages are stored by Connect as plain text. Proposed wording
for the Terms, the Community Rules and the Privacy Policy is in
`docs/legal/messages-proposed-wording.md`, and a draft of what the founder does when a report
suggests a child or exploitation is in `docs/legal/when-a-report-suggests-a-child.md`. Both need
a lawyer's read before Connect opens to real people. The research behind them is in
`docs/research/messaging/compared.md`.

- **The duty to report.** Once Connect stores private messages, when must it report to the
  national centre (NCMEC), what must a report hold, how fast, and for how long must what was
  reported be kept? Is anything owed for people outside the United States? The app sends nothing
  by itself; a person does.
- **Keeping messages.** The app deletes a message 12 months after it was sent. Is that a period
  Connect may promise, and is it long enough? What is kept with a report is never deleted by the
  app: how long must and may that be kept?
- **Staff reading messages.** The app shows the founder a part of a conversation only when one
  of its two people reported a message in it, and records every look. Is the proposed wording in
  the Terms and the Privacy Policy enough as the people's agreement to that? Must it say more
  about handing messages to the authorities?
- **Not end-to-end encrypted.** Is saying so plainly, as the proposed wording does, enough?
- **Intimate pictures** (the law on removing them within 48 hours): messages are text only. Does
  that law reach a description in a message, and does it ask anything of the message feature?
- **A host writing first.** A host can write at any time to a customer she has had a call with.
  The customer reads it inside Connect; no email is sent about it (the founder's decision). Is a
  message like "I have a time free on Thursday" advertising under the rules for commercial
  messages (in the United States and, for customers there, the UK and EU)? If so, what must the
  customer have agreed to beforehand, and is his switch for each host enough as the way out? And
  if Connect later sends an email that only says "a message is waiting", with a "Book a time"
  link: does that email need the postal address and the stop link that advertising email needs?
- **Customers in the UK and the EU.** The UK's online safety law has no exception for small
  services, and private video calls between users are already under it. Do messages add duties
  (a written risk assessment, a way to complain), and must anything be in place before a UK or
  EU customer can write?
- **A child.** What must Connect do when it learns that a person who wrote messages is under 18,
  or under 13? (Section 2 asks the same for calls.)
- **"End call and report".** Answered by plan 51 (26 November 2026): the button is now "End call
  now", which ends the call and then offers "Report", "Block" and "Neither". The draft documents
  still describe the old button until their new versions are in. See section 25.

## 9. The company and the founder (new, legal review of 20 November 2026)

Sections 9 to 14 come from a read of the whole app on 20 November 2026, done to find what the
sections above leave out. The places in the code are named so each point can be checked.

- **There is no company, so the founder answers for everything in person.** Every refund, every
  bank dispute, every claim after a bad call would be against the founder's own money. Which kind
  of company, registered where, and is it in place before the first real user? Which accounts must
  then be in the company's name (Stripe, Meta, TikTok, Google, the web address, the video, email
  and picture-checking services)?
- **Who owns the app.** `LICENSE` names the founder in person. Much of the code was written with
  AI tools. What must be signed so that the company owns the code, the name and the look, and how
  far can code written this way be protected at all?
- **The name "Connect".** It is an everyday word, and other companies use it (Stripe's own product
  for paying hosts is called "Connect"). Can the name be protected, and could someone else stop
  its use?
- **Insurance.** Which cover is sensible before launch: for a data leak, for mistakes in the
  service, for general claims?

## 10. What the terms have to do (new, legal review of 20 November 2026)

- **The protections themselves.** Section 1 says a lawyer writes the terms. The parts that protect
  Connect are: a cap on what Connect can owe, "as it is" with no promises, the user paying for
  claims they cause, disputes settled one by one in arbitration and not as a group (in the United
  States), and which country's law applies. How far do UK and EU consumer rules cut these back?
- **Proof that a person accepted.** The app keeps the moment and the version name
  (`termsAcceptedAt`, `termsVersion` in `src/db/schema.ts`; written in
  `src/app/welcome/actions.ts`). It does not keep the text of each version, and one tick covers the
  rules, the terms and the privacy page together. Is that enough proof in a dispute, should each
  version's text be kept, and in the EU should the privacy page be something a person is told,
  not something they "accept"?
- **Who the customer's contract is with.** Connect takes the customer's money into its own Stripe
  account and passes the host's share on later (`src/lib/payments/hold.ts`,
  `src/lib/payments/actions.ts`, the transfer). So to the bank and to the card companies Connect
  is the seller. Yet the host gives the call and decides about refunds. The terms must say who
  sells what: is Connect the seller, or the host's agent for taking payment? The answer decides
  who owes the refund, who answers under consumer law, and who owes sales tax or VAT.
- **A separate agreement for hosts.** Nothing a host accepts today is about hosting. Points for
  it: a host works for herself and is not an employee; she handles her own taxes; she lets Connect
  show her name, photo and diary; Connect may take back money from her later earnings when a bank
  dispute is lost after she collected (`src/lib/payments/disputes.ts`: today a lost dispute is
  "settled by hand"); no taking payment for a Connect call outside Connect; how an account is
  paused or closed.
- **Pausing and closing a host's account, in the EU.** The Platform-to-Business Regulation asks
  for reasons in writing, 30 days' notice before closing in most cases, and a way to complain.
  The paused page gives the reason and an email address (`src/app/paused/page.tsx`). The email
  that tells a host her page is suspended gives no reason at all
  (`src/lib/profiles/decision-email.ts`), and a suspension ends her memberships and contributions.
  What must each message say, and what must the terms add? (Section 7 raises the same regulation
  for ranking only.)
- **Advice given on calls.** The rules page describes Connect as "advice, coaching, or a chat" and
  says talking about health is fine (`src/app/rules/page.tsx`). A host may give health, money or
  legal advice with no training. What must the terms and the pages say so that Connect does not
  answer for it, and should the rules forbid presenting oneself as a doctor, lawyer or adviser
  without being one?
- **"Every host's ID is checked."** The front page promises this (`src/app/page.tsx`), and the
  code does require it before a host is approved (`src/lib/profiles/profiles.ts`). The check
  proves a name and an age, not good character. Should the terms say it is not a background check
  and not a promise of safety, and is the sentence safe as it stands?
- **Quarrels between a host and a customer.** What is Connect's part, and what must the terms say
  so that Connect is not made the judge or the payer?
- **Recording.** The rules forbid recording, and the app records nothing (no recording is started
  anywhere in `src/lib/video/livekit.ts`). Connect cannot stop a person recording with their own
  device. In some US states and countries recording a call in secret is a crime. What should the
  terms say?

## 11. More on money (new, legal review of 20 November 2026)

- **Holding hosts' money, and licences.** Section 2 asks how long Connect may hold earnings nobody
  collects. The wider question: does holding other people's money for an open-ended time need a
  money-transmitter licence in US states, and does Stripe's own agreement set a limit? What is the
  safe design (a time limit, automatic sending)?
- **US tax forms for hosts.** The code has nothing about tax. Because Connect takes the money and
  pays hosts, who must send hosts in the United States their yearly tax form (1099), from what
  amount, and which form must a host fill in first (W-9, or W-8 abroad)? Stripe can do part of
  this; it has to be switched on. (With the accountant.)
- **A booked call and the 14-day right to change one's mind** (UK and EU). A customer there can
  usually cancel a service bought online within 14 days, unless they agreed that it starts
  earlier. What must the booking page say and collect for calls, memberships and contributions?
- **Prices shown in full.** For a call the customer pays the host's price and Connect's fee comes
  out of the host's share, so nothing is added at the end. For a tip a "payment fee" is added on
  top (section 2). California's law on prices shown in full (SB 478) is one more rule to test that
  fee against.
- **Stripe's own yes.** One-to-one paid video calls with online personalities can look like adult
  services to a payment company. Has Stripe been told exactly what Connect is, and has it agreed
  in writing? An account closed after launch would freeze everyone's money.

## 12. More on what Connect keeps about people (new, legal review of 20 November 2026)

- **The face match in the ID check.** The check compares a selfie with the ID
  (`require_matching_selfie` in `src/lib/safety/identity.ts`). Stripe does it and Connect keeps
  no picture. Several places have strict rules on face data (Illinois, Texas and Washington in the
  United States; the EU and the UK). Is Stripe's own consent screen enough, or must Connect ask
  and publish a policy of its own?
- **The outside companies.** Personal details go to Stripe, the video service (LiveKit), the email
  service (Amazon Web Services since plan 110, see section 64), the picture checkers (OpenAI, Microsoft, Sightengine), Google, Meta, TikTok,
  YouTube, and the companies that will run the site and its database. Is a written data agreement
  needed with each, and what covers details leaving the EU and the UK?
- **A representative in the EU and in the UK.** A company outside them that offers its service to
  people there usually has to name one. Does Connect?
- **Things the app keeps that the privacy page does not mention.** Each login keeps the internet
  address and the browser (`session` in `src/db/schema.ts`). The emails the app sends about
  bookings and money are kept in full with no end date (`email_outbox`); only login emails are
  emptied once sent, and emails about a refund request after a year. Most records have no end date in the code at all.
- **Cookies.** The app sets only the cookies it needs to log in and to connect an Instagram or
  TikTok account, and Stripe sets its own on payment pages. No tracking or advertising tools were found. Does that mean no cookie banner is needed
  in the EU and the UK? (Adding any tracking tool later changes the answer.) **Since plan 72 Connect
  counts visits to host pages itself, without a cookie: see section 39, point 2.**
- **A data leak.** What must be done, and how fast (72 hours in the EU and the UK; each US state
  has its own rule)? A written plan is needed before launch.
- **The code is public.** The repository is public on GitHub, with the plans and this file. Is it
  wise to publish a list of open legal questions and the way the safety checks work? Would this
  file be better kept private, and written with a lawyer?

## 13. Things other people own (new, legal review of 20 November 2026)

- **Copyright in what hosts post.** Diary pictures, texts and photos can belong to someone else.
  In the United States a site is protected only if it has registered a contact person with the
  Copyright Office, takes reported material down, and closes the accounts of people who do it
  again. None of this exists yet: the report form has no reason for copyright
  (`REPORT_REASONS` in `src/lib/safety/reports.ts`), and only a person with an account can send a
  report, so an owner from outside cannot. In the EU the
  Digital Services Act asks every hosting service, small ones too, for a way to report illegal
  content, a written reason when something is taken down, and a named contact. What is needed?
- **The right to use what hosts post.** The terms need the host's permission for Connect to store
  and show her pictures and texts, and to make the checked copies.

## 14. Other points (new, legal review of 20 November 2026)

- **Customers "can be anywhere".** Section 6 asks which countries must not be served. To add: the
  code blocks no country for customers. The United States forbids doing business with people in
  some countries and with named persons. Is relying on Stripe to refuse those cards enough?
- **Showing that the rule against sexual content is enforced.** The rules forbid it. Pictures
  are checked by machine, but on a call it is found only when someone reports it. US law (FOSTA)
  and Stripe both look at what a site does, not
  only what it says. What record of reports and actions should Connect keep to show it acts?
- **Ratings.** Only a person who had the call can rate, and only averages are shown. Is anything
  else needed under the US rule against fake reviews (2024)?
- **People with disabilities.** Do the US law (ADA) and the EU's accessibility law (in force since
  June 2025, with an exemption for very small companies) ask anything of the site at launch?
  One known gap (16 December 2026, the founder's decision): in "Propose another time" a host
  adds extra times by tapping or dragging on a calendar. The typed way to add a time, which
  was there for someone who cannot see the calendar or uses only a keyboard or a screen
  reader, was removed because it confused everyone else. Such a host can still send the
  proposal with her open hours, but cannot add an extra time. A customer who asks to move a
  booked call has to mark at least one time, so such a customer cannot propose a new time
  for a booked call at all. Does a way without the calendar need to come back before launch?

## 15. From the second review (new, 20 November 2026)

A second, separate review of the whole app was made the same day by Astra (GPT). It agreed with
the points above. These are the points it added. Each was checked against the code before it was
written here.

**Where the app does not do what it says, or what the law would expect**

- **A person the ID check finds to be under 18.** As found, such a person kept full use of the
  app: the result was saved, but the gate looked only at the two ticked boxes. **Changed the same
  day:** the app now pauses the account by itself when it reads that result from Stripe
  (`pauseUnderage` in `src/lib/safety/reports.ts`). Their waiting requests end, their calls that
  have not started are cancelled at no charge, they are told why and where to write, and the
  founder is told by email. (Two cases apart: an admin's own account is not paused, only logged;
  an account paused already keeps its pause and its reason, and the founder is told.) Still to decide: is a pause enough, or must the account be closed and
  its details removed? What must be done about calls that person already had, and about the hosts
  on them? If the check was wrong (a misread ID), is lifting the pause by the founder enough?
- **"Remove and report" does not report.** The founder's button locks the picture and writes a
  line in the log (`lockAndReport` in `src/lib/projects/moderation.ts`). The report to the
  authorities is made by hand, and the app only notes the time the founder says it was made.
  Should "reported" need proof, such as the receipt number? Hosts' and customers' photos are not
  under the child-safety tool at all yet (`src/lib/projects/child-safety.ts` says so).
- **"Only the host sees it."** The booking form said this about the customer's note. When either
  person reports the other, the note is copied into the report, which the founder reads
  (`src/lib/safety/reports.ts`). **Corrected the same day:** the form now says the host sees it,
  "and Connect only if one of you reports the other" (`src/app/h/[handle]/book/page.tsx`). Is
  that wording right?
- **The ID page** said Stripe tells Connect "only" that the person is real, 18 or older, and the
  name. In fact the server reads the full date of birth from Stripe to work out the age, and does
  not keep it (`src/lib/safety/identity.ts`). **Corrected the same day:** the page now says so
  (`src/app/identity/page.tsx`). Is that wording right?
- **The tick box for a monthly contribution** said the money is taken "three days later each
  time", while the lines beside it said a bank can make that shorter. **Corrected the same day:**
  the box, and the email that repeats it, now add "or sooner if my bank shortens the hold"
  (`src/lib/contributions/wording.ts`). Is that wording right?
- **The time to ask for a refund runs from the start of the call, not its end**
  (`moneyTiming` in `src/lib/payments/rules.ts`), and a short card hold can cut it shorter.
  Section 2 above says "within 24 hours of the call". The terms must give the real rule. Also:
  once the host has collected, the customer is sent to support with no set way to be paid back.
  Who pays then?
- **Refund texts are wiped after one year, whatever is going on** (`forgetOldRequests` in
  `src/lib/refunds/requests.ts`). If a bank dispute or a court case about that call is still
  open, the evidence goes too. Is a "keep this, there is a case" switch needed?
- **Accepting the terms again overwrites the first record.** Only the latest moment and version
  are kept (`src/app/welcome/actions.ts`), and the form does not say which version the person was
  looking at. So Connect cannot show what someone accepted last year.

**Wider questions it added**

- **Are hosts really self-employed?** Connect sets a lowest price, approves and suspends hosts,
  and forbids payment outside the app. Tests such as California's, the UK's "worker" status and
  the EU's new platform-work law look at control like this, not at what the contract says. This
  needs its own look, country by country.
- **Large sums and money laundering.** A single contribution can be up to $100,000, and a tip
  with its payment fee has the same ceiling (`src/lib/contributions/rules.ts`). Two people working together
  could move money this way. Are lower limits needed, and does Connect have duties of its own
  beyond Stripe's checks? The sanctions question in section 14 also covers named persons, not
  only countries, and hosts already approved in a country later taken off the list.
- **Canada, Switzerland, Norway and Liechtenstein** are in the host list too
  (`src/lib/profiles/countries.ts`). Their privacy, tax and email laws (Canada's anti-spam law
  among them) are not on this list yet.
- **Time that expires in a membership.** When a month's unused time expires, the money is split
  between the host and Connect (`src/lib/membership/months.ts`). That Connect earns from expired
  time matters for the gift-card and unclaimed-money rules in section 2.
- **What a host writes in her diary.** She could call the project a charity, or promise a return
  on the money. Either changes what the law thinks a contribution is (charity rules, investment
  rules). Should the rules forbid both, and should Connect keep a copy of the page as it was when
  someone paid?
- **Sexual exploitation and urgency.** A report of "nudity or sexual content" is not marked
  urgent, while threats and "under 18" are (`REPORT_REASONS` in `src/lib/safety/reports.ts`).
  Is a separate, urgent way needed to report being pushed or forced into sexual acts?
- **Automatic renewals in the United States.** The national "click to cancel" rule was struck
  down by a court in 2025 (to be confirmed), so the state laws, California's first, are what
  count. Section 2 should be read with that in mind.
- **The invitation to a membership is an email with a price in it**
  (`src/lib/membership/emails.ts`). Is it an advertisement in law, which needs the sender's
  postal address and a way to stop, like the follower emails in section 5?
- **Someone who is not a user** (a person being impersonated, or shown in a picture without
  consent) cannot use the report form: it needs an account. Such a person can only write to the
  support address shown on the site, which is still a placeholder. A manager or agency running a
  star's account raises the question of who really has the right to sell calls under that name.
- **Stars are not a safety mark.** A call ended with the old button, "End call and report", cannot
  be rated (one ended with "End call now" can, since 27 November 2026: section 25), and a new host starts
  with an assumed rating when hosts are ordered (`src/lib/ratings/rules.ts`,
  `src/lib/suggestions/rules.ts`). Should the pages say what a star average does and does not
  show?
- **Security duties.** The full text of every message from Stripe is kept
  (`src/app/api/stripe/webhook/route.ts`). Which card-industry form (PCI) applies, and is the
  video service set so that it records nothing? That cannot be seen from the code.
- **Tips are switched on unless the founder switches them off** (`tips_off` in
  `drizzle/0047_tips.sql`). Given the open questions on the payment fee, should they start off?
- **Requests from the police and courts.** Beyond section 3: how to check a request is real,
  what may be handed over without a court order, and who decides.
- **The phone apps and the stores' own payment rules.** Apple and Google allow outside payment
  for a live call between two people. They may not allow it for memberships or tips. (The plans
  cover this; it was missing here.)
- **Software from others.** One building block for pictures (libvips, inside `sharp`) has a
  licence with conditions of its own (LGPL). Do they matter for the phone apps?

## 16. Bank disputes handled by the app (new, plan 47)

From `plans/47-bank-disputes.md`. The app answers a bank dispute by itself (built, parts 1 and
2), and takes a share back from a host after a lost dispute (built, part 3).

- **What is sent to a bank without a person looking first.** To fight a dispute, the app sends
  the customer's bank, through Stripe: the customer's name and email address, since when they
  have an account, when they and the host
  joined and left the call, what they paid, the version of the terms they accepted (only once
  a published version exists), and any refund request with its answer. When the bank's reason is that the
  cardholder did not make or does not recognise the payment, and only then, it also says how
  many earlier payments of the same account Connect has no dispute on record for (when there
  are any). As built it sends no internet address and no device. Does the
  privacy policy say this clearly enough (payment terms draft, section 9.7, says only "we may
  give the bank our records")? Is anything in that list more than a bank should get?
- **A statement written by a machine.** The letter to the bank is put together by the app from
  its records and goes out in Connect's name, at once and for good. Who answers if a fact in it
  is wrong, and should a person see it first above some amount?
- **The host decides whether Connect gives in.** The host gets 24 hours to choose "give the
  money back" or "fight it"; no answer counts as "fight". Does that fit the role Connect wants
  (the host's agent for taking payment, section 9)? Must the host agreement say that silence
  means Connect answers the bank, and that giving in costs the host their share?
- **Taking a share back at Stripe.** When a dispute is lost after the host collected, the app
  tells the host, waits 14 days and then reverses the transfer at Stripe. The host's Stripe
  balance can go below zero; Stripe makes that up from later payments and, in some countries,
  by debiting the host's bank account. Is section 9.4 of the host agreement draft enough for
  that in each of the 33 countries? Are 14 days enough notice under the European rules for
  platforms (section 9 above)? What must the notice say? As built, the notice says which
  payment, that the bank decided for the customer, how the amount is worked out (the whole
  share, or the same part as the bank took of the charge), from which date Stripe is asked,
  that nothing is taken before, that the bank's fees are not charged to the host, and where to
  object. An objection is honoured by a person: the founder cancels the take-back. The app does
  not say where Stripe gets the money from beyond "your Stripe balance". If the bank later
  decides the other way after the amount was taken, the app does not give it back by itself:
  the founder and the host are told, and the founder sends it by hand. Is that enough?
- **A customer kept from paying.** While a chargeback is open the customer cannot start a new
  payment; if the bank decides for them after Connect sent proof that the call took place, it
  stays that way until the founder allows it again. May a customer be treated so for using a
  right their card gives them (in the United Kingdom also a right by law for credit cards)? The
  payment terms draft speaks only of a pause while the dispute is open.
- **Two sentences in the drafts that must change before they are published.** Payment terms
  9.7 must say what is built: while a chargeback is open the customer cannot start a new
  booking or payment, what they have already booked goes on, and after a dispute the bank
  decided for them although Connect had sent its record it stays so until Connect allows it
  again. Host agreement 9.1 must say that the host is asked to choose within 24 hours, that no
  answer means Connect sends its record to the bank, and that "give the money back" means the
  host's share of that payment is gone. The app's code did not change the drafts; the wording
  is the lawyer's.
- **How long things are kept.** The proof that was sent is kept with the dispute, and the
  messages Connect writes to a person are kept in the app ("Messages"). For how long may each be
  kept, and what happens to them when an account is closed?

## 17. Telling people about new terms (new, plan 46 part 2, 20 November 2026)

How it is built: a new version of a document is put on the site at least 30 days before its day;
the page of the current version says so; everyone it concerns is sent one email with the day, a
sentence about what changes, and a link to the new text; from the day on, each person is asked to
accept at their next visit (hosts on their Hosting page). The app keeps, for each email, when it
was written and when it was sent. (Changed by plan 91, 6 December 2026: a host is now asked on
one screen the next time she opens Connect, and a coming version is no longer shown on the
Hosting page or at sign-up; see point 51.) Questions:

- **Is that enough to change the terms for people who signed up under the old ones**, in each
  country hosts are in? In particular for prices and money rules, and for consumers in the EU and
  the UK, where a change by notice alone can be an unfair term.
- **From when do the 30 days count:** from the email being sent, or being received? The app
  counts from the sending.
- **An address that no longer works.** The email is then not sent again, and the app does not
  treat that as a notice that failed. Is the notice on the site enough for that person?
- **A person who signs up, or becomes a host, inside the 30 days** accepts the current version,
  is shown the coming one on the same page, and gets the email at once. They get less than 30
  days. Is that all right, since they knew before they agreed?
- **The Privacy Policy is told and not accepted.** Is telling enough where the change needs
  consent (a new purpose, a new kind of information)?
- **A person who does not agree** is told to stop using Connect and to ask for the account to be
  closed. What about a booked call, a membership month that has begun, or money a host has not
  collected, on the day the new version starts?
- **The first published version** follows a draft that was never in force, so no 30 days are
  given for it. People who signed up under the draft are asked to accept it at their next visit.
  Is there anything they should be told beyond that?

## 18. A higher top price for one host (new, plan 48)

From `plans/48-top-price-per-host.md`. Every host can charge up to $1,000 for 15 minutes. The
founder can let one host charge up to $2,500, and take that away again. This is built.

- **The agreement names no highest price.** The Host Agreement (6.1) says a host sets a price
  and names only the lowest one. Must it say that there is a highest price, that Connect can
  give one host a higher one, and that this is Connect's choice alone?
- **Connect lowers a host's price.** When the founder lowers or takes away a host's higher top
  price, the app sets the host's price down to the new limit at once and tells the host by
  email. Calls already booked keep their price. The agreement says the host chooses the price
  (the summary, and 6.1), and that hosts work for themselves. May Connect change a price this
  way, with what notice (the European rules for platforms, section 9 above, ask for notice of
  changes), and does it weaken the statement that the host is independent?
- **Treating hosts differently.** One host may charge more than another, by the founder's
  choice. Does that need a stated reason or stated criteria (again the European rules for
  platforms, which ask a platform to explain different treatment)?
- **Very large payments.** One call can now cost up to $60,000 (6 hours at $2,500), held on the
  customer's card before the call. Does a payment of that size bring duties that smaller ones
  do not: checks on where the money comes from, reports, a cooling-off right that is harder to
  give up (section 11 above), or a limit under consumer credit rules where the card is a credit
  card? Stripe does the payment checks today; is that enough?

## 19. Two end dates that are now built (new, plan 46 part 4, 20 November 2026)

- **Emails:** two years after an email was sent, the app removes its text, its subject, the
  address it went to, its extra headers, the note of an error and the sending service's number.
  Its key, which can hold the numbers of the people it was about, is replaced by one that names
  nobody. It keeps that an email of that kind was sent, and when. Is two years right, or should the proof
  that a legal notice was sent (new terms, a payment reminder, a decision about an account) be
  kept longer, with its text? Today the notice of new terms is emptied like any other email.
- **Counters of repeated login attempts** are kept by internet address and deleted seven days
  after the last attempt. Is an internet address personal information here, and is seven days
  right?
- **Login records** (with the internet address and the kind of browser) are deleted twelve
  months after they ran out. A login that is still used keeps moving its end forward, so the
  twelve months count from the last time it could be used. Is that long enough for looking into fraud, and short enough?
- Every other period in the Privacy Policy's table is still a proposal and nothing deletes those
  records: payments, what a person agreed to, reports and blocks, identity-check results,
  backups.

## 20. Taking money back from a host: the notice and the objection (new, plan 46 part 3a, 21 November 2026)

How it works since this change, for a share a host had collected before a bank dispute over it
was lost (and, once built, for a refund Connect gives after she collected):

- She is told in writing, in the app and by email: which payment, why, how the amount is worked
  out. **The 14 days count from the email's arrival** (the later of the moment it was
  handed to the sending service and the moment that service reported it as delivered), not
  from when the app wrote the debt down, **and nothing is taken unless that service has
  reported the email as delivered** and never as bounced. Otherwise the founder is told and can
  send the notice again.
- **She can press "I think this is wrong"** and write why. Nothing is taken then until the
  founder has decided: call it off, or answer her in writing and take it after all, no earlier
  than the first day named and no earlier than 3 days after that answer arrived. She cannot
  object a second time in the app; she can still write to support.

Questions:
- Is "handed to the sending service, and later reported as delivered" the right proof that she
  was told? A message is also on her Messages page in the app from the first moment.
- An objection sent by email stops the taking only once a person at Connect has put a hold on
  it; the notice says so and points to the button. Is that fair notice of how to object?
- Are 14 days, and 3 days after an answer, enough in each country hosts are in?
- When the notice cannot be delivered at all (an address that no longer works), may the money be
  taken after notice in the app alone? Today the app does not.
- Should the Host Agreement's section 9.4 describe the objection and the answer, and say that a
  second objection goes to support?

## 21. A refund by Connect after the host collected, and what she then owes (new, plan 46 part 3a, 21 November 2026)

How it works since this change, for a call's payment (for a contribution or a tip it is not built: see the end of this section):

- Once a host has collected her share, **only Connect can refund the customer**. The founder
  names one of the grounds the Host Agreement gives for deciding in the host's place (sections
  8.3 and 8.4) and adds a sentence; the host is told both. The customer is paid back from
  Connect's own money at once.
- **The host then owes what her share of that payment lost**, never more than was really sent
  to her. She is told in writing, and after 14 days Stripe is asked to take it back out of what
  it sent her, by the same rules as section 20 (the notice must have arrived; she can object;
  an answer gives 3 more days).
- **Only under a published Host Agreement she had accepted before the charge.** If the version
  in force when the customer's card was charged was a draft, or she accepted it later, the debt
  is written down and she is told, but the app never takes it. The founder can call it off
  (Connect carries it) or record that it was settled with her outside the app.
- The books say which it was: taken back through Stripe, paid back by her outside the app, or
  carried by Connect.
- **If the refund fails after all** (Stripe first confirms it, then the customer's bank sends it
  back), the host owes nothing: the app undoes its record and calls the take-back off. If she
  had already paid, the app does not send the money back by itself: she is told that Connect
  owes it to her, and the founder is told to send it.
- **If somebody at Connect reverses part of her transfer by hand at Stripe**, the app takes
  nothing more from that transfer until the founder has said what that reversal was for, so
  the same money is never taken twice. If it turns out that she paid twice, she is told that
  the money is owed back to her.
- In three cases the app finds that Connect owes a host money and does **not** send it by
  itself; it tells her and tells the founder to send it: money taken for a refund that then
  failed; a reversal by hand on top of a take-back that had ended; and a share that was sent
  smaller because of a refund that then failed.

Questions:
- Is asking Stripe to reverse part of a transfer, after 14 days' written notice, covered by the
  Host Agreement's 9.4 as drafted, and by Stripe's own agreement with the host, in each country
  hosts are in? Should 9.4 name it?
- Must the host be heard **before the refund** is given, and not only before the money is
  taken from her? Today she is told after the refund, and can object before the taking.
- Is "accepted before the customer's card was charged" the right test for whether the
  agreement covers this payment, or should it be the time the call was booked?
- A debt from before the agreements are published: can it be recovered at all, and how? Today
  the app only writes it down.
- The six grounds the founder can choose from are the app's own short wording of sections 8.3
  and 8.4. Do they match what those sections will say when published?
- When the host pays Connect back outside the app, what proof should be kept, and does such a
  payment need an invoice or a receipt?
- When money was taken from a host for a refund that then failed, within what time must
  Connect give it back, and does she get interest or anything else?
- The customer was told by email that a refund was on its way, and it then failed. Must
  Connect tell the customer, and within what time must the money reach them another way?

Added with the yearly statement's new columns (plan 46, part 3a, step 2b, 22 November 2026):

- A **contribution or a tip** refunded by Connect after the host collected is still paid by
  Connect itself: the host's share and Connect's fee stay as they were, and nothing is asked
  back from the host (only a call's payment is treated the new way). The draft Host Agreement
  (sections 6.5 and 8.5) says that a refund lowers the host's share and Connect's fee, so the
  app does not do what the draft describes for these two. Should the agreement say that Connect
  carries such a refund, or must the app change before the agreements are published? Such a
  refund can be large.
- The host's yearly summary now shows, apart from "Sent to you", what went back from her
  ("Taken back or paid back") and what Connect carried. It is a summary for her own records,
  not a tax form. Is that split the right one for her tax return in each country hosts are in?

## 22. Earnings a host has not collected for 12 months (plan 46 part 3b, 21 November 2026; switched off by plan 59, 30 November 2026)

**No longer how the app works.** From 21 to 30 November 2026 the app started a collection by
itself for a host with an open account who had not collected for more than 12 months, with the
usual 25-cent charge. The founder switched that off on 30 November 2026: a host's earnings now
wait until she collects them, with no end date. The questions this section asked (is 12 months
right, may the charge be taken, should she be warned first) are gone with it. What is asked
now is in **section 32**. For an account its owner deleted, see section 30.

## 23. A new membership cancelled within 14 days (new, plan 46 part 3c, 26 November 2026)

How it works since this change: every member, wherever they live, can cancel a new membership
within 14 days of joining. The founder decided to give this to everyone, so that nobody is
asked for their country. The member presses "Cancel within 14 days" on their membership's page;
or writes to us, and the founder presses a button with the day the request arrived. The
membership ends at once. An amount that was only held is let go. If the month was paid, what
was not used goes back to the card and calls still to come are cancelled. Time that was really
used stays paid at the member price, and so does a call the member cancelled late or missed, if
it was already charged under the booking's terms. It is only for the first month of a member's
first membership with a host; after that month has ended, the founder settles a case by hand.

- The Payment Terms as drafted (12.3) give this right under the heading for the United Kingdom
  and Europe. The app now gives it to **everyone**, as a promise of ours. The first published
  version should say so. Does giving it to everyone create any duty elsewhere that we do not
  see (in the United States, say)?
- **Days are counted in UTC.** The member's button is open on the day of joining and the 14
  days after it, by the UTC calendar. Whose calendar should count (the member's own time
  zone?), and is "day of joining plus 14" the right way to count the period?
- "Joining" is taken as the moment the bank authorised the first month's amount. Is that the
  day the contract was concluded, or is it the moment the person ticked the box? (Someone who
  ticked the box and never finished the card step has paid nothing; the app has nothing to
  cancel for them.)
- **People who joined before this change** ticked the earlier sentence ("Where a 14-day right
  to cancel applies to you (in the United Kingdom and Europe) ... Time you booked or used in
  those days is paid for at the member price"), not the new one with "By joining you ask for
  your membership to start today". The button works for them too if they are still in their
  first 14 days, and their used time stays paid. Is that all right for those few?
- The button refuses for a month whose payment has a problem we must look at first (then the
  member is asked to write to us). Does such a refusal make the cancellation "not as easy as
  joining"?
- A call that has already begun when the member cancels is worked out as any call (what took
  place is paid for; a member who does not come can be charged under the booking's terms).
  Calls still to come are cancelled at no charge. Is that the right line?
- **A press in time that could not be finished at once** (added 26 November 2026). The app
  writes the request down at the moment the member presses, before it cancels anything. If the
  cancelling cannot be finished then (a fault on our side), the request still counts as made
  on that day, and the app finishes it by itself: it tries again after one minute at the
  earliest, and then every few seconds until it is done. The membership ends at the time of
  the try that finishes it, not at the moment of the press. Time the member uses between the
  two would be paid for like any time used before the ending. Is that right, or
  must nothing after the moment of the request be charged? And if the first month ends before
  it could be finished, the app stops and the founder settles it by hand: is that enough?
- Time used is kept only because the person was told of the right and asked for the service to
  start at once. The sentence they tick before joining now ends: "By joining you ask for your
  membership to start today." It is one line of a list with one tick for the whole list. Is
  that an express request, or does it need a tick of its own?
- A call the member cancelled late or missed, and that was already charged, stays charged
  after they cancel. Is that "service supplied" that may be kept, or must it go back?
- For a request in writing: a call that takes place between the day the request arrived and
  the moment the founder presses the button stays paid for. Must everything after the request
  go back?
- The right is given once per member and host: not for a membership that was resumed, and not
  for a second membership with the same host. Is a new invitation after an ending a new
  contract with a new 14 days?
- We believe a newer European rule asks for a "withdraw from the contract" button on the
  website for contracts made online (Directive (EU) 2023/2673, applied from June 2026). This
  was not checked by a lawyer. Does the member's button meet it (its name, where it is, the
  confirmation the member gets), and does the model withdrawal form have to be offered too?
- The phone apps have no such button yet; a member there uses the website or writes to us.

## 24. A tip or a contribution refunded by Connect after the host collected (new, plan 50 part 1, 26 November 2026)

**What the app does now.** A tip and a contribution to a project are gifts to the host. Giving
one back is her decision (draft Host Agreement, 8.4). After she has collected it she cannot
refund it herself any more. Connect can, in the cases of section 8.3. Until now Connect then
paid all of it and the host kept her share. Now it works as for a call (section 21 above): the
contributor is paid back from Connect's money, the host's share of that payment becomes
smaller, and she owes that part back (8.5 and 9): written notice, 14 days from its arrival,
"I think this is wrong", then taken from her balance at Stripe, and only if she had accepted
a published Host Agreement before that payment. For a tip the customer paid the card fee on
top; she never owes that fee, only what she got.

**Questions.**

- A gift that was given and accepted cannot, as far as we could find, be demanded back by the
  giver. In which of the cases of 8.3 may Connect nevertheless refund a tip or a contribution
  against the host's will after she collected it, and take her share back? (Fraud and a
  stolen card seem clear. "A mistake", "the call broke the rules" for a tip that followed a
  call, and "the host cannot be reached" are less so.)
- Does the 14-day right to cancel in the United Kingdom and Europe cover a tip or a
  contribution at all? Nothing is given for it, and the customer is told so before paying.
- What must a customer be told before paying a tip or a contribution about getting it back?
  Today: that it supports the host or the project and buys nothing.
- A refund that Stripe confirms and later reports as failed is undone in our books and is
  not sent again by itself; a person at Connect decides whether to refund again. Is that
  enough where the refund was owed by law?
- Stripe keeps its own card fee when a payment is refunded. Connect carries that today, for
  every refund. May it be put on the host where the refund was her own decision?
- **A member's call (plan 50, part 2).** Connect can now give a member call's time back
  after the host collected her share of it. The money for that time then goes to the
  member's card (not back into the membership), and the host owes what her share lost, as
  above. Is paying it to the card, when the member's month is still running and they might
  have preferred the time, all right? (It is so because time that is free again could be
  booked twice from one payment.)

## 25. "End call now": who pays what when a call is ended (new, plan 51, 26 November 2026; changed by plan 57, 28 November 2026)

What was built is in `plans/51-end-call-now.md` and `plans/57-a-report-is-not-about-money.md`;
proposed sentences for the four documents are in `docs/legal/end-call-now-proposed-wording.md`.
The founder's decisions: one button, "End call now"; then "Report", "Block" or "Neither"; the
host ends a booked call and the customer pays for her minutes; the customer ends it and pays for
his whole booked time; no person at Connect decides any of it.

**The rule changed on 28 November 2026 (plan 57).** Until then a customer who ended a call and
then reported the host paid only for the minutes, with a guard against doing that again and
again. The founder took that back: one person's word, true or not, should not take most of a
host's pay for time she had kept free. A report is now about safety only. It is saved, blocks and
reaches the team as before, and never changes what a call is charged. The guard, and the message
to the founder about a customer who reached it, are gone. The points that were here about them
(lowering a host's pay on a report nobody examines, telling the customer that a report lowers
the charge, treating a customer differently after several reports, a report that does not count,
the message to the founder) no longer apply and were taken out.

- **The documents are behind the app.** The draft Terms (7.5), Payment Terms (8), Community Rules
  and Host Agreement (8.3) still say "End call and report" and "the money waits for our review".
  All four are drafts, marked "not in force yet". Is it acceptable to run the app like this until
  the new versions go in together with the other waiting changes, or must these four passages be
  corrected first?
- **Charging the whole booking when the customer ends the call.** He is charged for time that did
  not take place (the rest of the booking), because he ended a call the host had set time aside
  for. He is told three times: when he books ("If you end the call yourself with 'End call now',
  you pay for your whole booked time: the time the host was in the call, and the rest of your
  booking", part of the words he ticks, version "2026-11-d"), on the confirm-and-pay step, and in
  the question before the press ("Your whole booked time is still charged"), which he confirms.
  (Changed on 11 December 2026: that question before the press is gone. He is told twice, not
  three times. See section 69.)
  A booking made under the earlier words is never charged this way. Is that enough for the
  charge to stand: under US consumer law, under the card networks' rules for a dispute ("service
  not received"), and for a customer in the UK or EU (where an unfair term, or a charge that is
  not a real estimate of the host's loss, can fail)?
- **The same rule before the booked start.** A press in the five minutes before the start is
  charged as his cancelling at that moment would be (free, or the whole booking, by the host's
  cancelling rule). Is that the right reading, and do the documents need to say it?
- **A customer who ended the call because of the host still pays for his whole booked time**
  (added 28 November 2026, plan 57). A report does not lower it. The screen with "Report" says so
  to him: "A report does not change what this call is charged." What is left to him is the
  ordinary refund request, which the host herself answers (the person he may have just reported),
  and a refund by Connect. He can ask from the booked end of the call, not before, until 24 hours
  after its start. Is that enough of a remedy where the host really did something wrong: under US
  consumer law, under the card networks' rules, and for a customer in the UK or EU? Should a
  refund request on a call that was also reported go to Connect and not to the host?
- **What Connect now keeps.** On each call: who ended it. The privacy policy and the retention
  schedule do not mention this. How long may it be kept, and must it be named? (Until 28 November
  2026 a call also kept, for a customer's report after his own press, when it was made and what
  it did to the charge. Nothing writes that any more, and no call of a real customer carries it:
  nobody had booked for real by then.)
- **Bank disputes.** For a whole-booking charge the app's answer to the bank says that the
  customer ended the call with "End call now" after the app told him the whole booked time would
  still be charged, and that he confirmed. It claims nothing about the terms. Is that the right
  thing to send, and should it cite the Payment Terms once they say so?
- **A call ended with the old button** keeps its place on the founder's review list (the builder
  knows of none outside test data). Nothing to do unless such calls exist when the app goes live.
- **Both people are led to "Report" and "Block", and each can report the other** (added 27
  November 2026). The person who did not press now lands on the same three choices by itself. If
  both report each other, the founder's list says so on each report ("Both reported each other
  from this call"), and nothing follows automatically: the money goes by who pressed. Is there
  any duty to tell a person that a report about them exists, or that the person they reported
  has reported them too? (The app tells neither.)
- **Ratings after "End call now"** (added 27 November 2026). Both people can now rate such a
  call, under the usual rules; before, neither could. A person who was just cut off, or who was
  reported without knowing it, can therefore give one star. Ratings are never shown one by one
  and averages move only in groups of three people. The draft Terms forbid "retaliatory"
  ratings: is that enough, and must the Terms' sentence on which calls can be rated be changed
  (proposed wording: `docs/legal/end-call-now-proposed-wording.md`, section 5)?

## 26. An account paused by the app itself, and the rating average (new, plan 52, 27 November 2026)

**This is switched on in the app (27 November 2026, with plan 53), and Connect is not open to
real people yet.** It was held back until a pause no longer ended an account's memberships for
good; now a pause pauses them (section 27). The questions below should be answered before real
people use Connect.

What the app does (`plans/52-automatic-pause.md`): about every 10 minutes it looks for accounts
that have reached one of two lines, and pauses them with no person deciding.

- **Reports:** 5 different people reported the account within 90 days, each of them had a call
  with it in that time that was really paid for, and those people are at least 1 in 10 of
  everyone the account had paid calls with in that time. A report does not count if its
  reporter's account is closed, if the two reported each other, if a bank took the call's money
  back, or if a person on the team has closed it. Money the host gave back does not take a
  report out.
  Since 17 December 2026 a report about a post of a host does not count either, whoever makes
  it: one of her videos shown as a post, a post of a project's diary, or a short text post
  she wrote (the founder's decision, plan 144, section 90; text posts are built on the
  website and switched off). Reports about a call, a request, a page or a message count.
- **Ratings:** an average of 2.0 or lower from 11 or more different people, counting only
  ratings of calls that were paid for. At 2.5 or lower the person gets a warning email (one for
  their ratings as a host, one for their ratings as a customer), and the pause comes no sooner
  than 14 days after that email was sent.

The person is told the rule that was reached, in general words: never who reported or rated
them, how many people reported them, or what their average is. The founder gets an email that it
happened, with the numbers. Only a person can lift the pause. A pause pauses the account's
memberships (section 27) and ends its monthly contributions, as a pause by hand does.

The average itself changed too: it is shown from 5 different people on (before: 3), and it is a
rolling one, worked out from the most recent 50 people or so.

Questions:

- **A decision by a machine with a serious effect.** A host loses her income from Connect, and
  her members, with no person involved. Under the UK and EU rules on automated decisions, may
  Connect do this at all, on what legal ground, and what must it offer (a way to get a person to
  look, to give one's side, to contest)? Today that is an email to the support address, which is
  still a placeholder. Is that enough, and must there be a time limit for the answer?
- **Telling the person why.** The EU's rules for online platforms ask for a "statement of
  reasons" when an account is suspended. The email and the paused page give the rule that was
  reached, and no detail of any report. Is that a sufficient reason? Must it say how to
  complain, and to whom outside Connect?
- **Not telling them who.** The person is never told who reported them or what was said. Can
  they demand it (a data request), and what may Connect withhold to protect the reporters?
- **What the Terms and the Community Rules must say.** They say an account can be paused for
  breaking the rules. They do not say that reports or low ratings alone can pause it, nor the
  numbers. Must they, before this is used on real people? Must the numbers be published, or is
  "may be paused automatically when several customers report it or its ratings are very low"
  enough? A low rating is not a broken rule: may Connect pause for it?
- **Memberships and a pause that was wrong.** A pause made by a machine pauses every membership
  of the host at once (section 27): members get their unused time back and must resume by
  themselves after the pause is lifted; some will not. Her monthly contributions end. If the
  pause was wrong, what does Connect owe the host, and the members?
- **Reports nobody examined.** The pause rests on reports that no person has read. Could it be
  said to treat a person as guilty on an accusation? Does it matter that every counted reporter
  paid for a call, and that 5 different people are needed?
- **The warning email about low ratings.** It tells a person their average is low and that the
  account may be paused. Anything to watch in its wording?
- **The rolling average.** Older ratings stop counting once about 50 more recent people have
  rated. Must the pages say that the number shown is from recent ratings only? (The account page
  says so to the person; the public pages say "4.8 from 48 ratings".)
- **The draft Terms** say ratings count "in complete groups of three". Now: the first 5 people,
  then three at a time, and only the most recent 50 or so. The sentence needs to follow.
- **One person with several accounts.** "Different people" are different accounts, and a
  customer need not prove who they are for a paid call. Five accounts that each pay for a call
  can have a host paused, and her memberships end for good. If that happens, who is liable for
  her loss: the people behind the accounts, Connect, both? Should the Terms say that a pause
  by the app can be wrong and what Connect then owes?
- **A host with very few customers.** She is told that "several different people who had calls
  with you" reported her. With exactly five paying customers in that time, that is all of them.
  Is that an unlawful disclosure of who reported, and must the pause for reports be kept from
  accounts with so few customers?

## 27. A paused account now pauses its memberships, it no longer ends them (new, plan 53, 27 November 2026)

What the app does (`plans/53-memberships-paused-with-an-account.md`): when an account is paused,
by a person on the team or by the app itself, every membership it has, as a host and as a member,
is paused in the same step. Before, they ended for good. The member's coming member calls are
cancelled at no charge, the time they had not used in the month they paid for is paid back to
their card, and a month that was not paid yet is given up. The member keeps their place, their
own price and their own time, and can resume by themselves once the account's pause is lifted:
they are sent an email then. Resuming is a new agreement and a new month, as from any pause.
Both people are told "one of the two accounts was paused", never which one or why. A closed
account, a block, a suspended host and a bank dispute still end a membership for good.

Questions:

- **The Payment Terms, section 10.11** say a membership "you cancelled or that was paused for a
  failed payment can be resumed by you". A pause with an account is a third case. Must the
  section name it, and say that unused time is paid back at such a pause?
- **The price after such a pause** (plan 55, 27 November 2026). A member who resumes after a
  pause with an account comes back with the time they had, at the price they had, or at the
  host's member price of that day if that is lower. After any other pause they get the host's
  membership as it is then (changed on 15 December 2026: the member's price is kept after
  every pause the member did not cause, section 84). The Payment Terms (10.11, and wherever they say what resuming
  gives) should say both. A host who raised her price is held to the old one for these members:
  must the Host Agreement say so?
- **A sentence of the membership agreement that is not always true.** "If [host] lowers the
  member price, you pay less from your next month." A member whose own price is already lower
  than the host's new price pays what they paid before. That could happen before (a host who
  raised her price and then lowered it a little) and happens more now that a price is kept
  across a pause with an account. The sentence should say "you never pay more than the host's
  member price".
- **Telling the member that "one of the two accounts was paused".** Where the member's own
  account is fine, that tells them the host's account is paused. Is that a disclosure about the
  host that needs care, or simply what a member must be told to understand why their membership
  stopped? (The email at an ending has said the same until now.)
- **Money paid back, then a pause lifted.** The member was paid back for the time they had not
  used, and the host is back. Nothing is owed in either direction after that: correct? The
  host has lost that month's unused time through a pause that may have been wrong.
- **Monthly contributions are paused too, and carry on by themselves** (plan 54, 27 November
  2026). While one of the two accounts is paused, no new payment is started; the months that pass
  are never charged. (A payment that was already on its way to the bank in the very moment of
  the pause can still land: it is then let go, or paid back in full.) When the pause is lifted, the contribution is charged again from its next
  monthly day **without a new yes from the contributor**. They are told by email at the pause
  ("it carries on by itself when that is over; you can stop it now") and again at the lift, with
  the date of the next payment and the way to stop. Is the first agreement to a monthly payment
  enough for that, in the US and in the UK and EU (rules on recurring payments and on reminders
  before a charge after a break)? Must there be a minimum time between the email and the next
  charge? (Today the next charge can be the same day, if the lift falls on the monthly day.)
  A member must say yes again after such a pause; a contributor need not: is that difference
  a problem?


## 28. The connection check in the phone apps sends the camera's picture (new, plan 45 part 09c, 28 November 2026)

What the app does (`plans/45-phone-apps/09c-the-connection-check.md`): before a call, and at any
time from the Account screen, a person can check their connection. On the website that check
sends a made-up moving picture and does not touch the camera. A phone cannot send a made-up
picture, so in the apps the check sends **the camera's own picture** for about 8 seconds to the
video service (LiveKit), into a private test room that takes one participant and whose pass
cannot receive: nobody can see it, and Connect records and keeps nothing of it. The microphone
is not used. The screen says all of this before the check starts and while it runs. **It never
starts by itself:** on the call's screen before "Join" and on the Account screen alike, the
person reads what will be sent and presses "Test your connection". (The website's check, with
its made-up picture, does start by itself.) Nothing about the answer is sent to Connect or kept.

Questions:

- **The sentences that say what the camera is for.** Both were changed in this part to name the
  check. On an iPhone the phone's own question now says "Connect uses the camera during a
  one-on-one video call, so the person you are talking to can see you, and for a connection
  check that you start yourself." On Android the app says, before the phone asks, "Connect uses
  the camera only during the call, so that [name] can see you, and for a connection check that
  you start yourself." Is that wording enough? Apple asks that this sentence say what the
  camera is used for.
- **The privacy text** (`docs/legal/astra-drafts.md`, the row "Live video and connection
  information") says: "The separate connection test sends a generated test picture." That is
  true of the website and not of the apps, whose check sends the camera's picture. The draft
  now says so in one added sentence (the builder's words, not Astra's): please check it. Is
  "Connect does not keep it" the right promise when the picture passes through another
  company's video service?


## 29. A time a host keeps for one person is booked without a second yes from her (new, plan 56, 28 November 2026)

A host can keep an exact time for one person who has already been her customer
(`plans/56-a-time-for-one-person.md`). When that person books it, the call is fixed at once, at
her price and cancelling rule of that moment: she is not asked again, because keeping the time
was her yes (a member's booking is already fixed the same way). The person is told so before
they book ("there is no waiting for an answer"). Is a yes given in advance, for one named person
and one time, enough for the contract between the two, also when her price has changed between
keeping the time and the booking?

**Added with plan 69, part 4 (1 December 2026): "Propose another time".** A host can now also
answer a waiting request by proposing a different time (`plans/69-home-page-in-order.md`,
decision 4). That is the same kept time, booked the same way without a second yes from her, with
two differences: the person may be someone she has never talked to (they only sent her a
request), and their request for the old time ends at once, without their doing, with one message
that names the new time and until when it is kept (24 hours at most). The same question, for
this wider group: is her yes in advance enough, and is it in order that a customer's request is
ended by the host's proposal alone, when nothing was held or charged for it?

**Added with plan 69, part 6 (1 December 2026).** A host can now propose another time from the
phone apps too, by the same step, and the customer can book it there. Nothing in the question
changes. One sentence is new for the customer, on the host's page on the website and in the apps:
under a proposed time, "Kept for you until" and the moment it expires. Until now only the message
and the email said so.

## 30. Settling money when a person deletes their own account (new, plan 45 part 19b, 30 November 2026)

Built, behind the switch that is off (`plans/45-phone-apps/19b-settling-money.md`). What the
build does, and what we ask:

**A host's earnings she left behind.** Maya deletes her account with $29.36 ready and $31.16
not ready yet. Once a day the app's helper sends what is ready to her own Stripe payout
account, without her signing in and without anyone at Connect pressing anything. (Changed on
4 December 2026, see section 32a, point 7: the usual 25 cents is now taken for each send, and
only 25 cents or less is sent whole. The rest of this paragraph is how it stood before.) No collection
charge is taken, and an amount of 25 cents or less is sent too: the Host Agreement (7.7) says
"If your account is closed, we send what is due to your payout account without the collection
charge." The founder's own "final collection" for an account the founder closed now follows
the same sentence (before, it took the 25 cents). For an account its owner deleted only the
helper collects: the founder's button is refused there, and so is a press of her own that
arrives after she has deleted. A host's own press that arrives after the founder closed her
account is refused as well, so a closed account never pays the 25 cents. She is told by email each time, only of what
Stripe has confirmed.

- Money that cannot be sent (her payout account was never finished, or a bank dispute holds
  the share) stays in the books as owed to her, and the app tries again every day for as long
  as it lasts. **How long may such money be kept, and what must she be told?** (The law on
  unclaimed property, as in section 32.) Nothing ends it today but a collection.
- Her payout account at Stripe is left open after the deletion, so that money can still reach
  her, and the screen and the email say so ("A payout account at Stripe stays open, so that
  money can still reach you."). The app never closes it; the founder can, in Stripe's own
  pages. **May Connect keep her payout account open while she owes money back, or while a
  customer's bank can still dispute one of her payments? For how long?**

**Money she owes back, after she has left.** Deleting cancels no take-back (sections 20 and
21): the notice by email, 14 days from its arrival, then the taking at Stripe.

- She can no longer press "I think this is wrong". The screen before the press and the email
  after it tell every host: "After deleting you can still tell us that you think a take-back
  is wrong: write to [support address] from the account's email address." The founder enters
  such an email on the take-back's page **with the day and time it arrived**, and that moment
  counts as the objection's, not the moment a person read it. **Is an email to support, from
  the account's address, a fit way to object, and is "when it arrived" the right moment?**
- An objection can be entered for as long as the take-back only has its notice, also after
  day 14: the 14 days are the earliest day of taking, not the end of her right to object. If
  money was already taken, each taking is judged by Stripe's own time of it: only what Stripe
  took AFTER her email had arrived counts. Nothing is given back by the app: that amount goes
  onto a list for the founder, "taken after an objection made in time: to look at, and to give
  back by hand if she is right". While her objection is on record and not answered, the app
  sends no request for that money to Stripe.
  **Is "a person looks at it and gives it back by hand" enough, or must the app give it back
  at once?**
- **May Connect keep her email address while she owes money back?** (Part 19c keeps her name
  and address while a case of hers is open, and removes them when it is closed.)

**A debt that first begins after her details are removed.** A customer's bank disputes an old
payment of Maya's two months after her details were wiped, and wins. The notice cannot reach
her, so the app takes nothing by itself and tells the founder. The founder's decision (30
November 2026): **Connect carries that loss**; the founder calls the take-back off, the books
show it as Connect's cost, and nothing of hers is kept "just in case". A dispute or a refund
that was already under way before the wipe is still hers. **Who should carry a refund or a
lost dispute that begins after she has left: is "Connect carries it" right, or may (or must)
her address be kept apart for a limited time so that she can be reached?**

**Not for a tip or a contribution.** The founder's earlier rule (26 November 2026) is that
Connect never pays for a tip or a contribution. So a take-back for one of those is never
called off, before or after a wipe: the app refuses it, and the page offers no such button.
For the same reason it can be recorded as settled outside the app only when the host has paid
all of it back; a part payment, whose rest Connect would carry, is refused.
After a wipe such a take-back therefore stays open with nobody to tell: its notice cannot
arrive, nothing is taken, and Connect does not book it as its own cost. **What may, or must,
happen to it: may her address be kept for this case alone, or does the amount have to be
written off some other way, and by whom?**

**Money owed by hand.** In a few rare cases the app works out that somebody is owed money it
cannot send by itself (too much was taken from a host; a customer's refund failed at Stripe
after it had been counted as paid; a host's share was never sent because of such a refund).
The app tells the founder, and each such amount is now also a line on a list, "Owed by
hand". The app moves no money for these: the founder pays by hand and closes the line with a
note. While a line that names a person is open, that person's name and address are kept, also
past the 30 days. **Is that acceptable, and how long may such a line stay open before more
must be done to reach the person?**

**The 25-cent charge.** A closed or deleted account's collection is free of it. A collection
that was accepted before she deleted keeps the charge it had. (The helper no longer starts a
collection for an open account at all: section 32.)

## 31. Removing a person's details after they deleted their account (new, plan 45 part 19c, 30 November 2026)

Built, behind the switch that is off (`plans/45-phone-apps/19c-wiping-an-account.md`; the code
is `src/lib/profiles/wiping.ts`). The founder turns the switch on only after a lawyer has
looked at this section and at sections 4 and 30. What the build does, and what we ask:

**When.** Ben deletes his account on 1 December. His screen and his email promise: "Within 30
days we remove your name, your email address, your photo, your sign-ins and what you wrote."
The app's helper looks once a day at a fixed hour, and takes his account from 29 days after
the deletion, so that the first removal always starts inside the 30 days. **Is 30 days a period Connect may
promise, and is it short enough for the two app stores ("reasonably quick")?**

**What is removed at that first round, always.** His sign-ins, password and two-step secret;
his photo and the tries at taking one; a host's page (the handle, the words about her, the
price, the languages), her hours and time off, her offer of a membership, her social accounts;
follows and suggestions in both directions; notes a host wrote about him and notes he wrote
as a host; blocks he made; the messages he wrote to a host or a customer; messages "From
Connect" to him; requests that never became a call, with their card references; invitations
never accepted; the note he typed when booking a call; the texts of refund requests and their
answers (the amounts stay); the name on his ID; his project's name, words, posts and
pictures. Emails: every email to his address, and every email to somebody else that is filed
under the number of a record of his (a booking, a call, a membership, a refund, a dispute, a
take-back), are emptied the way emails are emptied after two years: that one was sent, its
kind and its date stay, its text and address go. A message "From Connect" to somebody else
that is filed under such a record reads "This message was removed." afterwards.

**What is kept while something is open, and only then.** If money of his or a bank dispute is
still open on day 30, three things are kept until it is closed: his name and email address;
the records of that one payment or call (the booking note, the refund texts, the proof sent
to the bank, the emails filed under it); and, for a host with an open bank dispute, her shown
name, because the proof names her by it. Each case lets go by itself: when the dispute over
one call closes, that call's records go at the next daily round, whatever else is open. A
dispute over one month of a membership keeps that month's records and not another month's;
the same for one payment of a monthly contribution. "Open"
means: a payment not finished (a hold, a refund on its way), a host's earnings not yet sent
to her (any cent), a collection Stripe has not answered, money a host owes back that is not
settled, a bank dispute, a refund request with no answer, a membership month not finished, a
request to cancel a membership within 14 days that is on record and not settled, a line on
the founder's list "Owed by hand" that names the person, what the helper still has to
write down after a refund or a lost dispute, a tip's or contribution's payment marked for
Connect to settle by hand, and earnings sent to a host whose email about it is not written
yet.

- A person with a long bank dispute, or a host whose payout account was never finished and
  who is owed $40, keeps their name and address longer than 30 days, possibly for a long
  time. The screen says so before the press ("If a payment you were part of still has
  something open then (money on its way, a bank dispute, or money owed back after a refund),
  we keep your name, your email address and the records of that payment until it is closed,
  and remove the rest."). **Is that acceptable, and is there a longest time after
  which the rest must go whatever is open?**
- The builder's choice: a case about a payment keeps the details of **both** people of that
  payment, where the case could still need to reach either or needs the payment's records.
  Ben's refund was given after Maya had collected, and Maya now owes money back: while her
  take-back is not settled, Ben's name and address are kept too, and so are that call's
  records, although the money in question is hers. A host's unsent earnings and a line "Owed
  by hand" keep only the person they belong to. After Astra's look at the code the screen's
  and the email's sentence was widened to say so truthfully ("a payment you were part of ...
  or money owed back after a refund"), in place of "money of yours". The other way, not
  keeping his details, would have meant that removing them empties the host's notice email,
  on whose delivery her 14 days are counted. **Is keeping the customer's details for the
  host's take-back on his payment acceptable with that sentence, or must the rule change?**
- A membership month that a lost bank dispute froze for good does not count as open: the bank
  took the payment back and nothing more is paid. The same holds for member time a host gave
  back from such a month after she had collected: its pay-back to the member's card can never
  be sent, so it keeps neither person's details (the founder's decision, 30 November 2026).
  **Right?**

**What is kept whatever is open, for a time the privacy page names.** (1) Records of calls and
payments, without the name: the rows stay and point to an emptied account ("A deleted
account"). (2) Reports made by or about the person, with what they captured at the time,
which can include a booking note and messages. (3) A picture that was removed and reported (a
host's photo or a diary picture), with its bytes and the post as it was. (4) The founder's
record of actions, with any words typed into it (a pause's reason is one). (5) "Do not email
this address", kept as the address itself. (6) Acceptances of the legal documents: which
document, which version, when. (7) Ratings: the rows stay as they are, stars included; a
closed account's rating already does not count, so nobody's average moves a second time, and
nothing can be worked out from a change. (8) That the account is closed, was deleted by its
owner, and was paused or not (the typed reason of a pause is removed from the account).

- **Which of these must be erased after all, which may be kept, and for how long each?** The
  privacy page proposes 3 years for reports, pauses and the record of actions, and 7 years for
  money records. **Neither end date is built:** nothing reaches them before 2029, and they
  wait for the lawyer's numbers.
- **May the ratings a deleted person gave, and those they received, stay as rows that point
  to an account with no name?**
- **May "do not email this address" keep the address in readable form, or must it be kept in a
  form that can only be matched?** (Readable today.)
- **How long are acceptances of the legal documents kept?**
- The ID check: the name is removed at once and the whole row once Stripe has confirmed that
  its pictures are removed; "passed, on this date" is **not** kept. **Must a host's age check
  stay provable after she has left?**

**What the other person still sees.** Maya's past calls with Ben say "A deleted account" from
the moment his name is removed (not from the moment he deleted: until then he reads like any
closed account). What Maya wrote to Ben in a conversation stays hers until its twelve months
are over; what Ben wrote is gone. **May the other person keep reading their own side, and is
"from the removal on" early enough for the name?**

**Outside companies.** Stripe is asked for two things: the customer record with its saved
cards is deleted, and everything an ID check collected is removed. The app waits for Stripe's
confirmation that the cards are gone before it calls anything finished. For the ID pictures
it waits only until Stripe has taken the request: Stripe says the removal itself can take
days, and the person's name and address do not stay with Connect for that. The last email
says "Stripe has been asked to remove its pictures, which can take Stripe a few days", and
the app keeps Stripe's reference, and nothing else, until Stripe says it is complete. **Is
that the right order, or must the name stay until Stripe has finished?** The
customer record is kept while a payment of his as a customer is not finished. A host's payout
account at Stripe is left open (section 30). Nothing is asked of the email service or the video
service; the privacy page names them. **Is asking Stripe enough, and must the email and video
services be asked too?**

**Copies that held details and are now emptied for everyone, deleted account or not.** The raw
copy of every message Stripe sends is emptied as soon as the message has been handled (its
number and kind stay, so a repeat is still recognised); the copies handled before this build
are emptied once. The raw copies of what the video service sent about a person in a call are
emptied when that person's details are removed; the times a call's charge is counted from are
kept apart and stay.

**A bank dispute that only arrives after the details are removed.** A customer's bank disputes
a payment two months after his details were removed. The proof Connect sends then has no name
and no email address of his, neither in the letter nor in Stripe's two named fields, and says
"The customer deleted their Connect account on [day]; Connect no longer holds their name or
email address." For a host whose name is removed the proof says "the host". What stands in a
removed name's place is never sent as a name. **Is a proof without the customer's name
acceptable, or must the name and address be kept, apart and for this use only, for as long
as a bank can still dispute a payment (about 120 days, sometimes more)?** If they must be
kept, the answer in the code is one number: the removal waits longer.

**The yearly clean-up of refund texts is unchanged.** The Privacy Policy (section 7) promises
that the texts of a refund request and its connection summary are removed after one year,
also from the emails that quoted them, with no exception. So a request or a bank dispute that
is still open after a year is answered without those texts. **Should an open request or
dispute keep its texts until it is closed?** If so, the policy, the clean-up and its check
change together.

**Coming back with the same email address.** The made-up address frees the real one, and it
gets a new, empty account. Nothing is built to recognise a returning person. Four things a new
account sheds, each asked by itself: **(1)** a stop on new payments (while a bank dispute of
theirs is open, or after one they won against Connect's proof); **(2)** a pause of the
account; **(3)** a block another person made against them, which is that person's wish not to
be reached; **(4)** the histories that count toward a rule (reports and low ratings toward a
pause by the app, a customer's recent calls toward the guard of "End call now"). The draft
Terms forbid getting round a pause or a block. **May any of the four follow a person to a new
account, in what form, and how would each be lifted there? May reports and pauses be used to
recognise a returning person at all?**

**The last email.** When nothing is kept for a case any more, the cards are confirmed gone and
Stripe has the request for the ID pictures, the
name and the address are replaced, and one email goes to the address as it was: "Your details
have been removed from Connect", with what was removed, what is kept, and the reference. Its
own stored copy is emptied once it is sent. **Is one email at the end what the stores' rule
("tell the person when it is done") asks for, also when the end is months after the request?**

## 32. A host's earnings wait with Connect until she collects them, with no end date (new, plan 59, 30 November 2026)

How it works since this change (`plans/59-earnings-wait-for-the-host.md`): a host with an open
account is never sent her earnings unless she presses "Collect earnings". The founder's words:
"if hosts never collect the money (what she earned or tips) the money should just sit with us
until the host collects." An example: Hana earns $80 in January, tips included, and never
collects. Two years later the $80 is still recorded as hers and still held by Connect. Nothing
is taken from it for waiting, no interest is paid on it, and nobody reminds her. Only two things send money without her press: she deletes her own
account (section 30), or the founder closes it and runs the final collection.

The draft Host Agreement, section 7.7, now reads: "Earnings stay recorded for you until you
collect them. They remain yours: not collecting them, or having your page closed, does not
make them ours, and we charge nothing for leaving them. While your account is open, we do not
send them to you ourselves: they wait until you collect them. If your account is closed, we
send what is due to your payout account without the collection charge. If money cannot be sent
to you (no working payout account), or stays uncollected for a long time, it stays owed to
you, and we will deal with it as the law on unclaimed property in [STATE] requires, which can
mean paying it to the state after the period that law sets." (The draft in the app was changed
in place for this, because no real host has accepted it yet. The words "or stays uncollected
for a long time" are the builder's.)

- **Unclaimed property.** Holding a host's money with no end date may fall under the law on
  unclaimed property. In the United States, a state can require money that its owner has not
  touched for some years to be reported and handed over to the state; other countries have
  their own rules. **Does that law apply to earnings a host leaves with Connect, and what must
  Connect do:** after how long, from what amount, under which state's or country's law (hosts
  can be in 33 countries), what notice to the host comes first, and what has to be reported
  and to whom? Nothing of this is built: the app only keeps the money recorded and waiting.
- **What counts as the host "touching" the money?** Signing in, taking a call, or only a
  collection? Whether the app keeps the history needed to count from the one the law names
  has not been checked, and for signing in it does not: login records are deleted, at the
  latest 12 months after they ran out (section 19). Counting from sign-ins would have to be
  built first.
- **Holding other people's money.** Connect keeps what hosts have earned until they ask for
  it, possibly for years. Does holding it that long, rather than passing it on, change what
  Connect is in the eyes of the law on money transmission or on holding customer funds, or
  what Stripe allows on its platform? (Sections 2 and 11 already ask this, and section 11
  names "a time limit, automatic sending" as a possible safe design. The 12-month sending was
  that; it is switched off now, so the question is fully open again.)
- **Is section 7.7 as now drafted right,** including the sentence that long-uncollected money
  is dealt with as the law on unclaimed property requires?
- **Should a host be reminded** (once a year, say) that she has money waiting? Nobody asked
  for a reminder and none is built; the question is only whether the law expects one.

## 32a. A silent host is sent her earnings after 90 days (new, plan 79, 3 December 2026; changed 4 December 2026 from 2 years and 5 months to 90 days; the new words are drafted; everything is built: the reminders, the send, the founder's list, and the bank's "payout failed" message)

From `plans/79-silent-host-is-sent-her-earnings.md`. The founder decided: when a host has given
no sign of life for 90 days and has earnings waiting at Connect, the app sends them to her
Stripe payout account by itself, and Stripe pays her bank. If that fails, she gets an email at
once. What still cannot be sent goes on a yearly list for the accountant. The founder does not
want to ask any host for a postal address: "I don't want to ask for the host's address if it
is not absolutely necessary." (The founder first chose 2 years and 5 months, and on 4 December
2026 said: "I think sending the money 2 years and 5 months is too late. let's make it 90
days".)

The words are drafted: the Host Agreement, version 2026-12-06, the short version and sections
6.4, 7.1 and 7.7 (its version of 2026-12-04 said the send was "without the collection charge",
and its version of 2026-12-05 still said so for a closed account; both were changed, see
point 7), and the Privacy Policy, version 2026-12-05 (sections 2.2, 3
and 7). Both are drafts like every other document. Please read sections 6.4 and 7.7 word for
word with the points below.

Before the send there are two reminders, and no more: a host with money waiting gets an email
("You have $40 waiting at Connect. Sign in to collect it.") after 30 days without a sign of
life, and once more after 60 days. (Section 32 above says "Nobody asked for a reminder"; they
are asked for now. The numbers are the founder's.)

An example: Tom last signs in on 10 January 2027 with $40 waiting. He is reminded on 9
February and on 11 March. On 10 April 2027 the app sends the $40 to his payout account,
less the usual 25-cent collection charge ($39.75 arrives), and writes to him what was sent and
what was kept. If Tom never set up a payout
account, he gets an email instead ("We tried to send you your $40 and could not, because you
have no payout account"), the app tries again once a month without writing again, and his $40
stands on the list.

The builder's reading of California's Code of Civil Procedure, sections 1513 and 1520: three
years of silence, and a letter to the owner no earlier than 12 months and no later than 6
months before the money becomes reportable. With the send at 90 days, no email of the plan
falls inside that window. So for a host whose money still cannot be sent after about two
years, one more letter may be owed; nothing is built for it. **None of this reading comes from
a lawyer.**

Each point is a question for a licensed lawyer (and for an accountant where it says so).

1. **Does the send end Connect's duty?** Once Stripe confirms that the money is in the host's
   own Stripe account, is Connect no longer the holder of it under the laws on unclaimed
   property? And if the host's bank then refuses the payout, so that the money sits in her
   Stripe balance: whose duty is it then, Connect's or Stripe's?
2. **Money that still cannot be sent: after how long does it belong on a report?** Does any
   state count what a host earned like wages or like another kind of money with a shorter
   time (one year in some states)? Hosts are not Connect's workers; is that enough? And for a
   host abroad, or with no known address, which state's rule applies while there is no
   registered company yet?
3. **What counts as a sign of life.** The app will count signing in (website or phone app),
   joining a call and pressing "Collect earnings". It will not count an email from the host,
   because the app cannot see it. Nothing Connect does counts: not its emails, not this send,
   not a customer's booking. Is that list right, and is it a problem that an email from the
   host is left out? (Leaving it out can only mean her money is sent to her sooner.)
4. **One date for all of her money.** The time is counted from her last sign of life, also for
   a share that became hers later. So some money is sent sooner than a law would ask. Is
   anything wrong with sending sooner?
5. **The letter the law asks for before money goes to a state, with no postal address.** For
   a host whose money still cannot be sent, a letter may be owed about two years in. May it
   be an email? Connect holds no address for any host. Terms of Service 15.1 has every user agree to notices by
   email. Is that enough for California, and for the other states? Do some states ask for a
   letter by post whatever was agreed? For a host who started Stripe's payout setup, Stripe
   holds an address and Connect could read it there: **does that count as Connect "having an
   address on record"**, so that a letter by post would be owed after all, and so that her
   state, not the company's, is the one to report to? This decides whether the founder's wish
   (no address) holds.
6. **What must the email say, and when must it go?** California counts to a fixed day each
   year. Must the email fall in a window counted from that day rather than from her last sign of
   life, and must it carry set words (that the money may go to the state, how to claim it)?
7. **The usual 25-cent collection charge is taken on this send** (the founder's decision of 4
   December 2026; first built without it). The 25 cents is what Stripe takes from Connect for
   a payout to a host's bank, and it is the same charge the host pays when she presses
   "Collect" herself. The Host Agreement's draft of 5 December 2026 says it in the short
   version and in sections 6.4 and 7.7. Laws on unclaimed property can limit charges on money
   that has gone quiet. Is this charge allowed under them: it is taken only when the money is
   really sent to her, never for leaving it, it is the cost of that payout, and she agreed to
   it? Does it matter that 90 days is far shorter than any such law's time? And an amount of
   25 cents or less is not sent at all (the charge would eat it): it stays hers and waits. Is
   that right, or must even such an amount be sent or reported?
   **A closed or deleted account pays the same charge** (the founder, later on 4 December
   2026: "Yes, charge them too"; until then such an account was sent its money without it).
   Maya deletes her account with $29.36 ready: $29.11 is sent, and a share that becomes ready
   two days later pays its own 25 cents. Only when 25 cents or less is all that is ready in
   such an account is it sent whole. Two questions: is a charge on what is paid out to a
   closed account allowed (could a rule see it as a fee for leaving?), and is "25 cents for
   each send" clear enough when several sends follow one another? The words: Host Agreement
   2026-12-06, short version, 6.4 and 7.7; the page before deleting ("less the usual
   collection charge of 25 cents for each send") and the email after it.
8. **A host who owes Connect money.** The plan lets the send wait while a debt of hers to
   Connect is open. May Connect keep the waiting earnings against that debt, and what does it
   then report?
9. **The new words of the Host Agreement** (sections 7.1 and 7.7, proposed in the plan): are
   they right, including "You agree that notices about money that waits for you may be sent by
   email"? Must a host who accepted an older version accept the new one before the app may
   send by itself?
10. **Holding other people's money** (section 32 above and section 11). Does sending by itself
    after 90 days answer that worry? (The send that existed until 30 November 2026 came after
    12 months.)
11. **A date of last use that is kept, for hosts only.** The app will keep, for each person who
    has a host profile, the date they last used their account, for as long as the account
    exists (sign-in records themselves are deleted after 12 months). The founder decided that
    it is kept for hosts only: a person who only books calls has no earnings waiting, so no
    such date is kept for them. The plan gives the Privacy Policy a new version with a line
    for it ("If you host, we keep the date you last used your account, because of your
    earnings"). Is that enough, also for the United Kingdom and Europe? And may the founder read a
    host's address at Stripe for a report to a state, under the Privacy Policy and Stripe's
    terms?
12. **The two reminders.** The app will not count a reminder from Connect, or the host
    opening it, as a sign of life: only what she does herself moves the date. Is that right in
    every state? The plan treats the reminder like the
    other reminders: it carries a link that stops it and is not sent to a host who switched
    reminder emails off (Terms of Service 15.3). The automatic send and the "we could not send
    it" email come all the same. Is that right, or must a host who stopped reminders still be
    written to before the send?
13. **Points from Astra's check of the plan.**
    - The Host Agreement says a change "does not apply to calls already booked or membership
      months already begun" (19.2). The plan therefore puts the new words of 7.1 and 7.7 into
      the agreement before the app goes live. Is that enough, and what holds for a host who
      accepted an older version?
    - The Terms of Service (9.3a, 22.10) and the Privacy Policy list the steps the app takes
      without a person. The plan adds this send to the Privacy Policy's list. Must it be in
      the Terms' list too, although it only sends a person her own money?
    - If the "we could not send it" email bounces or is held back by the sending service, what
      does the law still ask of Connect, given that there is no postal address?
    - Does an automatic transfer bring any duty to hold back tax (Host Agreement 16.2), and can
      Stripe's own records meet it without Connect asking for an address?
13a. **A payment the host's bank sends back (part 4, built 4 December 2026).** Tom's earnings
    are transferred to his Stripe payout account and Stripe pays his bank. His bank details are
    wrong, and the bank sends the payment back. The money is then in Tom's own Stripe account,
    not at Connect, and Stripe pays nothing more until he puts his bank details right. The app
    tells Tom once, by a message and an email, and the founder's page lists it for 12 months.
    The app does not ask Tom for an address and does not pay the money again itself.
    Questions: does Connect still have a duty for money that sits in a host's own Stripe
    account after a returned payment (it is the same question as point 1, one step later)? Is
    one notice enough, or must Connect write again if he never corrects his bank details? And
    whose report would such money stand on if it stays there for years: Connect's or Stripe's?
    For the Privacy Policy: the app now keeps, for such a payment, Stripe's number for it, the
    amount and Stripe's short reason (for example "the bank account is closed"), and no bank
    details. The policy speaks of "records of ... payouts" and of "whether the payout account
    can receive money". Is that enough, or does it need a sentence of its own? (No new version
    was made for this.)
14. **For the accountant:** on which day each year the list is looked at; which state gets a
    report and money, and from what amount; whether a report is owed in a year with nothing on
    the list; how long the list and the emails must be kept; and how the books show a host who
    is paid after she was reported to a state and before the money was handed over.

## 33. A word filter that stops some messages before they are sent (new, plan 60, 30 November 2026)

Apple asks an app in which people write to each other for a way to filter objectionable
material. So every message between a host and a customer is now checked by the software,
before it is sent, for slurs and a few crude sexual words
(`src/lib/conversations/filter.ts`). Ordinary swearing and the words people need to talk
about their life are let through on purpose (the founder: "I don't want to restrict
people"). Most of the words are not Connect's own: they come from
an open-source package, `obscenity`, which runs on Connect's server and which Connect has
tuned (some words taken off, some added). No outside company sees a
message. A message with such a word is not sent. The sender is told so and can take the word
out. Nothing of a refused message is stored, no person looks at it, and nothing is counted
against the sender. The plan is `plans/60-message-word-filter.md`.

- **"We do not scan them."** The proposed Privacy Policy wording for messages said that
  Connect does not scan conversations. That is no longer true as written, so the proposed
  sentence was changed to describe the word filter
  (`docs/legal/messages-proposed-wording.md`, point (d)). **Is the new sentence right, and
  does a check by software of every private message need anything more for customers in the
  UK and the EU (a reason in law, a line in the Privacy Policy's table)?**
- **What the filter does not promise.** It knows English only, it can be got round on
  purpose, it refuses little on purpose, and it sometimes refuses an innocent message ("a
  fag" for a cigarette, the Spanish short name "Kike"). **Should the Terms say that the filter is no promise that a message is
  free of offensive words, and does filtering some words make Connect more responsible for
  the messages it lets through?**
- **Someone else's software.** `obscenity` is used under the MIT licence, at one fixed
  version, on the server only; it is not part of the phone apps. Its licence text stays with
  the code. **Is anything more owed for using it (a mention in the product, a list of
  open-source parts)?**
- **Saying what is refused.** The Community Rules already forbid hate, harassment and sexual
  content. **Must they or the Terms also say that a message with certain words is not sent?**

## 34. Stand-in hosts: someone else takes a creator's calls (new, plan 62, 30 November 2026)

The plan is `plans/62-stand-in-hosts.md`. It has four parts, each built by itself; this section
grows with each part. **Parts 1, 2 and 3 are built** (the report, the money, the pause; then the
picture, the new versions of five documents, staff's tools and the tick; then approval with no
person, and the heading). Connect is not open to real people yet.

**What part 1 does.** An example: Mia has a YouTube channel, and Tom is her manager. Lena, a
fan, books "Mia" and gets Tom on the call. Lena can now report "Someone else took my call".
Only the customer of a call can choose this, only for a call whose record shows her and the
host in the room at the same moment, and once for each call. Staff are emailed at once.

**Part 1, point 1: the money waits on the customer's word alone.** In the same step that saves
Lena's report, her money for that call that is still on hold is marked "under review", so
nothing is charged. Staff then press one of two buttons:

- "Someone else took this call": the hold is let go, or, if the money had already been taken,
  all of it is given back, and the host owes back what she had already collected of it (the
  rules of sections 20 and 21, as for every refund Connect decides after a collection). Lena is
  emailed "You are not charged for this call."
- "The host took this call": the call is charged as usual. Lena is emailed that.

If staff press neither by the cut-off that already exists for money under review (3 days after
the call's end, or 1 day before the card hold runs out, whichever comes first), the hold is let
go and **Lena is never charged**, although nobody found that she was right. Money that was
already taken when she reported, or was on its way to her bank at that moment, stays taken
until staff decide: the cut-off gives nothing back by itself. The questions:

- **May Connect hold back a host's pay for a call on one customer's word, and let it go for
  good when no person looked in time?** The Host Agreement draft does not say this yet.
- **What must the host be told, and when?** Today her page for that call says only "Connect is
  looking into this call. Nothing is charged or paid until that is decided." She is not told
  who reported or why, and gets no email about the report. If staff confirm a stand-in, the
  note on the call and the reason of a refund say that Connect found that someone other than
  the host took the call. She has no form to object to the report or to staff's decision; she
  can write to Connect. (Only when money she had already collected is taken back does she get
  the notice and the objection of section 20.)
- **Should the words a customer agrees to when booking name this exception?** They say today
  what a call costs; the exception only ever lowers what he pays, so the builder left them as
  they are.
- This is the one exception to "a report does not change what a call is charged" (section 25,
  plan 57). **Is it a problem that one reason is treated differently from "Pretending to be
  someone else", which holds no money?**

**Part 1, point 2: a host is paused on two reports, with no person deciding and no warning.**
When a second, different customer makes such a report about the same host (each from a call
with a price that he was really in with her), the app pauses her account at once, with
everything a pause does (section 26 and 27: her calls still to come are cancelled at no charge,
her memberships and monthly contributions are paused). Reports that staff closed as "The host
took this call" do not count; reports staff confirmed do. She is emailed that "customers told
us that someone other than you took their calls", never who or how many, and that a person
looks at it if she writes in. Staff are emailed and can lift the pause. The other pause by
reports needs 5 people and has a share test (section 26); this one needs 2 and has none.
**Is a pause at two reports, made by the app alone and with no warning first, allowed, also for
a host in the United Kingdom or the European Union (the rules about a platform restricting a
business user, and about decisions made only by a machine)? What must the email say?** Two
customers who lie together can pause a host until staff lift it.

**Part 1, point 3: a host's own report about the customer changes nothing here.** For the other
pause by reports, a report does not count when the two reported each other (section 26). For
this reason it does, in both rules: Tom could otherwise cancel Lena's report by reporting
Lena. So Lena's open report counts toward the pause at two customers (if her call had a
price), and it also counts toward the pause at five reporters like any other report (if she
had a really paid call with the host in the 90 days), whatever the host reported about her.
Once staff have closed it, only a report they confirmed still counts, and only toward the
pause at two. **Is it fair,
and safe, that a host cannot answer such a report with one of her own?**

**What part 2 does.** Lena, after her report, is shown the report's own page. There she can add
one picture, for example a screenshot she took of the call with Tom. Staff put three things
side by side: Lena's picture, Mia's public accounts, and the picture of the identity check at
Stripe. Staff have two new buttons: one takes a confirmed social account off a host's page, the
other sets a passed identity check aside. And before anyone starts an identity check, they tick
a box that they are doing it themselves. New drafts of five documents say all this: the Terms
of Service (7.2), the Community Rules (rule 7), the Host Agreement (4.8), the Privacy Policy
and the Identity Check Notice. They are named 2026-11-30.

**Part 2, point 1: one still picture of a call may be sent to Connect.** Until now all three
documents forbade any picture of a call. They now allow "one still picture of a call, without
sound", sent "only to Connect with a report", and say that the other person on a call may send
one too. A customer or a host can add it, to any report about a person. It cannot be added to
a report for "Someone under 18" or "Nudity or sexual content". Connect keeps its own clean copy
(no place, no camera details), only staff can load it, the person it shows is not shown it, and
no machine compares it with a face. The questions:

- **Is the wording in the three documents right, and is it enough that the Terms tell each
  person that the other may send such a picture?** Or must the other person be told at the
  moment, or agree, where the law on recording a private conversation needs everyone's consent
  (the picture has no sound)?
- **The phone apps black out screenshots of a call, the website cannot.** So a customer on the
  website can take the picture and one in the app cannot, without a second device. Is that a
  problem of equal treatment, or of what the documents promise?
- **May Connect keep and look at a picture of a person who never agreed to it** (the host, or
  the stand-in, or the customer when a host reports), under the privacy laws of the United
  Kingdom and the European Union? The draft Privacy Policy names "keeping people safe" as the
  ground.

**Part 2, point 2: the picture is kept until 30 days after the report is closed.** Then the
hourly clean-up deletes it; the report itself stays. The 30 days are the builder's number: long
enough for a host to object and for staff to look again. **Is 30 days defensible, and should it
be longer where a dispute or a police request is likely?** And: **what must staff do when a
picture shows something illegal?** The two reasons that take no picture keep most of that
away, but a reporter can still choose another reason and upload such a picture. There is no
"remove and report" step for a report's picture as there is for a diary picture or a photo:
staff can only close the report and let the 30 days run. No checking
service sees these pictures.

> **Changed on 3 December 2026 (plan 80):** the picture is now kept until **6 months** after
> the report is closed, not 30 days. The founder decided it. Where this point says "30 days",
> read "6 months"; the questions stand, and the new ones are in section 43, point 18.

**Part 2, point 3: staff may look at a host's ID picture in Stripe's dashboard.** Only after a
report "Someone else took my call", and only through a plain link to Stripe's own page: Connect
fetches and stores nothing, and a person compares by eye. The earlier Identity Check Notice
said "Connect never receives, sees or stores" the pictures; the new one says "never receives or
stores", and names this one look, for hosts only. The Privacy Policy said the same in three
places and was changed with it. The questions:

- **Is the new notice enough, and is a look by a person at a face picture "biometric"
  processing anywhere** (Illinois, Texas, Washington, the United Kingdom, the European Union),
  although no measurement is made by Connect?
- **Hosts who passed the check under the earlier notice.** They are asked to accept the new
  notice in the box on their Hosting page, with the same tick as the new Host Agreement. Until
  a host has done so, staff's page shows no link to Stripe and tells staff not to open her
  picture there. **Is that the right rule, and what if a host never ticks?** Nothing is taken
  from her for that today.
- **Does Stripe's own agreement allow Connect's staff to use the dashboard for this
  comparison?** (The founder's side: Stripe's keeping time for these pictures.)

**Part 2, point 4: the tick before the identity check.** An unticked box above the button: "I
am doing this check myself, with my own ID. If I host calls, I am the person customers will see
on them. If someone else manages my page, they must hand this step to me." Without the tick no
check starts. The sentence is part of the notice, and each check's own line keeps the notice's
version. **Is this enough to hold a manager to it, and to act against a page when it turns out
to be untrue?** The Host Agreement (2.5) already says that a host takes every call herself.

**Part 2, point 5: two things staff do on their own judgment.**

- "Take this account off this profile": a confirmed social account is deleted from a host's
  page, with a photo taken from it. If it was her last confirmed account, the page is hidden
  until one is confirmed again. She is emailed which account, and that she can confirm it again
  or answer the email.
- "The ID check was done by someone else": the passed check is set aside and the page is
  suspended, with everything a suspension does (her memberships and contributions end, her
  future calls are cancelled at no charge). She is emailed the rule ("No pretending to be
  someone else") and the reason, and where to write. The check can be taken again, and staff
  approve the page by hand afterwards.

**Is each allowed on staff's judgment alone, with an email afterwards and no hearing first,
also for a host in the United Kingdom or the European Union (the rules about a platform
restricting a business user: reasons, notice, a way to complain)?** There is no form to object
with; she can write to Connect.

**Part 2, point 6: the new drafts took effect on the day they were written.** They follow
drafts, so no 30 days of notice ran, and everyone is asked to accept the Terms and the
Community Rules again at their next visit. Once versions are published, a change like this one
needs the 30 days (the Terms, section 23.2; the Host Agreement, 19.2), or a stated reason for
the hurry.

**What part 3 does.** Until now a person at Connect approved every host page by hand. That has
ended. An example: Mia fills in her host profile, passes Stripe's identity check (a real person,
18 or older) and proves that she controls one Instagram, TikTok or YouTube account, in a way
that needs nobody at Connect. The moment the second of those two is done, her page is public. Nobody at Connect looks at it, and nobody compares the
name she typed with the name on her ID or with her account. People at Connect handle only the
rare cases: a report, a dispute, a page they suspend.

**Part 3, point 1: no person approves hosts, and what "confirmed" now means.** A page is public
when (a) Stripe says its owner is a real adult and (b) one Instagram, TikTok or YouTube account
is proven automatically: by signing in at TikTok or Meta, or by a code in the account's bio
that Connect reads itself (Instagram, YouTube). An account that a person at Connect confirms by
reading a code in its bio (X always) is shown on the page too, also as "account confirmed",
but a page never goes public on such an account alone (the founder's decision of 30 November
2026). So "account confirmed" on a page means only "the
person who holds this Connect login controlled that account when it was proven", and the
identity check means only "the person who did the check is a real adult". Neither says that
the two are the same person, or that this person is on the calls. The guards for that are the
ones of parts 1 and 2: the tick before the identity check, the report "Someone else took my
call", and staff's tools. The questions:

- **The Host Agreement (2.1) still says "We decide whether to approve a page. We may refuse,
  and we may ask for more before deciding", and the Terms of Service list "refuse or take back
  a host's approval" among what Connect may do.** Nobody decides any more before a page goes
  public; Connect can still suspend a page afterwards. Must these sentences change, and do
  they promise customers or hosts a check that no longer happens?
- **The Host Agreement (2.1) names "at least one Instagram, TikTok or YouTube account".** The
  app now does the same: an X account can be added and is shown, but a page goes public only
  on one of those three, proven automatically (the founder decided this on 30 November 2026).
  Is it a problem that the agreement does not mention that an X account may be shown as well,
  or that both kinds read "(account confirmed)" on the page although they were confirmed in
  different ways?
- **What may the page say?** Each confirmed account is shown with "(account confirmed)". Does
  that phrase, or the heading of point 2, tell a customer more than Connect knows? The Terms
  already say that the identity check "does not tell you that a person is honest, safe, skilled
  or who they say they are on social media", and disclaim "THAT ANY HOST OR CUSTOMER IS WHO THEY SAY THEY ARE".
  Is that enough beside a heading that names a real creator's account?
- **A rename no longer needs anyone's yes.** A host can change the name she typed at any time,
  to any name, and her page stays public. The name sits below the confirmed account. The
  Community Rules forbid pretending to be someone else, and a report "Pretending to be someone
  else" is how such a name is found. Is that enough?
- **A page that was declined or suspended** stays so until a person at Connect changes it; its
  host is told to write to Connect, and no longer that an edit will be looked at again. Nothing
  declines a page any more: staff suspend, with the rule and a sentence, as before.
- **Pages that were ready on the day this was merged** were made public by a one-time step
  with no email to their hosts. A page that had been declined, and that its host had edited
  since (which used to send it back for another look), was declined again by the same step,
  without its earlier reason. There are only test accounts today.

**Part 3, point 2: a network's name and an account's name as the heading.** Wherever a customer
chooses or books a host (her page and its title, search, suggestions, and the pages where a
call is asked for, started now, or booked as a member, on the website and in the phone apps),
the big line is now the network and the account she proved first, for example "YouTube
@miacooks", with the name she typed below it. On her own page that line is a link to the
account. The questions:

- **May Connect use "YouTube", "Instagram", "TikTok" and "X" this way,** as plain words with no
  logo, to say which account a host has proven? Does it suggest that the network endorses the
  host or Connect (trademark, and each network's rules for naming it)?
- **Does the heading suggest that the creator herself is on the call?** It is exactly what a
  manager would want a customer to believe. Parts 1 and 2 are the answer the app has; is a
  sentence needed beside the heading, or in the words a customer agrees to when booking?
- **Which account is the heading** is the one proven first, and a later one never replaces it
  by itself. Since the founder's decision of 30 November 2026, a host with two or more
  automatically proven accounts (Instagram, YouTube, TikTok) can pick which of them it is, and
  switch as often as she likes; an X account, or any account a person at Connect confirmed,
  can never be it. The lists of hosts a person already follows still show the typed name only.

**Part 3, point 3: two numbers on staff's page for a report "Someone else took my call".** The
person at Connect who decides such a report now reads two more sentences: how many different
customers really paid this host in the last 90 days, and how many earlier reports of this kind
the reporting customer has made, about how many hosts (whatever was found then). Nothing is
decided by them: no line, no score, no sorting, and the customer's money waits on a first
report exactly as on a fifth. **Is it a problem that a customer's earlier reports are shown to
the person who decides, where the customer is not told that they are kept and used this way**
(the Privacy Policy draft says reports are kept; it does not name this use)? And every report's
page now counts only really paid calls between the two people, not every call.

**Part 4: the automatic face check before a call (built 30 November 2026, switched on).**

What happens, with an example. Lena, a customer, reports "Someone else took my call" about
Mia, a host. From then on, until a person at Connect has closed that report, Mia is asked for a
face check before she enters each call she hosts. Nobody else is ever asked. She gets one email
when the report opens: a customer told Connect that someone else took one of her calls, she is
asked for a quick face check before each call until Connect has looked, and she should come two
minutes early. The email does not say who reported or which call.

The check has two steps, both done by Amazon Web Services (Amazon Rekognition) for Connect.
First, Mia's browser films her face for a few seconds and sends the video straight to Amazon,
which says whether a live person was in front of the camera (not a photo or a recording).
Second, Connect's server fetches the picture of Mia's face from her identity check at Stripe,
at that moment, and has Amazon compare it with one picture from the video. Connect keeps no
picture and no measurement: the pictures pass through the server's memory and are written to
no database, file or log. Amazon is asked to store no picture (no storage place is named and no
"audit pictures" are asked for). Connect writes one line: who, which call, passed or not, when.

A pass lets Mia into that one call. If she does not pass, she can try again, 3 times for each
call. After the third time she cannot enter that call; the customer of that call is charged
nothing and Mia is paid nothing for it; staff get an email. If the call has not started yet,
Connect cancels it at that moment, at no charge, and the customer is told; if it has started,
it is settled as when a host does not come. Nothing is paused by this, and a pass does not
close the report. Nothing else lets her in: while the check cannot be made (a setting is
missing, Amazon or Stripe does not answer, or Stripe has no picture of her face), she stays
out, no try is counted, and staff are told.

Before the first check Mia is shown the new **Face Check Notice** (a short document of its own)
with a box that is not ticked. Without the tick no check is made. Her tick is recorded like the
other agreements (the document, its version, the moment), once for each version. The **Identity
Check Notice**, which is Connect's public policy on face data, has a new draft version (in
effect from 1 December 2026) with a new section 3a on the face check and, in section 5, the
rule for destroying face data. The **Privacy Policy** has a new draft version for the same day:
Amazon Web Services in the list of companies, and the face check in sections 2.3, 4.2 and
"Face data". The sentences "Connect never receives the photos" (the identity page, and the
sentence a customer reads before a first free call) now say "never keeps".

The questions:

- **Is the tick, with the short notice beside it, a valid written release for face data** in
  Illinois (the tick is an electronic signature), Texas and Washington, and a valid explicit
  consent in the EU and the UK? The notice says what is collected, why, that it is not kept,
  that Amazon Web Services does it as Connect's service provider, and how to say no. Is asking
  once for each version of the notice enough, or must she be asked before each check?
- **Is the public rule for destroying face data enough,** given that Connect's own answer is
  "we never hold any"? The rule (Identity Check Notice, section 5): any such data that ever
  came into Connect's hands is destroyed as soon as the check it was for is done; a picture
  from a face check that did not pass, if one ever exists, is destroyed when the report is
  closed; everything within three years of the person's last use of Connect.
- **Two blanks are yours to fill in or strike.** Both notices say "AWS deletes what it needed
  for the check within [VERIFIED PERIOD FROM AWS]": how long Amazon holds the video and the
  pictures of a check is not known to us. And both say "We have told AWS not to use them to
  improve its own services": that is a setting in Connect's Amazon account (the opt-out from
  Amazon's use of content for its AI services). The app makes no face check, and takes no
  host's agreement to one, until the person who set up the Amazon account has confirmed in the
  app's settings that this opt-out is on. Is a setting in Amazon's account enough to make the
  sentence true, or is something in writing from Amazon needed?
- **What a "no" may cost.** Outside the EU and the UK, a host who does not tick the box cannot
  enter that call, and is not paid for it (the founder's decision). In Illinois, Texas and
  Washington, may entry to a call be made to depend on this consent? In the EU and the UK a
  host who does not tick the box may still enter, and staff are emailed to compare her
  pictures by eye instead (the founder's decision; the eye check itself is the point of part 2
  above). **Which countries:** exactly the 27 member states of the EU and the United Kingdom,
  as the founder said. Hosts can also be based in Liechtenstein, Norway and Switzerland, and
  they are treated like a host in the United States: no tick, no entry. Must Liechtenstein and
  Norway (where the EU's rule applies too) or Switzerland be added? The country is the one on
  the host's page (where her payout account is), not where she happens to be.
- **A host in the EU or the UK can press "I do not agree: enter without the face check" at
  every call, also after she agreed once.** So for those hosts the machine check is voluntary
  in fact. Is that what the law asks, or may an earlier consent be relied on until she takes
  it back in writing?
- **Taking the consent back** is by email to the privacy address; a person at Connect then
  removes her agreement by hand. There is no button. Is that easy enough?
- **Keeping a host out of a call, and not paying her for it, on a machine's answer alone,**
  with poor light as a known cause of wrong results. The pass marks are Amazon's "90 of 100"
  for both steps (settings; not yet tried on real faces). She has 3 tries, staff are told
  after the third, nothing is paused, and she can write to support. Is that enough of a
  person in the loop, in particular under the EU and UK rule on decisions made by machine
  alone? The Privacy Policy's new draft names this as a third thing done by machine.
- **A host who cannot do a face check** (a disability, a face covering she will not remove on
  camera): outside the EU and the UK she cannot enter the call. Does Connect owe her another
  way, as the Identity Check Notice already offers "write to us before you start" for the
  identity check?
- **Sending the picture from Stripe to Amazon.** The picture was taken on Stripe's pages, under
  Stripe's own consent screen, for the identity check. Connect now fetches it with a restricted
  key and sends it to Amazon for a different comparison, at a later time. Do Stripe's terms for
  Stripe Identity allow this use of the picture? Does Stripe's consent cover it, or does only
  Connect's own notice and tick? And if Stripe's keeping time is shortened (the founder's
  side), a host reported long after her identity check has no picture left to compare with.
  The app then keeps her out of her calls and tells staff, who decide the report or have her
  do the identity check again. Is it acceptable that she cannot host meanwhile through no
  fault of hers?
- **Amazon as a service provider.** Which agreement with Amazon covers this (its data
  processing terms; its own terms for face data, which put notice and consent on the
  customer)? The video goes from the host's browser straight to Amazon in the Amazon region
  Connect chooses, and the browser also loads the face-finding program from Amazon's own
  addresses: for a host in the EU or the UK that is a transfer to the United States unless a
  European region is chosen. Which region should it be?
- **What the host is told when the report opens.** Part 1 tells a host nothing about a report
  until staff decide. The email of this part tells her that a customer made such a report (not
  who, not which call), because she must know why she is asked for her face. Is that a problem
  for the customer who reported?
- **The line "by eye".** When a host in the EU or the UK says no, Connect writes a line for
  that call with "by eye" in place of passed or failed, and emails staff. That records that
  she refused. Is that acceptable?
- **A call cancelled after the third failed try.** If the call has not started, Connect
  cancels it at once and the customer is emailed that Connect cancelled it (not why). The
  host loses that call on a machine's answer. Do the Host Agreement and the Terms need to say
  that Connect may cancel a call for this reason?
- **Until the Amazon account is set up,** the face check is switched on but cannot be made. In
  that state a host with an open report cannot enter her calls at all (a host in the EU or
  the UK can still say no and enter), staff are emailed for each such call, and staff can
  switch the check off. This is so that a missing setting can never quietly open the door.

## 35. Small points from the walk of the phone apps (new, plan 61, 30 November 2026)

**"Sign in", not "log in".** The website and the apps now say "Sign in" and "Sign out"
everywhere a person reads them. The draft legal documents still say "log in" and "login" (the
Terms of Service and the Privacy Policy). Nothing was changed in them, because a changed word is
a new version. **When the documents are next revised, should they say "sign in" too?**

**A follow is refused across a block.** A person a host has blocked can no longer start to
follow her; he reads "You cannot follow this host." Until now he could, so that nothing told
him of the block. The sentence does not say "blocked", but a person who is refused may guess.
**Is that acceptable, or should the refusal look like something else?**

**Amounts are written with a mark at every thousand** ("$2,000.00", before "$2000.00"), also
inside the sentences a person ticks before a card is saved or a contribution is made. The words
of those sentences and their version are unchanged; only the way the number is written changed.
**Does a different way of writing the same amount need a new version of those sentences?**

**The tick box for a kept time says "if my request is accepted".** A time a host keeps for one
person is booked at once, without her accepting anything (plan 56). The sentence the person
ticks before the card is saved is the general one, so it still speaks of a request being
accepted. It was not changed: a new sentence is a new version of words people agree to.
**Should a kept time get its own sentence, and may it simply say "when I book this time"?**

**Blocking is now said without "ask you for calls".** "Blocked. You will have no more calls with
each other, and any requests or future calls between you have ended.", and after an unblock
"You can have calls with each other again." The old sentences were only true for a host.
**Do the new ones say anything that a block does not do?**

## 36. A card typed in again to pay for a call is kept until the call is over (new, plan 64, 30 November 2026)

**What changed.** When the card a customer saved for a call cannot be held without them (the
bank wants their approval), they type a card on the call's page and approve the hold there.
Until now that card was used once. It is now kept with Stripe for that call, so that more time
asked for during the call can be held on it, and it is removed once the call is over (or
cancelled), by the same clean-up as the card saved with the request. It may be a different card
from the one saved with the request.

**What the customer is told.** The box ticked with the request is unchanged (same words, same
version): "I allow Connect to save my card for this booking only … If I ask for more time
during the call, the price of that extra time is held on the same card and charged in the same
way. The card is removed once the call is over." At the step where the card is typed in, one
point was added: "The card you enter here is kept for this call only: if you ask for more time
during the call, the price of that time is held on it. The card is removed once the call is
over." Nothing is ticked at that step; the customer presses "Hold $X and confirm the call".
Stripe's card form shows its own line there: "By providing your card information, you allow
Connect to charge your card for future payments in accordance with their terms."

**The questions.**

- **Is the box ticked with the request enough for a second card typed in later, with the new
  point beside the form, or does that step need a tick of its own?**
- **Does the new point belong to the words whose version is recorded, so that it needs a
  version of its own?** Today it is shown only for bookings whose ticked words say the card is
  kept until the call is over.
- **Stripe's line speaks of "future payments in accordance with their terms". Do the Payment
  Terms say clearly enough that this card is used only for more time the customer asks for
  during this one call?**
- **The Privacy Policy draft says that Stripe collects card details and what Connect receives.
  Does it need a sentence that a card typed in to pay for a call is kept until the call is
  over?** The draft was not changed.

## 37. Projects are switched off, and the agreements still describe them (new, plan 69 part 1, 1 December 2026)

**What changed.** The founder decided to switch projects off for now (a host's project, its
diary, and contributions to it). While they are off, nothing of them can be seen on the
website: no diary pages, no project box on a host's page or after a call, no "News from your
hosts", no way to start a contribution, and not the host's own project pages. Nothing is
deleted, and the founder can switch them on again, for everyone or for hosts named one by one.
Tips are not part of this and stay as they are. The app has not launched, so nobody has
contributed to a project.

**What did not change.** The words of the agreements. The Terms of Service, the Host Agreement,
the Payment Terms, the Privacy Policy and the Community Rules still speak of projects, diaries
and contributions as if they were offered. No version was changed and nobody is asked to agree again.

**The questions.**

- **May the agreements describe a feature that is switched off, or do they need a sentence that
  some features (projects, contributions) may not be available at a given time?**
- **If projects are switched on again later, for everyone or for a few named hosts first, is the
  acceptance each person gave before enough, or must the terms about projects be shown again at
  that moment?**
- **A host's yearly statement no longer has the line "Contributions to your project" while that
  amount is $0.00; with money on it the line is there as before, and no sum changed.** The
  explanations of the columns under the table still mention contributions in general words. Is
  that acceptable for a statement that says it is not a tax form?

## 38. A host's link shows as a card with her photo, name and price (new, plan 71, 1 December 2026)

**What changed.** When a host's link (`/@<handle>`; `/h/<handle>` until 28 December 2026) is posted in a chat or on a social network,
the app it is posted in now shows a card: a picture that Connect draws (her round photo, her
confirmed account such as "YouTube @mayacooks", the name she typed, her price and the line "Book
a video call with Maya."), and under it a title and a sentence with the same facts. Only a page
that is open to everyone has a card. A page that is hidden, waiting, declined, suspended or of a
closed account has none, and its picture address answers "Not found.". Connect keeps no copy of
the picture; it is drawn afresh each time it is asked for. Nothing was changed in any agreement.

**Copies held by others.** WhatsApp, Apple, Facebook, X, Slack and others fetch the picture and
the text and keep their own copy. Connect cannot delete those copies when the host hides her
page, removes or changes her photo, changes her price, or closes or deletes her account. Until
now her photo was only ever handed out by Connect itself.

**The questions.**

- **Do the Privacy Policy and the Host Agreement need to say that other companies fetch and
  keep a card with her photo, account name, typed name and price, and that Connect cannot take
  those copies back? Is the host's posting of her own link enough of a basis for it?** Anyone
  who has her link can post it, not only she.
- **A photo removed by Connect.** A photo that was taken down, or locked under "Remove and
  report", may live on inside cards made earlier. **Does Connect owe anyone a notice, or a
  request to those companies to delete it?**
- **An old price.** A card made last month can still show "$20.00 per 15 minutes" after the host
  raised her price. Her page and the booking step always show the real price before anyone
  pays. **Is the old card a misleading price?**
- **"Book a video call with Maya." on the card of a host who is paused or takes no calls.** The
  card is the same for every host whose page is open, so that it never gives a pause away; her
  page says that she is not taking calls at the moment. **Is that line acceptable there?**
- **Networks' names in the picture.** "YouTube @mayacooks", "Instagram @…" and "TikTok @…" now
  travel as a picture into other networks' apps. **Does that change anything about using their
  names (see section 13, "Things other people own")?**

## 39. Counting visits to a host's page (new, plan 72 parts 1 and 2, 1 December 2026)

**What was built.** A host can see how often her page was opened: "Last 7 days: 42 visits to
your page · 3 call requests · 1 new member", the 7 days before, and "Visits are an estimate."
Only she sees her own numbers, on her home page. Connect counts this itself, in its own
database. There is no cookie, no Google Analytics and no other company's tool. (Plan 72; the
code is in `src/lib/visits/`.)

How a visit is counted, with Anna as the visitor of Mia's page:

- Anna's browser sends a small signal once Mia's page is in front of her. Nothing is stored on
  Anna's phone or computer.
- One browser counts once a day for one host. To spot a repeat, the server mixes Anna's
  internet address, the name of her browser, the page she opened (Mia's), the date and a secret
  only the server knows into a scrambled mark. The address itself is never written down, also
  not to a log. Nobody can read it back out of the mark. A long address of the newer kind
  (IPv6) is cut to its network part first.
- The mark is kept with its date and nothing else, not even the host. The helper deletes every
  mark from a day before today at its hourly clean-up. So a mark lives at most one day and
  about an hour while the helper runs. If the helper stands still, the marks stay until it runs
  again.
- While a mark exists, the server could make the same scramble again for a host, a day, an
  address and a browser it already knows, and see whether it is there. Once the mark is
  deleted, that is over too.
- What is kept is one number per host and day ("Mia, 30 November, 17 visits"), with no end
  date. When a host deletes her account, her numbers are deleted with the rest of her host
  page.
- Mia's own visits do not count while she is logged in. Well-known robots are skipped.
- **In the phone apps (part 2, built).** Opening Mia's page in the iPhone or Android app counts
  too, by the same rule and in the same numbers. The app sends one small signal to Connect's
  own server each time the page is opened; nothing is stored on the phone for it and no other
  company's tool is used. An app has no browser's name, so the scramble takes the internet
  address and what the app says about itself: the kind of phone (iPhone or Android) and the
  app's version. Many phones share that, so two people on the same Wi-Fi or mobile network who
  open Mia's page in the app on the same day can count as one. Who is signed in is read only
  to leave out Mia's own visit, and is not kept. Mia reads the same three lines on the app's
  home screen, under "Share your link".
- "Call requests" and "new members" are what was asked for and joined in the same days. They
  are not proof that those exact visitors booked.
- Nothing else reads the numbers. They do not order hosts in search or in suggestions (the
  order of hosts is already a point in this file), and there is no page for staff.

**The switch.** The counting has a switch of the founder's, and it is born off. While it is
off nothing is counted, no signal is sent, and no host sees the line. The builder's proposal:
on for trying it out now (Connect is not launched, every legal document is a draft, and the
visitors are the founder, the builder and test accounts), and **not on for real visitors
before a lawyer has answered points 2 and 3 below.**

**The new draft of the Privacy Policy** (`src/legal/documents/privacy-policy/2026-12-02.ts`, the
builder's words). It takes back the sentence "We do not use advertising or analytics trackers"
and describes the counting: the short version at the top, a new point in section 2.2, section
2.4, a new row in section 3 (on "our legitimate interest in showing hosts how their page is
doing"), section 4.1, a new row in section 7, and one sentence in section 12. It is shown
whether the switch is on or off, so the privacy page never hides counting that is on; while the
switch is off it describes counting that is not on yet.

**The questions.**

1. **The sentence "We do not use advertising or analytics trackers" is reworded in the new
   draft.** Is the new wording right, and does it say enough? One thing it does not say:
   section 2.2 speaks of "your browser's name", and in the phone apps the scramble takes the
   kind of phone and the app's version instead (see "In the phone apps" above). Must the
   sentence say so?
2. **With no cookie and nothing stored on the device, is a cookie banner still unnecessary in
   the EU and the UK?** (The point "Cookies" in section 12 of this file warned that tracking
   changes the answer.)
3. **The scrambled mark uses the internet address for a moment.** Is that allowed without
   consent, which legal ground applies (the draft names legitimate interest), and is one day
   acceptable for keeping the mark?
4. **Could a very small number, such as "1 visit", ever point to a known person?** If so, a
   number below a line could be shown as "fewer than 5". That is not built.
5. **Do the Apple and Google privacy forms need a new answer for visit counting?** Opening a
   host's page in the phone apps counts too (part 2 of the plan, built; see "In the phone apps"
   above). The app sends Connect's own server a signal for it; the internet address and the
   kind of phone with the app's version go into the scramble and are not kept. Is that
   "collecting" data in the sense of the two forms, and does it count as "tracking" there?
6. **For later, not built: per-link bookings.** Does remembering which link a person came from
   until they book count as tracking that needs consent?
7. **Should the Host Agreement say that the numbers are estimates and promise nothing?** It
   says nothing about them today.
8. **From the builder: the day's secret.** The founder's decision speaks of "a secret that
   changes every day". It is built as the server's lasting secret mixed with the date; no new
   secret is made up and destroyed each night. Monday's and Tuesday's marks of the same browser
   still have nothing in common. Would a secret that is made up fresh each night and then
   destroyed be needed?
9. **From the builder: the totals have no end date.** Is that right for plain numbers per host
   and day?

Two more things a lawyer should know, both from the plan's open points. Someone who sends
made-up signals with many browser names can push a host's number up; only the host sees her
number and no money hangs on it, so nothing is built against it. And which machine hands on the
visitor's true address depends on the hosting company, which is not chosen: until that is set
right, a visit whose address cannot be believed is simply not counted.

## 40. The booking page folds most of its points, and a new phrase about money (new, plan 75, 1 December 2026)

Planned in `plans/75-easier-to-use.md`. Both things below are built (2 December 2026). The
founder decided the first point on 1 December 2026 ("Fold them now").

**What changed on the booking page (plan 75, part 6; built 2 December 2026).** An example. Anna
asks Mia for a paid call. Until part 6, before the button, the page showed her nine points in a
list (ten for someone who is
a host too, who also reads that nobody can book her at that time): that it is a
request and not a reservation, by when Mia answers, that the time is kept in her own calendar
while she waits, that she can take the request back, that nothing is held or charged now and
when the hold comes, what she is charged after the call (also for time Mia waits for her), what
"End call now" costs her, the cancelling rule, and what happens when her card cannot be held.
Under them is the box she must tick, with the consent paragraph that says "…and to charge it
after the call as described above".

Since part 6 the page shows three of those points: "This is a request, not a reservation",
"Nothing is held or charged now", and the cancelling rule. Under them is one line, "Full
details". Tapping it opens the other points in the same place, in the same words and the same
order. Nobody has to open it before pressing the button, and Connect keeps no record of whether
someone opened it. The consent paragraph and its tick stay in full and in view. No word of any
point or of the consent paragraph changed. The phone apps do the same.

How it is built, since it may matter for the answer. On the website the folded points are part
of the page from the start; they are only folded, by the browser's own fold, which also opens
with scripts switched off. The apps are sent every point as before, and draw the folded ones
when "Full details" is tapped. An app that was installed before this change does not know the
fold and goes on showing every point. While a request is on its way from the app, and when the
app cannot tell whether it arrived, the app shows what was sent with every point in view, as
before.

For a free call there is no point about money. It is folded the same way: of its five points,
"This is a request, not a reservation", by when the answer comes, and "You can cancel for free
any time before the call starts" are in view, and the other two are under "Full details". A
customer who is a host too has one point more in every
case (that nobody can book them at that time); it is among the folded ones.

The fold applies only to a call asked for at a time, and to a time a host keeps for one person.
"Call now" (a call right away with a host who is available now) shows every point, on the
website and in the apps, and so does the page on which a member books with membership time.

The page for a time a host keeps for one person (section 29) is folded the same way. That call
needs no second yes from the host: a paid one is booked the moment the card is saved. Its three
points in view are "Your call is booked as soon as your card is saved", "Nothing is held or
charged now" and the cancelling rule; the points about what is charged after the call, "End
call now" and a card that cannot be held are folded there too. A free kept time has only three
points (it is kept for you, it is booked when you press the button, you can cancel for free):
all three are in view and there is no "Full details", except for a customer who is a host too,
whose fourth point is folded. (The page on which a member
books with membership time is not folded: the first booking of a month takes the month's money
at that moment.)

1. **Is folding these points behind "Full details" enough for them to count as shown before the
   customer agrees?** They are one tap away, on the same page, above the tick. Among the folded
   ones are the points about what is charged after the call, what "End call now" costs and what
   happens when a card cannot be held. Must any of them stay in view? Must "Full details" be
   opened before the button works? Is the answer different for a kept time, where the call is
   booked without the host's further yes? Does the answer differ for the United States, the
   United Kingdom and the EU (see also "A booked call and the 14-day right to change one's
   mind" in section 11)?
2. **From the builder: the version kept with each tick.** Connect records which version of the
   consent words a customer ticked. Because no word changes, that version stays the same. Should
   a change in how the points are laid out count as a new version?

**A new phrase on the list of past calls (plan 75, part 3; built 2 December 2026).** The list
has one short line about each call's money. Where a card payment is marked as charged and
nothing of it is left with Connect or the host, the line read "Charged $0.00". It now reads
"Refunded in full" when something was really charged and all of it was later given back, and
"Not charged" otherwise (a call where no amount was ever taken from the card). The same line is
on the home page and in the phone apps.

One case more, added while building. A member's call is paid from the membership's month, and
a card pays only for time added during the call. There the line read "Paid from the membership:
$20.00, Charged $0.00 by card". It now ends "Card charge refunded in full" or "Not charged by
card", so that nobody reads it as the membership's money being given back. Question 3 is about
these words too.

3. **Is "Refunded in full" a safe phrase there?** It is meant only as a description of what
   happened to that call's card payment, whoever gave the money back and for whatever reason.
   Could it be read as a promise, or as Connect saying that a refund was owed?

## 41. The time zone is read from the browser or the phone at sign-up (new, 2 December 2026)

Until now a person chose their time zone from a list on the last step of signing up. The
founder wanted sign-up shorter, so the list is gone. The website now reads the time zone the
browser reports, and the phone apps the one the phone reports, and Connect saves it with the
account without showing it at that moment. It is used for the times in emails. The person can
see and change it on their account page. Nothing else is read: no location, no IP address.

1. **Does the Privacy Policy need a different sentence?** Section 2.1, "What you give us", lists
   "your time zone". It is now taken from the device and not typed or chosen by the person.
   Should it move to what Connect collects automatically, or is the present wording enough? No
   legal text was changed for this.

## 42. A hidden member in every call, and a refund the app decides by itself (new, plan 77, 3 December 2026; both halves are built, and the switch starts on "On")

**Where it stands (3 December 2026).** Both halves are built. **The switch starts on "On":**
after the second half was merged, the founder decided "I want it to be switched on by default"
(plan 77, decision 16). The app is not live, and the hidden member's program does not run on
any server yet, so no real call is measured today. The founder's page says, next to the
switch, what must be in place before real calls: the new Privacy Policy, Terms of Service,
Host Agreement and Payment Terms in force, and the questions below answered. So everything in
this section that says "before the switch leaves off" now means "before real calls".
The first half is the hidden member and the saving of the grades. The second half, the refund the app decides by itself, is built as well
(3 December 2026). It only works on the switch's third position, "On", which nobody has chosen;
"As it was built", at the end of this section, says what a lawyer should know about it. One
thing to know for question 2: the video service's kit does not confirm that a stream was
switched off, so the program checks its own setting and then watches what arrives. In all test
runs with real calls of 3 December 2026 its guard found nothing still arriving 10 seconds after
a sign-up, also not after a microphone was switched off and on again.

**What is planned.** Today a customer can ask for a refund after a call and give "The
connection was bad" as the reason (since 23 December 2026 the choice reads "Connection
issue"), and the host decides. Plan 77 adds two things.

First, for every call a small program on Connect's server joins the call's room at the video
service (LiveKit) as a hidden member. With Tom as the host and Maria as the customer: neither of
them is shown this member, and the video service does not send its name to their browsers or
phones. It sends no picture, sound or message. The video service tells it, every few seconds, how
good Tom's connection is and how good Maria's is ("excellent", "good", "poor", "lost"), with a
finer score from 1 to 4.5 beside each grade, and Connect saves the grades and the scores with
the call for 60 days. To be told the grades it has to be signed up for one stream of each
person: their sound, or their picture when they joined with the microphone off. It signs up
with the stream switched off, so that neither sound nor picture is sent to it. In the test of 3 December
2026 no sound of the call arrived: the video service sent 5 seconds of its own empty "silence"
filler at the start and then nothing. One trace remains: the video service tells each person's
browser that the call has 3 members, not 2. No screen of Connect shows that number.

Second, when Maria asks for a refund because of the connection and this record shows that Tom's
connection was "poor" or "lost" for at least a quarter of the time the two were in the call
(and never less than 2 minutes) while hers was fine, the app itself decides "charge nothing", at
once, in Tom's place. This also holds when Maria ended the call early: without this plan she
pays for the whole time she booked (section 25); with it, she pays nothing. Plan 77 also lets
a customer ask for a refund at once after "End call now"; today he can only ask from the booked
end of the call (section 25). Tom and Maria are both told in the app at once, with the record,
and by email as a copy. Tom can write to Connect. He has no button to object. The app never
refuses a request by itself.

**The questions.**

1. **Is a hidden member of a call lawful, and what must people be told?** The founder wants to
   be able to say "no sound or video from your call ever reaches our server". Is one sentence in
   the Privacy Policy enough, or does a hidden technical member of a private video call need
   more: a notice at the start of a call, consent, or something under the wiretap and
   eavesdropping laws of US states that require every party's consent, even though no sound or
   picture is received?
2. **Can that sentence be said as it stands?** The entry pass of the hidden member would let it
   receive sound; it is Connect's own program that switches the stream off, and the video
   service sends 5 seconds of empty filler. Is "receives no sound and no picture of your call"
   accurate enough, or must the wording describe this?
3. **The grades themselves.** The Privacy Policy already says Connect keeps connection grades
   for refund requests and disputes (they come from the two people's own apps today). Does a
   second copy, collected by Connect's server, need new wording or a new legal basis?
4. **A decision about a host's earnings made by the app alone.** Tom loses the money of a call
   without a person at Connect looking at it. Do the Host Agreement and the Payment Terms need
   new words for this before it is switched on? Does Tom need a way to object that is more than
   "write to us", for example under rules on automated decisions in the UK and the EU, where
   hosts can live (section 6)?
5. **The video service's grade as the proof.** The grade is LiveKit's own estimate, and Connect
   cannot check how it is worked out. Is it safe to let money depend on it, and should the
   agreements say that the video service's record is what counts?
6. **A host in a place with weak internet.** A host whose connection is often poor would lose
   many calls this way. Is there any risk in that (unfair terms, or treating hosts in some
   countries worse), and should the agreements warn hosts?

**What the planner decided meanwhile (3 December 2026).** The founder asked the planner to look
the law up and decide, so that the plan does not wait. The planner is not a lawyer. The
decisions are in plan 77, "The agreements and the law", and the proposed sentences are in
`docs/legal/bad-connection-refund-proposed-wording.md`. In short, with the question each one
answers:

- *Question 1.* The connection is disclosed, never hidden from the reader: in the Privacy
  Policy, in the Terms of Service ("by starting or joining a call you agree to this"), and in
  one line on the page from which a person enters a call. Reasoning: the American wiretap law
  and California's sections 631 and 632 are about the "contents" of a communication (its
  substance, purport or meaning), and a connection grade is not that; but California's courts
  are divided on where contents begin, so consent to the exact practice is taken as well.
  California's section 638.51 (pen registers) lets a provider of a communication service work
  with its user's consent, and since 30 September 2026 only the state's attorney general is
  reported to be able to sue under it for what an app or website does (SB 690; reported by law
  firms, not checked against the law's text).
- *Question 2.* Not "no sound or picture ever reaches our server", but "set up so that the
  video service sends it no sound and no picture of your call, and it has no means of playing
  or keeping either", beside the existing "We do not record or listen to calls."
- *Question 3.* No new consent. The row of purposes gains "to perform our contract with you
  (working out what a call costs)"; the 60 days stay.
- *Question 4.* Treated as a decision "based solely on automated processing" with a
  significant effect (UK GDPR Articles 22A to 22D, as changed by the Data (Use and Access) Act
  2025; EU GDPR Article 22). So: the notice says the app decided; the host can give his view
  within 14 days; a person with the whole record answers within 30 days and can change the
  outcome; when the record was wrong, Connect pays the host what he would have earned, from
  its own money, and the customer is not charged again. The founder said yes to that
  payment on 3 December 2026. The Privacy Policy describes the rule and its two numbers.
- *Question 5.* The Host Agreement and the Payment Terms say that the video service's record,
  as Connect received it, is what counts, and that the grade is the video service's own
  measurement. The review of question 4 is the way out when the record was wrong.
- *Question 6.* One rule for everybody, about a single call. The app takes no other step
  against a host because of the grades (no ranking, warning or pause), and the Host Agreement
  says that a good connection is the host's part.

**What the planner could not settle, in addition to the six questions:**

7. **Is consent through the agreements enough for people who signed up before the new
   versions,** who are only told by email and by the welcome step, or does the line before a
   call have to stay for that reason?
8. **The European rules on the secrecy of communications.** Since December 2020 a video-call
   service may count as a communication service under them. Are the connection grades "traffic
   data" there, and is using them to work out what a call costs covered as billing?
9. **Is a written assessment of the risks needed** before real calls (a "data
   protection impact assessment" in the United Kingdom and the European Union), because the
   app measures every call and decides about money by itself?
10. **Are 14 days to ask and 30 days to answer acceptable** as limits on the host's right to
    have a person look at the decision, and may the review end with "the record stands" when
    the host only says his connection felt fine?
11. **Does the European rule for platforms and their business users** (Regulation 2019/1150)
    ask for more towards hosts than the notice with its reason and the 30 days' warning of new
    terms? Connect is small enough today to be free of its duty to run a formal complaints
    system.

**As it was built (part 2, 3 December 2026).** With Tom as the host and Maria as the customer.
What the two are told, word for word, is in `src/lib/quality-member/words.ts`; the example
below is a call Maria ended after 5 of 30 booked minutes.

- *Maria reads, on the call's page and in an email:* "You will not be charged for this call.
  Connect's app decided this by itself, from "Call connection". Reason: Tom's
  connection was bad for a large part of the call. The record: you were in the call together
  for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, Tom's connection was poor
  while yours was good. You ended the call before the booked 30 minutes were over. Because of
  Tom's connection you are not charged for the rest either. These grades were given by the
  video service itself during the call. They did not come from either person's phone or
  browser. If you think something about this is wrong, write to [the support address]. A
  person at Connect will look at it."
- *Tom reads, on the call's page and in an email:* "Maria asked for a refund because of the
  connection, and Connect's app has decided by itself, from "Call connection", that
  this call is not charged. Reason: your connection was bad for a large part of the call. The
  record: [the same]. Maria ended the call after 5 minutes. It was booked for 30 minutes.
  [Where the grades come from.] If you think this is wrong, write to [the support address]
  within 14 days and tell us why. A person at Connect will look at the record and answer you.
  You can test your connection before your next call on the page "Test your connection"."
  His phone shows only: "A refund request on one of your calls was decided by Connect's app."

Seven things differ from, or add to, what is written above:

12. **The way to have a person look is an email address, and nothing more.** Both notices name
    Connect's support address. No button, no form and no list is built: a person reads the
    email, looks at the record and answers by hand. The 14 days for Tom and the 30 days for
    Connect's answer are words only; no program counts them or reminds anybody. Is an email
    address enough as the "way to contest" of question 4, and must the 30 days be in the
    notice itself? (Today the notice does not say them.)
13. **Maria is offered the same way, with no time limit.** She would write if she thinks the
    record leaves something out. Is that right, or should her notice say less?
14. **The record the app decided by is kept longer than the grades.** The grades of a call
    are removed after 60 days. The short record a decision was made from (how long together,
    how long bad, between which minutes, which grades, how the call ended) is saved with the
    refund request and removed with it after one year, like the rest of a refund request
    today. The proposed Privacy Policy wording says 60 days for the grades; it should say this
    too.
15. **Asking for a refund right after "End call now" is open to everybody already,** with the
    switch in any position, for either reason. It is a small change to section 25: before, a
    customer could only ask from the booked end of the call.
16. **The agreements' words are not changed yet.** The Host Agreement and the Payment Terms
    still say nothing about a decision by the app. The switch must not be set to "On" before
    their new versions are in force (plan 77, "The agreements and the law", point 7).
17. **One more sentence before a customer sends a request,** only while the switch is "On":
    "For a connection issue, the app checks "Call connection": if it clearly shows that Tom's
    connection was bad, you can get a refund without Tom's approval." Without it the
    page would say only "Tom decides", which would not be the whole truth. Is the sentence right
    as it stands, and is it enough as the notice, before the decision, that a program may decide?
    (The words were changed on 23 December 2026, at the founder's wish. Before, the sentence
    read: "If you say the connection was bad and the video service's record clearly shows that
    it was Tom's connection, Connect's app answers by itself." Two new questions come with the
    change. Does "the app checks" still say plainly enough that a program decides? And does
    "you can get a refund" promise more than the rule gives, which also asks that no charge of
    the call was taken yet and that neither person had blocked the other? And is "refund" the
    right word, when what the app does in that case is not to charge the card at all? And one
    more: "Call connection" is the heading of the table the customer is shown, which is put
    together from what the two browsers reported. The app's own decision goes by a different
    record of the same call, kept by the video service's own member in the room, which the
    customer is not shown. The founder chose the short name; is it accurate enough? Settled the
    same day by plan 173, point 21 below: the table now shows that very record.)
    **Changed again on 24 December 2026, at the founder's wish.** The sentence now reads: "For a
    connection issue, if "Call connection" clearly shows that Tom's connection was bad, you get
    an automatic refund." Three questions. "You get" is firmer than "you can get": the rule
    also asks that no charge of the call was taken yet and that neither person had blocked the
    other, and "clearly" stands for three numbers the customer is not shown. Is the firmer
    promise safe? "Automatic" now carries alone the notice that a program decides, and the
    words "without Tom's approval" are gone; is that enough? And "One request per call." is no
    longer on the screen (the rule itself has not changed: the box to ask is not offered a
    second time). Must a customer be told so before sending the one request?
18. **The line before a call now says "may measure", not "measures".** It is shown whenever
    the switch is not "off", whether or not the hidden member's program is running, and the
    switch starts on "On". With "measures", people would have read about a measurement that
    does not happen whenever the program is down. So the line reads: "During the call Connect
    may measure how good each person's connection is. No sound or picture of your call is sent
    to Connect." (Astra's proposal; the founder left the choice to the builder, 3 December
    2026.) Is "may measure" enough as a notice, or does the law want the firmer "measures"
    together with a line that only shows while the program really runs?
19. **The customer is no longer told, on that screen, that the host sees the same record**
    (23 December 2026, at the founder's wish: less to read). Before a request about the
    connection is sent, the customer is still shown the call's connection record, and the
    request is still sent only if the record is the one they saw. The sentence above it is
    gone: "This is the record of the connection on this call. Tom will see the same record
    with your request. Look at it first; then send your request if you still want to." The
    host is shown the record with the request as before. Does the Privacy Policy say plainly
    enough that the host sees this record, now that the screen itself no longer says it?
20. **The caution about the connection record is now behind a small "i"** (23 December 2026,
    at the founder's wish: less to read). Until now it stood in plain sight under the record's
    heading, for the customer and for the host. Now the heading reads "Call connection", and a
    press on the "i" beside it opens three lines: "Approximate times, put together from what
    each browser reported and from the video service's own messages." "A missing report does
    not show that a connection worked." "Nothing here shows whose fault a problem was, or what
    was said or seen on the call." Both people decide about money with this record. Is a
    caution that must be pressed for enough, or should one of the lines stay in plain sight?
    (Since plan 173, point 21, the first line reads "Approximate times, as the video service
    reported them.")
    **Changed on 24 December 2026, at the founder's wish:** the third line is gone. In its
    place: "This is only a connection check. We cannot see or hear your call." Two questions.
    First, the box no longer says that the record does not show whose fault a problem was; is
    that needed, now that the table is the record the app itself decides by? Second, the new
    line is a promise about privacy on a screen. It uses the Privacy Policy's own words ("Staff
    cannot see or hear calls"; "We do not record calls"). The Policy names one exception, the
    still picture a person on the call sends with a report. Is the short line true enough beside
    that exception, or should it be narrower ("This record holds no sound and no picture")?
21. **The customer and the host are now shown the record of the silent program** (plan 173,
    23 December 2026, at the founder's wish). Until now the table under "Call connection" was
    put together from what the two people's own browsers or phones reported, two rows for each
    person; the record of Connect's own program in the call (what the video service tells it
    about each person's connection, point 1 of this section) was used only for the app's own
    answer and shown only to the founder. A person can make their own browser report anything,
    so the table now shows the program's record, one row for each person: about how long each
    connection was "Excellent", "Good", "Poor", "Lost", and for how long nothing is known. It is
    the record the app itself decides by. It is saved with a refund request, as the old table
    was, and kept as long. Does the Privacy Policy say plainly enough that each of the two
    people is shown these grades about the other person's connection?
22. **A call without that record falls back to the devices' reports** (plan 173, the founder:
    rather this than nothing). When the program saved nothing for a call, the table shows what
    each person's own device reported about its own connection, one row for each person, under
    the line "Reported by the two devices." The sentence over the box still says "the app
    checks "Call connection""; for such a call the app never answers by itself, and the host
    decides. Is the one line enough to keep a reader from taking a device's report for the
    trusted record? And should the sentence be left out for such a call?

23. **The host is no longer told, at the request, what happens if she does not answer** (the
    founder, 24 December 2026: the line invited her to wait). Her box and her two emails used
    to say: "With no answer by then, the card is charged in full, and you can still refund Tom
    afterwards." They now say only: "Tom's card has not been charged yet. Answer by {time} to
    choose what to charge. You can collect this call's money once you have answered." The rule
    is unchanged, and the customer is still told it on his side. Does the host have to be told
    the rule at that moment, or is the Host Agreement enough? And does "You can collect this
    call's money once you have answered" mislead, when she can also collect after the time has
    passed without an answer?

24. **The host's answer is worded as a refund, also while the card has only a hold on it** (the
    founder, 24 December 2026). Before the money is taken, her three choices used to read "Charge
    in full", "Charge less: no more than [amount]", "Charge nothing". They now read "Full refund",
    "Partial refund: [amount] US dollars" and "No refund", in that order, and she types how much
    goes back, not how much may be charged. What happens is the same: nothing was charged yet, and
    her answer decides what is charged (a full refund lets the hold go; a partial refund of $20.00
    on a $50.00 call is saved as "charge no more than $30.00"). The customer reads the same words
    on his page and in his email ("Answer: partial refund: no more than $30.00 is charged."), and
    "Past calls" shows "Refund requested", then "Full refund", "Partial refund" or "No refund", to
    both. The Host Agreement and the Payment Terms still describe the choices as "charge in full,
    charge less, or charge nothing"; they were left as they are. Three questions. Is it acceptable
    to call it a "refund" when the card was never charged, or must the screen say that nothing was
    charged? Must the two agreements use the screen's words? And her box no longer says "Tom's card
    has not been charged yet" (it says only "Answer by {time}. You can collect this call's money
    once you have answered."): does she have to be told that at that moment?
25. **The notice of the app's own answer names "Call connection"** (the founder, 25 December
    2026). Both people used to read that the app decided "from the video service's record"; they
    now read: decided by itself, "from "Call connection"", which is the heading of the record on
    the call's page (the example above carries the new words). The notice still says, two
    sentences later, "These grades were given by the video service itself during the call." The
    Host Agreement and the Payment Terms keep "the video service's record"; they were left as
    they are. Is the notice plain enough about what the decision rests on, and must the notice
    and the agreements use the same name for the record?

## 43. Points raised by the review of 3 December 2026 (new, 3 December 2026)

From `docs/legal/lawyer-review-2026-12-03.md`. The documents' versions 2026-12-03 already carry
the wording named here; each point is a question for a licensed lawyer.

1. **The sentence beside the sign-up button now names the button, and its links are blue and
   underlined.** It reads "By pressing "Finish sign-up" you agree to the ..." (and "Accept the
   updated terms" for a new version). The review's reading of Berman v. Freedom Financial (9th
   Cir. 2022), Chabolla v. ClassPass (9th Cir. 2025) and Godun v. JustAnswer (9th Cir. 2025) is
   that a sentence must tie the act to the agreement and the links must look like links. Is the
   screen as it stands now enough, on the website and in both phone apps, without a tick box?
   (The founder chose no tick box.)
2. **A customer in California keeps California law and a California court or arbitration
   seat** (Terms of Service 21.4), because of California Civil Code section 1799.208 (consumer
   contracts from 2025). Is that reading right, and should other states get the same sentence?
3. **A "consumer health data" section for Washington and Nevada** was added to the Identity
   Check Notice (6a), because both states' laws count face measurements. Washington asks for a
   policy of its own behind its own link on the front page. The link is not built. Is the
   section enough as that policy, and is the link needed before any Washington host signs up?
4. **Apple's minimum terms for an app** are now in the Terms of Service (13a): Apple is not a
   party, has no duty of support, and may enforce the terms. Google Play's child-safety
   standard for apps where people meet asks for a published standard and a named contact. Are
   both met by the documents as they stand?
5. **Reading a YouTube channel through Google's interface** binds Connect to tell users that
   they agree to the YouTube Terms of Service and to link Google's Privacy Policy. Both are in
   now (Terms of Service 4.5, Privacy Policy 2.3). Does the same hold for the way the app
   reads a channel today, and what does the rule on deleting stored YouTube data after 30 days
   mean for a host's saved channel name and follower number?
6. **The UK Online Safety Act, section 72,** asks that the terms tell users of their right to
   bring a claim for breach of contract when content is taken down or an account is closed
   against the terms. The sentence is in (Terms of Service 22.11). Does it weaken section 9.4
   ("we may remove anything") for UK users, and how should the two be read together?
7. **"What a booking buys"** (Payment Terms 1.5): the customer buys the host's reserved time,
   not minutes actually talked. It is the review's answer to the rule against penalties
   (California Civil Code 1671(d); Cavendish v. Makdessi and ParkingEye v. Beavis in the UK)
   for late cancelling, not showing up and "End call now". Does it hold?
8. **Which legal paper the authorities need for which data** is now spelled out in the
   Copyright and Content Complaints Policy, section 7 (messages need a warrant under the
   Stored Communications Act; account records a subpoena; 90 days' keeping on request). Is the
   table right, and who at Connect answers such a paper?
9. **New Jersey's law on consumer contracts** (the Truth-in-Consumer Contract, Warranty and
   Notice Act) does not allow a sentence like "void where prohibited" without saying whether
   it applies in New Jersey. A sentence for New Jersey is in (Terms of Service 25.12). Enough?
10. **The fee on a tip is the same for a credit and a debit card.** The card companies' rules
    allow an added fee on credit cards only, some states forbid it, and the UK forbids it for
    consumers. The documents now allow three designs (Payment Terms 11.5). Which one is right,
    and must tips stay off until it is decided? (Tips already raise this in section 33.)
11. **Sign-up is not refused from places under US sanctions.** The Terms say such a person may
    not use Connect; the app does not check. Is the sentence enough before launch?
12. **The promise-free wording.** Every document now says what Connect does and that it is
    not a promise ("we may", "we aim to", "no duty to act on a report"), after Barnes v. Yahoo,
    Calise v. Meta and Estate of Bride v. Yolo. European and UK law, on the other hand, asks
    for clear statements of what a service does with reports. Is the wording right for both,
    or do UK and EU users need firmer sentences in section 22?
13. **The arbitration section** now has: a notice of dispute signed by the person, a personal
    talk before filing, staged hearing of groups of claims with a way out to court, "a decision
    in one case binds no other person", and a court (not the arbitrator) deciding whether
    those group rules are valid. Does it stand after Heckman v. Live Nation (9th Cir. 2024),
    and which provider's rules fit it?
14. **The code repository is public.** It shows how the checks and the automatic pauses work.
    The review advises making it private. Is there any duty the other way?
15. **The EU's Platform Work Directive (2024/2831)** (raised by Astra's review). Does it apply
    to hosts in the EU? If it does, a person and not a program must decide before a host's
    account is restricted or a call's pay is refused. The automatic pauses and the refund the
    app decides by itself would then have to go to a person first for those hosts.
16. **The hidden member and the laws on listening in** in states other than California
    (Washington, Pennsylvania, Massachusetts; raised by Astra's review). The line before a call
    says Connect "may measure" the connection. Must it name the hidden member, and must both
    people agree at the moment of joining, for the measuring to be lawful in every state?
17. **A new version of the Face Check Notice (2026-12-03).** The written agreement now also
    names that Connect fetches the host's picture from Stripe and gives it to Amazon. Is that
    wording the "written release" the Illinois law asks for a disclosure, and do Stripe's terms
    for its identity service allow the picture to be used this way at all?

18. **The picture sent with a report is now kept 6 months after the report is closed, not 30
    days** (plan 80, `plans/80-report-picture-six-months.md`; the founder's decision of
    3 December 2026). An example: Maria, a customer, reports a call with Tom, a host, and adds
    one still picture of the call. Staff close the report. Until now the picture was deleted 30
    days later. But Maria's bank can still dispute the payment for that call for about four
    months, and by then the picture that shows what happened was gone. The founder first
    asked about one year; the advice was 6 months, because it covers the bank's time with
    room to spare and has a reason that can be named, and the founder chose it. The Privacy
    Policy (the short version and section 7) and the Terms of Service (7.2) say 6 months in
    their versions 2026-12-04. The questions:
    - **Is 6 months a time Connect may keep such a picture in the United Kingdom and the
      European Union?** It can show a person who never agreed to it. The ground is Connect's
      legitimate interest in safety, and the review (section 34) called it allowed "if it is
      kept short and seen by few", when the time was 30 days. Is the bank's dispute time a
      good enough reason for 6 months, and would one year have been too long?
    - **May the picture be shown to the bank at all?** The documents say that only Connect's
      staff see it, and nothing in the app sends it anywhere: the answer to a bank dispute is
      put together without it. If the picture may be given to Stripe and the bank as proof,
      the documents must say so first. If it may not, does the reason for 6 months still
      hold (staff can still look at it when a dispute arrives)?
    - **Must the documents name the reason** for the 6 months, or is the time enough? They
      state the time only.
    - **The 6 months run from the day the report is closed, not from the day of the call.** A
      report that stays open for long keeps its picture longer than the bank's time needs.
      Should the time run from the payment instead?
    - **After staff close the report, the picture now stays for six months, not 30 days,
      also when it is one that should not be kept.** Staff still have no
      way to delete one picture early, and no "remove and report" step for it (section 34 of
      this file, part 2, point 2). A reporter can choose a harmless reason and upload a
      picture that shows something illegal. Does the longer time make that step, and a "keep
      this, there is a case" mark, necessary before launch? Neither is built.

## 44. Hosts in six more countries, paid a second way, and a fee shown in two parts (new, plan 78, 3 December 2026; all six parts are built, and people can apply from these countries: the founder's decision of 4 December 2026, see point 18)

From `plans/78-six-more-host-countries.md`. The founder wants hosts in Australia, Singapore, New
Zealand, Japan, Hong Kong and Gibraltar. Stripe refuses the way Connect pays a host today for
these countries. What Stripe's test mode accepted is a second way: the card payment is made **in
the host's name**, and the money goes to the host's own Stripe account at once, less one fee.
An example: Maria in Chicago books Tom in Sydney for $20. Her card is charged $20. Stripe turns
it into Australian dollars and puts it in Tom's Stripe account at once. Connect's fee comes out
of it there. Tom's money waits in his own Stripe account until he presses "Collect", and Stripe
then pays his bank. (Stripe lets money wait there for 90 days at most, so the plan has the app
send it by itself after 75 days.)

Each point is a question for a licensed lawyer (and for an accountant where it says so). None
is settled.

1. **Who is the seller.** Stripe calls the host the "business of record" for such a payment,
   and its own page says the checkout, the receipt, the card statement, the terms and the
   handling of bank disputes must all present the same seller. The Host Agreement already says
   "The call is your service to your customer. We run the website and take the customer's
   payment for you." Do the Terms of Service, the booking page and the receipt say clearly
   enough that Maria buys the call from Tom, and may Connect be the seller of record for hosts
   in 33 countries and the host for six, side by side? (How the payment is set up at Stripe
   does not by itself decide who the seller is in law, or who owes tax; see point 6.)
2. **What Maria's card statement shows.** Stripe's page says the statement then carries the
   host's account name and, when the host is in another country than Connect, the host's
   address and phone number. A host is a private person, often a public one. May Connect's own
   name and support details stand there in the host's place (Stripe has to say whether it
   allows that), and if not, what must a host be told before applying?
   **Built since (piece 2b, 3 December 2026):** the account of a host in these six countries is
   now opened with Connect's name for card statements ("CONNECT"; a payment will add the host's
   short name, "CONNECT* TOM T"). Stripe's test mode accepted it. Whether the host's address or
   phone still shows on a real statement, and whether Stripe allows Connect's name there, is
   still unanswered; nobody can apply from these countries yet.
3. **The money waits in the host's own Stripe account, not in Connect's.** The review of
   3 December called keeping money for years at the owner's wish the point it would change
   (section 32). Does this second way remove that worry for these hosts? Stripe lets money wait
   in such an account for 90 days at most outside the United States, so the plan has the app
   send it to the host's bank by itself before then. Host Agreement 7.7 already allows sending
   sooner "where the law, Stripe or a bank requires it". Is that sentence enough?
4. **Taking money back out of the host's own Stripe account.** A refund the host decides, a
   take-back after a lost bank dispute (sections 16 and 20) and the 25-cent collection charge
   would all be taken from money that is already in the host's account. (The refund the app
   decides by itself, section 42, only lets a hold go and takes nothing from the host. If a
   person at Connect later overturns it, Connect owes the host that call's earnings, and for
   these six countries Connect cannot send its own money to a host through Stripe.) In a
   test, a refund after the money had left for the host's bank put the account below zero;
   Stripe's page says it can then draw on the host's bank account in Australia and New
   Zealand, and names no such right for Singapore, Japan, Hong Kong or Gibraltar. Does the
   Host Agreement (6.5, 8.5, 9) give Connect the right to do each of these, is a separate
   written permission needed where a bank account is drawn on, and what is the 14-day notice
   of section 20 worth when the money is taken from the host's own account?
5. **A fee that differs by country and is shown in two parts.** The plan shows a host
   "Connect's part: 2%" and "Stripe's part" for the host's country (for Australia about 5.5%
   plus 20 cents when Maria's card is not Australian), and the total. Stripe's part is a rate
   Connect states from Stripe's price list, not what Stripe took on that very payment; the two
   can differ by a little. Is "Stripe's part" a fair name for it, must the page say that
   Connect carries the difference either way, and how must Host Agreement 6.2 be written (a
   list by country; 30 days' notice when Stripe changes a price or an exchange rate moves the
   fixed part)? Australia has its own law on unfair terms in contracts with small businesses;
   does 6.7 pass it?
   **Built since (part 1, 3 December 2026), for the 33 countries of today:** the Hosting page,
   the results page of a call and the phone apps now name the two parts ("Stripe's part: 2.9%
   plus 30 cents … Connect's part: 2% … Together that is 4.9% plus 30 cents"), and say that a
   difference to Stripe's own bill is Connect's. No amount changed. Host Agreement 6.2 still
   names one fee, "we keep 4.9% …", with the same total. Is it right for the pages to call
   2.9% plus 30 cents "Stripe's part" while the agreement says Connect keeps the whole fee, or
   must 6.2 name the two parts first?
   **Shortened since (6 December 2026, the founder found the paragraph too wordy):** the
   paragraph under "Getting paid" now reads "The fee is 4.9% plus 30 cents per paid call:
   Stripe's part is 2.9% plus 30 cents and Connect's part is 2%. A card from outside the United
   States costs another 1.5%. Each collection costs 25 cents." It **no longer says** that a
   difference to Stripe's own bill is Connect's; the host still pays exactly the stated rates.
   It also no longer names the 2 days after a refund request, only "or later if the customer
   has not paid yet or asks for a refund". Must either sentence come back?
   **Changed since (7 December 2026, the founder's wish):** the last sentence now reads "Each
   collection costs 25 cents, which is Stripe's charge." Stripe's price list of that day says
   "0.25% + 25¢ per payout sent", taken from Connect; the host pays only the 25 cents, and
   Connect pays the 0.25% out of its own part. May the page call the 25 cents "Stripe's
   charge" while the Host Agreement (6.4) calls it Connect's collection charge, and must the
   sentence change if Stripe changes its price for Connect?
   **Named differently since (21 December 2026, the founder's wish):** the screens no longer
   say "Stripe's part" and "Connect's part". They say "fee for hosting" and "payment
   processing fee". The sentences and the questions are in section 105.
6. **Tax, for the accountant too.** As seller of record the host sells from Australia,
   Singapore, New Zealand, Japan, Hong Kong or Gibraltar. Does the host owe goods and services
   tax or consumption tax on calls, does Connect owe it on its fee to that host or on the
   whole sale as the operator of the platform (Australia, New Zealand and Singapore have rules
   that treat a platform as the seller of digital services), and must Connect register or
   report anything in any of the six?
7. **Laws of the six places.** Japan's law on distance selling asks a seller to publish who
   they are (Stripe asks its Japanese sellers for such a page); who publishes it for a host,
   and with which address? Beyond that: Japan's and Singapore's payment-services laws,
   Australia's Online Safety Act and its consumer law, and the privacy laws of all six
   (Australia's Privacy Act, Japan's APPI, Singapore's PDPA, Hong Kong's PDPO, New Zealand's
   Privacy Act, Gibraltar's GDPR) for the host's identity papers and the customers' details.
8. **The agreements describe one way of paying.** The Host Agreement names no list of
   countries (a host must "live in one of the countries where we can pay hosts"; the list is
   in the code). But its sections 5, 6 and 7 (we take payment for you; fees; "you collect";
   when money is ready) describe today's way. Which sentences there, in the Terms of Service
   and in the Privacy Policy must change before a host in the six countries can apply, and may
   one Host Agreement cover both ways?
9. **Losses Connect carries.** With this way Connect, not Stripe, makes good an account that
   stays below zero, and the bank's money in a dispute is taken from Connect first, in the
   host's currency. Is there anything in the laws above that stops Connect from recovering
   such a loss from the host later?
10. **A refund after the exchange rate has moved.** Stripe's page says a refund of a payment
    that was turned into another currency is counted at the rate of the day of the refund, so
    it can cost a little more or less than what arrived. Stripe still has to say on whose
    account that difference first falls. The founder decided (3 December 2026) that Connect
    carries it and the host gives back only what arrived. Does the Host Agreement need a
    sentence for that?
11. **The 25 cents, and Connect's own part, in the host's money (for the accountant too; found
    while building, 4 December 2026).** For these hosts Stripe counts everything in the host's
    money. The app therefore takes the collection charge as what 25 US cents are in the host's
    money at the rate of one of the host's payments (38 Australian cents in the test), and the
    page says "about". The Host Agreement says "25 cents": does it need a sentence that for
    these hosts it is the same amount in their money, at Stripe's rate? And Connect's part of
    the fee reaches Connect's Stripe balance in the host's money, not in US dollars. For the
    accountant: in which money and at which rate is that income written into Connect's books,
    and what Stripe keeps for turning it into US dollars (a question to Stripe).
12. **Money that has waited 75 days is paid to the host's bank by the app (built, piece 2e,
    4 December 2026).** Stripe does not let money wait in such a host's own Stripe account for
    more than 90 days. So once a payment has waited there for 75 days, the app has everything
    of that host's that is ready paid to the host's bank, less the usual 25 cents (the founder's
    decision of 4 December 2026; until then this send was free), and tells the
    host by message and email. It does so whether the host uses the account or not. The Host
    Agreement (7.7) lets Connect send earnings sooner "where the law, Stripe or a bank requires
    it": is that sentence enough for this, or should the agreement name the 75 days for these
    hosts? The earnings page says it in plain words. (The 75 is my number, not the founder's.)
13. **Taking money back from such a host after a refund (built, part 3a, 4 December 2026).**
    The steps are the ones of section 7 of the Host Agreement for every host: Connect refunds
    the customer, the host gets the notice, and 14 days after it arrived the amount is taken
    back. Two things differ for these hosts. First, the amount is taken in the host's own
    money, at the exchange rate of the payment it belongs to, and the notice names it in US
    dollars with "about" the amount in the host's money: does the agreement need a sentence
    for that? Second, the money is taken out of the host's own Stripe account, which may hold
    nothing by then. Stripe lets that account go below zero, and the host's next earnings
    cover it first: the next collection pays the bank only what is left after that, and the
    earnings page says so. Is "we take it out of your next earnings" covered by the
    agreement's words on set-off, for a host in each of the six countries? What Stripe does
    with an account that stays below zero is a question to Stripe.
14. **A bank dispute lost before such a host has collected (built, part 3b, 4 December 2026).**
    For every other host the share of a disputed payment is still with Connect until the host
    collects, so after a lost dispute it simply stays there. For these hosts the share is
    already in the host's own Stripe account. So when the dispute is lost before the host has
    collected, the app takes the host's part back out of that account at once, without the
    notice and the 14 days, and tells the host in a message and an email. (The notice and the
    14 days stay for money that already went to the host's bank; that case works as in point
    13.) Does the Host Agreement need a sentence that allows this taking without notice, for a
    host in each of the six countries? If the bank decides the other way after all, Connect
    owes the host that money and pays it by bank transfer, outside Stripe.
15. **A tip for such a host (built, part 4, 4 December 2026).** Maria gives Tom, a host in
    Australia, a tip of 5 dollars. As for a call, her card is charged in Tom's name, and Tom is
    the seller on her card statement. The page tells her before she pays: "Tom receives the
    whole $5.00. Connect keeps nothing of it; the payment fee covers what the payment itself
    costs." The payment fee follows Tom's country (she pays $5.50; for a host in the United
    States it would be $5.46). One price has to be shown before Maria types her card, so the
    fee is always Stripe's rate for a card from abroad. When her card is Australian, Stripe
    charges less, and Connect keeps the difference (about 10 cents on this tip). For today's
    hosts it is the other way round: a card from abroad costs Stripe more than the fee, and
    Connect carries that. Is the sentence "the payment fee covers what the payment itself
    costs" still fair in both cases, or should it say "about what the payment costs"? And is
    anything different for a tip, as against a call, when the host and not Connect is the
    seller (consumer law of the six countries, tax on a gift of money)?
    One more point for the documents: the Payment Terms give "$5.46" as the example of what
    a 5-dollar tip costs. That is right for every host of today. Before a host from the six
    countries can apply (part 6), the example needs the words "for a host in the United
    States" or the like, and a sentence that the payment fee depends on the host's country.
    After the fact a tip follows the rules of a call (points 13 and 14): a tip that Connect
    gives back after the host collected it is taken back with the notice and the 14 days; a
    tip whose bank dispute is lost before the host collected it is taken back out of the
    host's Stripe account at once, without notice.
16. **Memberships for these hosts (built, plan 78, part 5, 4 December 2026; the founder chose
    this way), and still no project contributions.** A host in the six countries can offer a
    membership like any other host. (The sign-up list is open since part 6, point 18.) A
    contribution to a project is still refused for them, and the documents must
    not promise one. How a membership works for them: Maria pays Tom, a host in Australia,
    60 dollars for a month. The whole amount, less the fee, is in Tom's own Stripe account
    from the day it is taken, before Maria has used a minute. Tom cannot collect it until
    the month is over (one day after its end), and not while money of that month is still
    owed back to Maria. Money that goes back to Maria before then (time Tom cancelled or
    gave back, the cancellation in the first 14 days) comes out of Tom's Stripe account, and
    the fee on it goes back into it. The questions:
    - Is the month's money in Tom's account a prepayment that Tom holds for Maria, and does
      the law of any of the six countries ask something for it (a trust account, a refund
      right, a limit, a licence)?
    - Tom waits up to a month for money that is already in his own account, because the app
      does not let him collect it sooner. For a host of today a share becomes theirs call by
      call. The Host Agreement (section 7) does not say this yet: it needs a sentence for
      these hosts before one can apply. Is making him wait in this way sound, and does it
      need his clear agreement at sign-up?
    - If Tom's account is closed or emptied by Stripe during the month, money owed back to
      Maria cannot come out of it, and Connect would have to pay her. Should the Host
      Agreement say that Tom then owes this to Connect?
    - The Payment Terms and the membership words Maria agrees to do not say who the seller
      is. For these hosts the seller on her card statement is Tom ("CONNECT* TOM T"). Does
      she have to be told before she joins?
17. **A member's month, after the fact** (plan 78, piece 5d, built 4 December 2026). For a
    host in the six countries a
    member's month is one earning, collected once the month is over. After the fact it
    follows the rules of a call (points 13 and 14). Time of a call that Connect gives back
    after the host collected the month: Connect pays the member, and the host's part is taken
    back out of the host's Stripe account with the notice and the 14 days. A bank dispute
    over a month that is lost before the host collected it: the host's part is taken back out
    of the host's Stripe account at once, without notice; lost after the host collected it:
    with the notice and the 14 days. The questions of points 13 and 14 are the same here. One
    more: a month can be much more money than one call. Does that change anything about
    taking it at once, without notice?

18. **The sign-up list is open for the six countries** (plan 78, part 6, built 4 December
    2026). The founder decided on 4 December 2026 that people can apply from the six countries
    from the day this part is merged; a switch on the founder's page closes them again. The
    builder's own advice had been to wait for Stripe's written yes, and it is written here so
    the lawyer knows what is and is not settled:
    - **Stripe has not said yes in writing.** The nine questions of the plan (who is the seller
      on the card statement, how Stripe's fees in the host's money are settled, the 90 days, an
      account below zero, Japan's notice for a seller, and the others) are still open. Should
      the six be closed until Stripe has answered?
    - **A new draft of the Host Agreement, version 2026-12-09, has a section 21** for these
      hosts: the customer's card is charged in the host's own name; the rates by country; the
      share waits in the host's own Stripe account; "Collect" pays from there; a member's month
      is collected once the month is over; money that waits 75 days is paid out; refunds and a
      lost bank dispute come out of that account. It was written by the builder, not by a
      lawyer. Is it sound, and is "this section applies where it differs" enough, or must
      sections 5 to 9 be rewritten for these hosts? Does such a host need her own agreement?
    - **Section 5 calls Connect the host's agent for taking payment.** For these hosts the
      charge is made in the host's own name. Is "agent" still the right word, and who is the
      seller in law: the host alone?
    - **What the sign-up form says before she applies.** As soon as she picks one of the six,
      the form shows her country's fee with an example in cents, that her name stands on the
      customer's card statement after "CONNECT*", and that her earnings wait in her own Stripe
      account. Is that enough notice before she accepts the agreement?
    - **Japan.** A seller in Japan may have to publish a notice under the law on specified
      commercial transactions (name, address, phone). Nothing in the app asks a host in Japan
      for it or shows it. Must it, before a host from Japan takes a call?
    - **The customer's documents** (Terms of Service, Payment Terms) still do not say that for
      these hosts the seller on the card statement is the host (see point 16). No customer has
      been asked to accept words about it.
    - **Tax.** The six countries have their own rules for a person who sells a service there
      (GST in Australia, New Zealand and Singapore, consumption tax in Japan). Section 16 of
      the Host Agreement leaves taxes to the host. Does Connect owe anything itself, as the
      platform, in any of the six?

## 45. A record is not deleted while a case about it is open (new, plan 81, 3 December 2026; built in four parts, 3 and 4 December 2026: the timers, the button for staff, the wipe of a deleted account, and the words in the documents and on the screens)

From `plans/81-do-not-delete-yet.md`. The app deletes some records by itself when their time
is over: the texts of a refund request after one year, the picture sent with a report 6 months
after the report is closed, and emails after two years. Today the timer looks only at the
date. The review of 3 December (sections 15, 19 and 34, and point 5 of "What the app needs")
says that destroying evidence once a dispute is known can be punished by a court. The founder
asked for a plan with two rules.

Rule 1, automatic. Maria asked Tom for a refund 11 months ago, and now her bank has opened a
dispute about that payment. The timer would see the open dispute and leave the refund texts
alone until the bank has decided. "Open" means: a refund request nobody has answered, a report
staff have not closed, or a bank dispute the bank has not decided, each about the same call.
While one of them is open, the refund texts, the pictures of reports about that call and the
emails that belong to them all stay.

Rule 2, by hand. Maria's lawyer writes a letter, or the police ask about a report. Staff press
"There is a case, keep this" on the refund request or on the report, and give a reason. The
timer skips that record until staff press "The case is over". Each press is written down with
who and when. Staff may press it on less than a signed request, such as a phone call.
Is that wise, or should the button wait for something in writing?

The questions:

1. **Is "still open in the app" the right line for rule 1?** The duty to keep evidence starts
   when a dispute is known or can reasonably be expected. Is an unanswered refund request, an
   open report or an undecided bank dispute enough of a sign, and is anything missing that
   the app knows about (for example money a host still owes back after a lost dispute)?
2. **Rule 1 looks at the same call only.** A dispute about another call between the same two
   people does not hold this call's records. Is that too narrow?
3. **When the case ends, the record goes at once if its time is over.** Should there be a
   waiting time after a bank's decision or after a claim is settled, and how long?
4. **Rule 2 and the privacy laws of the United Kingdom and the European Union.** A record is
   kept past the time the Privacy Policy gives, on the word of one member of staff. Is
   "needed for a legal claim, a complaint or a request from an authority" a sound ground? Must
   the person the record is about be told? How often must a mark be looked at again, so that
   nothing is kept without end? The plan shows staff a count of the marks and the oldest date;
   it sets no review date.
5. **A person asks Connect to delete what it holds about them, or deletes their account, while
   a mark is on.** The plan keeps the marked record. Is that covered by the exception for
   legal claims, and what must the answer to that person say? The page for deleting an
   account and its email promise today that only the records of a payment with something
   open are kept past 30 days; the plan adds a sentence there for a refund request's texts
   kept because of an open report or a mark by staff. Is that sentence enough?
6. **What the documents must say.** The plan proposes this sentence for the Privacy Policy,
   section 7: "We keep the texts of a refund request, a picture added to a report and the
   emails that belong to them longer than their time in two cases. First, while something
   about the same call is still open with us: a refund request that has not been answered, a
   report we have not closed, or a bank dispute that has not been decided. Second, while we
   know of a legal claim, a complaint, or a request from the police, a court or another
   authority that they are needed for. We also keep an email about a bank dispute while the
   bank has not decided. When that is over, the usual time applies again." Is it enough, and
   is it honest
   enough about a hold that could last years? The Terms of Service (7.2) and three sentences on
   the screens give the picture's 6 months flatly and would get "unless it is still needed for
   an open case".
7. **Messages between a host and a customer are not covered.** They are deleted 12 months
   after they were sent. The Privacy Policy (section 7) already says "unless the law requires
   us to keep it longer", but the app has no way to do that: a reported message is copied and
   kept with its report, and a conversation nobody reported cannot be kept past its time. The
   Copyright Policy (section 7) promises that on a signed request from an authority Connect
   keeps the records it names for 90 days, and 90 more if asked again. Must the app be able
   to do that for messages before launch?
8. **Emails that are legal notices** (a notice of new terms, an email about a pause or a
   closing of an account, a notice that money will be taken back). The review asks to keep
   those with their text for seven years, not two. That is not in this plan. Is seven years
   right, and for which kinds?
9. **May the kept records be given to anyone?** Rule 2 keeps a record because of a letter or a
   call from outside. The documents say that only Connect's staff see a report's picture. What
   may staff hand to a lawyer, a court, the police or a bank, and what must the documents say
   first? (For the picture and a bank, the same question is in section 43, point 18.)
10. **A deleted account, while a report about one of its calls is open (built, part 3).** Una
    deleted her account. Before that she reported Tom after a call, and staff have not closed
    the report. From day 29 the app removes her sign-ins, her page and the rest as usual, but
    it keeps that call's records (its note, the texts of its refund request, the emails filed
    under it) and also her name and her email address, until staff close the report. That is
    how the wipe already treated an open bank dispute or a refund request without an answer.
    Is it right that an open report keeps the name and the address too, on either side of the
    report? A report that staff forget to close would keep them without end; staff's list of
    closed accounts shows the reason, and nothing else reminds them.
11. **A deleted account and staff's mark (built, part 3).** Wim deleted his account. Staff
    keep his refund request for a case. His name and address are replaced as usual; the
    request keeps its texts, and the email that told him the decision is kept whole, so it
    still shows the address it was sent to. Is that acceptable, or must the address in a kept
    email be removed while its text is kept?
12. **After the case, a deleted person's kept texts go at their usual time, not at once
    (built, part 3).** When staff press "The case is over" for Wim's request, his account is
    already finished and the daily wipe no longer visits it. The texts then go by the yearly
    timer (one year after the request) and the email by the two-year timer. If the case ended
    early, they stay until then, although he asked for deletion. Should the app remove them at
    once in that case?
13. **The words as they now stand (built, part 4).** The sentence of point 6 is in the draft of
    the Privacy Policy of 6 December 2026 (section 7, under the table, with a line in four
    rows of the table and in the short version). Against point 6 it says "a refund request
    that still needs an answer" (a request on a call that was never charged needs none), it
    names the emails more exactly ("We also keep the emails about a report while we have not
    closed it, whether or not it is about a call, and the emails about a bank dispute while
    the bank has not decided or something else about the same call is still open"), and it
    adds: "This holds after you delete your account too: while one of those three things is
    open about a call of yours we also keep your name and your email address, and an email we
    keep for a legal claim, a complaint or an authority still shows the address it was sent
    to." The Terms of Service (draft of 6 December 2026, section 7.2) and three sentences on
    the screens say "unless it is still needed for an open case". The page for deleting an
    account and its first email say: "The same goes for a call of yours with a refund request
    that still needs an answer or a report we have not closed: we keep its records, your name
    and your email address until it is closed. A refund request or a report that is needed for
    a legal claim, a complaint or a request from an authority is kept, with its emails, until
    that is over." The last email, sent when the details are removed, used to end "We do not
    keep the address." It now says: "We have removed the address from your account. It can
    still appear inside a record we keep, such as a report or an email kept for a legal claim,
    a complaint or a request from an authority." Are these words enough, and is the last one
    acceptable to say to a person who asked to be deleted?

## 46. A host's page is shown before the identity check; the check comes before her first call (new, plan 82, 4 December 2026)

What changed, by the founder's decision: a host's page used to stay hidden until she had
passed the identity check at Stripe (a real person, 18 or older) and proven one social
account. Now the page is shown as soon as one social account is proven. She must pass the
identity check before she can accept a request for a call, switch on "available now", offer a
membership, or keep or propose a time for someone. So no call is ever held, and no money is
ever taken, for a host who has not passed. The reason for the change: fewer people give up on
becoming a host.

- **A person under 18 who lies about her age can now have a public page.** She ticks "I am 18
  or older" at sign-up and proves a social account. Her page, with her photo, her name and her
  social account, is then public, and adults can send her requests for a call (a day, a time
  and a short note), until she tries to accept one and the identity check pauses her account.
  Before this change her page was never shown. She can never be on a call or be paid. Is the
  tick enough for that stretch, in the United States, the United Kingdom and the European
  Union (child-safety and online-safety law, and the app stores' rules)? Should a page whose
  host has not passed the check show less (no photo, say), or carry a mark?
- **The home page's sentence.** It said "Every host's ID is checked." It now says "Every host
  confirms their ID before a call." Is that a safe thing to say?
- **The new drafts.** The Terms of Service (draft of 7 December 2026, section 4.4), the Host
  Agreement (draft of 7 December 2026, section 2.1) and the Identity Check Notice (draft of 4
  December 2026, section 1) no longer say that every host has passed the check before her page
  is shown. They say that a page may be shown before the check, that every host has passed it
  before she takes a call, and what she cannot do until then. Are the new sentences right, and
  does the Terms' sentence "its being shown does not mean that the host has passed the
  identity check" protect Connect enough when a customer asks a host who never passes?
- **A customer is not told** whether the host she asks has passed the check yet. Her request
  is free to send and runs out unanswered if the host never passes. Must she be told?

## 47. A host changes the country on her host profile (new, plan 83, 4 December 2026; decided by the founder; the wrong pick and the real move between the 33 countries are built, moves into and out of the six new countries are not)

From `plans/83-a-host-changes-her-country.md`. The planner's own research, with its sources, is
in `docs/research/a-host-moves-country.md`; the founder asked for it ("you do the law
research"). The planner is not a lawyer, so each finding below ends in a question.

A host picks her country once, at sign-up, and her payout account at Stripe is opened for that
country. Stripe never changes the country of an account: its own page says a new account must
be opened. The founder decided that hosts do both of the following themselves, with nobody at
Connect involved.

The wrong pick. Mei lives in Toronto and picked "United States" by mistake. Nobody has booked
or paid her yet. She changes the country herself; her unused Stripe account is closed and
payout setup starts again for Canada.

A real move. Tom is a host in London with earnings, booked calls and members. He moves to
Berlin and presses "I have moved to another country". He sets up a second, German payout
account at Stripe. From the moment Stripe says it is ready, his profile says Germany and his
earnings go there. His UK account stays open and unused, so that his share of a late refund
or a lost bank dispute can still be taken back from it. Maria, a customer, pays Connect as
before and notices nothing.

The questions:

1. **Tax forms in the year of a move.** Found: the United Kingdom's tax office says in its
   manual that a platform goes by the seller's most recent main address, the one at the end of
   the year. The European rule (DAC7) counts a seller as living in the country of her main
   address and also in the country that gave her tax number. The app keeps the old country,
   the new country and the day of each move; the tax details are collected by Stripe's forms.
   Is that enough, and is anything different for a host who moves into or out of the United
   States (the 1099-K)? (See also sections 6 and 11, and
   `docs/research/tax-forms-for-hosts.md`.)
2. **Is Stripe's check enough as proof?** Connect asks for no document of its own. Tom is not
   moved until Stripe has checked his address, ID, tax number and bank in the new country.
   Found: the European rule lets a platform rely on a check for 36 months unless it has reason
   to know the details became wrong; a host saying "I moved" is such a reason, and Stripe's
   new form is the new check. Is that a fair reading?
3. **Must a customer be told?** Maria booked a call, or pays for a membership, when Tom was a
   seller in the United Kingdom. The call happens when he is a seller in Germany. The app
   shows a host's country to nobody but the host, so nothing Maria was told becomes wrong. The
   planner's understanding is that her rights follow, in the main, from where she lives. Is
   that right, and does she have to be told anything?
4. **The words.** The Host Agreement says today (section 2.2): "It cannot be changed later by
   you. Your payout account must be in that country." The new draft (the Host Agreement of
   2026-12-08, written with the wrong pick) says that a host can change her country herself
   until her first request or booking, that after that a change needs a new payout account
   first, that she must change it when she moves, and that she can no longer be paid if the
   new country is not on the list. The sign-up form says "you can change it yourself only
   until your first request or booking". Are those the right promises?
5. **The old Stripe account stays open.** Tom's details stay at Stripe in an account he no
   longer uses, with no end date, so that money can be taken back. The app closes no host's
   Stripe account today either, not even after she deletes her Connect account. Is that
   covered by the Privacy Policy, and should there be an end date after all?
6. **A host who moves to a country that is not on the list.** She cannot be paid there, and
   the app changes nothing for her. May she go on being paid through her old account and her
   old bank, or must Connect stop paying her once it knows?
7. **Two accounts at once (the six new countries, part 3 of the plan).** A host who moves
   between a country where Connect takes the payment and one where the card is charged in her
   own name has two accounts that both work for a while: old payments finish in the old one,
   new payments go to the new one. For a few weeks customers of the same host have two
   different sellers of record (Connect's way for an old booking, the host herself for a new
   one). Does anything have to be said to them? (See section 44.)
8. **The form shows her own country first** (added 4 December 2026, on the founder's wish). When
   someone applies to host, the list of countries starts on a guess: from the time zone her
   browser or phone reported at sign-up, and if that names no country of the list, from the
   country the network says she connects from. Nothing is saved from the guess; she sees a
   sentence that asks her to check it. Does the Privacy Policy have to name this use of the
   time zone and of the network's country?
9. **Three things the real move does, as built** (added 4 December 2026). (a) Tom cannot
   start a move while he owes money back or a customer's bank dispute is open. If he has
   really moved, the app goes on saying "United Kingdom" until that is settled. Is that a
   problem for the tax forms of question 1? (b) His yearly statement says "Based in the
   United Kingdom until 14 March, in Germany from then." The day is the day Stripe finished
   checking his German account, not the day he moved house, and the statement is "a summary
   for your own records, not a tax form". Should the line say so, or name the payout account
   and not where he was "based"? (c) At the switch Tom is told in writing that his UK account
   stays open, and his Hosting page offers a button to keep its bank details right. Is that
   enough notice for question 5?
10. **A card charged in the name of an account in a country she has left** (added 4 December
    2026, part 3 of the plan; it happens only once the move between the two ways is switched
    on). Mia is a host in Sydney. Ana books a call with her for next week, and the payment is
    written down for Mia's Australian Stripe account. Before the call Mia moves to London and
    her new account is checked by Stripe. Ana's card is still charged in the name of Mia's
    Australian account, the money lands there, and Mia collects it from there (the founder's
    rule: a payment keeps the account it was made for). So for some days Mia is the seller of
    record through an account in a country she no longer lives in. Is that allowed, and for
    how long? The same holds for a member's month that was already written down, and for
    extra minutes on such a call.
11. **Collecting from two places, one at a time** (added 5 December 2026, part 3 of the plan,
    piece 3b; it happens only once the move between the two ways is switched on). Tom moved
    from London to Sydney. For some weeks he has earnings Connect holds for him (his London
    calls) and earnings in his own Australian Stripe account (his new calls). One press of
    "Collect earnings" collects from one of the two, the one with the oldest money, and the
    other can be collected 24 hours later. Three things follow. (a) Each collection takes the
    usual 25 cents, so Tom pays it twice where a host who did not move pays it once. The Host
    Agreement (section 7.7) speaks of the charge "for each collection": is that enough, or
    must a host who moves be told before she moves? (b) What Connect holds for Tom is sent to
    the account he left in the United Kingdom, and from there to his UK bank, with no choice
    offered, although he now lives in Australia. Stripe does not let Connect send money to an
    Australian account. Is that allowed, and does he have to be told at the move? (c) If Tom
    gives no sign of life for 90 days, the app sends what Connect holds for him to that UK
    account by itself, as for any silent host; what is in his Australian account is paid to
    his Australian bank by itself once it has waited 75 days there. Do the words of section
    7.7 cover a host with two accounts?

12. **A host moves between the two ways of being paid** (added 5 December 2026, part 3 of
    the plan, piece 3c: this is now built). Tom moves from London to Sydney and starts the
    move himself; when Stripe has checked his Australian account, the app switches him. Four
    questions. (a) From the switch on, his customers' cards are charged in his own name and
    he is the seller of record, with Australia's fee. He accepted the Host Agreement as a
    host in the United Kingdom. Before he starts the move he is shown Australia's fee
    sentence, the same one the sign-up form shows; he accepts nothing again. Does the Host
    Agreement cover both ways for a host who changes from one to the other, or must he accept
    something at the move? (b) At the switch he is told in writing: "Your earlier payout
    account (United Kingdom) stays open: what you earned before the move is still sent to it
    when you press 'Collect earnings', and a refund after collecting is taken back from it."
    Is that enough notice for points 10 and 11? (c) Tom has a project with monthly
    contributors. Projects are not offered in the six countries, so from the switch on their
    monthly payments are not charged, and they start again, the missed months skipped, if he
    moves back. Tom reads this before he starts (on the website). His contributors are told
    nothing at the switch, as when the founder switches projects off. Must they be told, and
    must they agree again before the payments start again after, say, a year? (d) A host who
    never set up payouts and for whom Connect holds a tip cannot change her country to one of
    the six until she has set up payouts in the country she is in now. If she has really
    moved to Sydney, she cannot do that (Stripe checks her address), and the tip waits. Is
    that acceptable, or must there be another way to pay such a tip out?

## 48. A call now is paid for after the call, with nothing reserved beforehand; and one ID for one account (new, plan 85, 5 December 2026; decided by the founder; built 6 December 2026)

*6 December 2026:* built, and by the founder's decision of that day it is the only way for a call
now with a host who charges. There is no switch to go back to holding the price beforehand.
Two things in the drafts no longer fit and are for the next drafts:
- The Payment Terms of 6 December still list "an instant call with a length you chose", whose
  price "is held as soon as the host accepts" (3.2), and say how it is charged (4.2). No such paid
  call can be made any more. (A call now with a host who does not charge still has a length, but
  nothing is held or charged for it.)
- The Terms of Service of 6 and 7 December say in their short version "Your card is held before
  the call." without the exception; the exception comes with the draft of 8 December, and the Host
  Agreement's words about the host's loss and the fee with the draft of 10 December. Nothing was
  in force on those days (the app is not live), but the dates should be looked at together.

From `plans/85-call-now-pay-after.md`. Every other paid call on Connect reserves the full price
on the customer's card before the call. A call now will not. Ben presses "Call now", his saved
card is only checked, he talks to Anna, and he is charged afterwards for the minutes both were
there. Shortly before the first 15 minutes are over, and then before every hour is over, the
app asks his bank to hold the price of that whole part (as built, 6 December 2026: the plan
first said "the minutes just used"). What is taken, about a day later, is only the minutes
both were there in that part; the rest of the hold is let go. One exception, the last part of
a call: when the call can get no more time anyway (a booked call of either person is near,
6 hours are reached, or one of the two has left), the bank is not asked during that part. It
is asked once after the call, for exactly the minutes both were there in it. If the bank says no, the call
ends after a 2-minute countdown, and Ben owes only the minutes that were talked.

1. **The host carries the loss.** If the card cannot be charged, Connect does not pay Anna for
   that call. She is told on her "Available now" screen, in the Host Agreement, and when it
   happens. She also pays the fixed part of the card fee (30 cents in the United States) on
   each payment of a call now, and a call now longer than about 13 minutes has two payments or
   more where a booked call has one (the founder's decision); she is told on the same screen
   and in the Host Agreement. (Changed on 20 December 2026, plan 153 part 4, the founder's wish
   for less to read: on that screen the two paragraphs are no longer in view by themselves when
   she switches "Available now" on. They stand behind the small "i" beside the switch, one
   press away, on the website and in the apps. In view is only "Keep the app open: leaving it
   switches this off." Is a text one press away still "told"? Changed again the same day,
   part 5, the founder: "it is still too much text". Nothing stands in view any more while it
   is on, and behind the "i" are three short sentences: "People on your page can call you
   right away. You have 2 minutes to answer." "The customer pays after the call. If their card
   fails, the call ends and you are not paid for up to about an hour and a quarter of it."
   "The fixed card fee comes out of your share for each payment. A long call can be more than
   one payment." Not on that screen any more: when the bank is asked, which card counts as
   known, how many payments a call of a given length has, and that the customer cannot book
   until he has paid. Does the Host Agreement have to carry each of these?) Is that enough for the term to hold against a host, in the United States and in
   the countries where hosts are consumers or small traders with protection against unfair
   terms? Does it change who the seller is, or Connect's role as the host's agent for
   collecting payment?

2. **Charging a saved card later, for an amount not known beforehand.** Ben ticks a box when
   he saves his card. The words beside it must cover: a price by the minute, no upper limit he
   chose, a charge after the call, and, while it runs, a hold for the whole first 15 minutes
   and then for each whole hour, of which only the minutes used are taken (so his bank may
   show more as pending than he will pay); and for the last part of a call, a payment asked
   for only after the call, for exactly the minutes used. What must those
   words say for the card networks' rules on stored cards and for consumer law (in the European
   Union and the United Kingdom, the bank may ask the customer to approve a payment made
   while he is not on a payment page)? Is a call with no agreed upper price a problem
   anywhere?
   *The words now exist (plan 85, part 2, 6 December 2026), as a first version to be read:*
   `payAfterCardTermsWords` in `src/lib/booking/now-words.ts`, shown beside the box on the page
   where Ben asks, together with the points above it (`payAfterPoints`). They say: the card is
   kept for this call; nothing is held when he asks or when she accepts; the price for 15
   minutes and by the minute, for the time both were in the call; that his bank is asked during
   the call for each part (the first 15 minutes, then each hour) and that the card is charged
   after the call, also for a part the bank was not asked about; that he owes what does not go
   through and cannot ask for or book a new call until it is paid; when the card is removed;
   and the 14-day sentence, "to take place right away". The same holds for the words he reads
   when he pays what he owes (`owedPoints` in `src/lib/call-page/words.ts`) and the sentences
   Anna reads beforehand (`payAfterHost` and `payAfterHostFee` in `now-words.ts`).

3. **Pausing a customer's account for a failed payment.** Ben cannot ask for or book any new
   call (a free one and one from a membership too) until he has paid what he owes; paying lifts
   the pause by itself. Calls he had already booked stay. Is a pause for a debt,
   decided by the app with no person involved, fair? What must the notice say, and must there
   be a way to object (the debt may be wrong: a call the customer says did not happen)?

4. **Refusing prepaid cards** (and the few cards whose kind Stripe cannot tell) for a call
   now, while they are accepted for booked calls. Is
   refusing one kind of card allowed under the card networks' rules and under the laws on
   payment discrimination?

5. **Remembering a card across accounts.** A card that still owes for a call now is refused
   for a call now on any other account. The app keeps Stripe's mark of the card number (not
   the number). Is that mark personal data, what is the lawful reason to keep it, for how
   long, and what does the Privacy Policy have to say?

6. **One ID for one account.** Written as plan 86; the questions are in section 49.

7. **The words in the agreements (plan 85, part 4, 6 December 2026), as first drafts to be
   read.** Three new drafts say what the points above describe:
   - **Payment Terms, draft of 6 December 2026:** a new section 4a (what such a call is,
     nothing held beforehand, which cards, what is paid, when the bank is asked, what happens
     when the bank says no, the stop on new calls until the amount is paid), and sections 1.4,
     2.2, 3.2, 3.4, 4.2, 5 and 8.2 where such a call differs. Section 4a.4 says in bold that
     the customer chooses no upper amount. Section 4a.3 names the card's mark (point 5).
   - **Host Agreement, draft of 10 December 2026:** the short version, section 4.12 (what such
     a call is), section 6.2 (each part is a card charge of its own, so the fixed part of the
     fee is taken for each) and section 8.7 (the host carries the risk; Connect does not pay in
     the customer's place and is not obliged to collect; "about an hour" is said to be a
     description, not a promise; she accepts it each time she switches "available now" on).
   - **Terms of Service, draft of 8 December 2026:** one sentence in the short version, which
     said of every call that the card is held before it.

   Questions on top of the ones above: Is "you accept it each time you switch 'available now'
   on" enough, or must a host who accepted an earlier Host Agreement agree to section 8.7 by a
   step of her own before her first such call? Does section 4a.7 (no new call until the amount
   is paid, decided by the Service, with a person to write to) meet what the law asks where a
   customer disputes the amount?
   - **Privacy Policy, draft of 8 December 2026** (it follows plan 86's draft of 7 December):
     section 2.3 says that for such a call Stripe tells us the kind of the card and a mark of
     the card, never the number; section 3 names the use (a prepaid card is refused, and a
     card that still owes for such a call on any account) with "our legitimate interest, and
     the hosts', in hosts being paid" as its ground, and lists it under "Steps taken without a
     person"; section 7 says the mark is kept with the record of that request. To be read
     with point 5 above: is that ground the right one, and may the mark stay for as long as
     the record of the request does, also after the account is deleted?

## 49. One ID, one account: a scrambled mark of the ID's number (new, plan 86, 5 December 2026; decided by the founder; part 1 built)

From `plans/86-one-id-one-account.md`. The founder decided that one ID may be linked to only
one Connect account. Today the app keeps from an ID check only "passed", "18 or older" and the
name, so it cannot tell that two accounts showed the same ID. After plan 86, at the moment a
check passes, the app reads from Stripe the ID's number, its kind (passport, driving licence,
ID card) and its issuing country (for a driving licence also the state or province on it), and
keeps only a mark made from these with a secret key
(a keyed hash). The number itself is never stored. A check whose mark another account already
has does not pass. The ID check is asked of the same people as today: every host before her
first call, and a customer only before a free call or for a host who takes only verified
customers.

**Built on 5 December 2026 (part 1). The words to read** are two new drafts: the Identity Check
Notice of 5 December 2026 (sections 2, 3, 5 and 7) and the Privacy Policy of 7 December 2026
(the short version, section 2.3, the table of legal grounds, "Steps taken without a person",
and the table of how long things are kept). The legal ground we name is our legitimate
interest in a safe service; the refusal is listed as a step taken without a person. A mark is
made only for a check started under the new notice.

1. **Is the mark personal data, and is it a "national identification number"?** It is made
   from a passport, licence or ID-card number and is used to recognise the person again. Under
   the GDPR and the UK GDPR it is most likely personal data (pseudonymised, not anonymous,
   since Connect holds the key). Some countries have rules of their own on processing national
   identification numbers (GDPR Article 87; for example the Netherlands' BSN, Portugal,
   Denmark). Some US states restrict collecting driver's licence or other ID numbers. Does
   reading the number once and keeping only the mark fall under any of these?

2. **The lawful reason.** The builder's reading: Connect's legitimate interest in one real
   person having one account (fraud and safety: a host put out for safety cannot come back; a
   customer who owes money cannot start again with a new email). Is that enough, or is consent
   needed? The check itself already rests on explicit consent for the selfie comparison.

3. **How long the mark is kept.**
   - An account deleted by its owner with nothing held against it: the mark is let go at the
     moment of the deletion, on the claim and on the account's own check lines. The person
     can come back with the same ID.
   - An account its owner deletes while something is held against it: the mark is kept alone
     (with the account's number; no name, no email). The founder chose (5 December 2026):
     5 years after the deletion for an account paused for safety; until the debt is paid or
     written off for one that owes money for a call now. The builder added: while a call
     now of theirs is not settled yet; and while a report by someone who had a paid call with
     them is still open, until staff close it (so that a person cannot shed the reports that
     count toward the automatic pause by deleting the account and starting again).
   - An account that still exists (open, paused, or closed by Connect) keeps its mark as long
     as the account exists.
   - A refused check keeps the mark of the ID it showed on its own line, on the refused
     person's account, so that it can pass later without a new photo if the ID becomes free,
     and so that staff can find the other account. It goes when that account's check lines go.
   Is that allowed, against the right to erasure (GDPR Article 17(3) and the
   legitimate-interest balance), and what should the limits be?

4. **Refusing an account because of a match.** A person whose ID is on another account cannot
   pass the check on a new one, and is told only that the ID is already linked to another
   account. The other account, if it is not deleted, is emailed that someone tried (the email
   does not name the new account). Is an automated refusal like this a decision "based
   solely on automated processing" with a significant effect (GDPR Article 22)? It leaves the
   person able to use the old account, and staff can look on request (a stolen ID). Is that
   enough? Staff can release an ID from an account when it was used by someone else or misread;
   the refused person's check then passes without a new photo.

5. **What the documents must say.** The Identity Check Notice and the Privacy Policy get new
   draft versions: Stripe now also tells Connect the ID's number; Connect keeps only a
   scrambled mark, to keep one person to one account; how long; and the right to ask for it to
   be removed. Are those words enough?

6. **Stripe's terms.** Stripe's Identity terms and its guidance on sensitive results: do they
   allow Connect to read the document number and keep a mark derived from it, for this
   purpose? Stripe's documentation asks businesses to "decide the minimum amount" of personal
   data they need and to say in the privacy policy how sensitive results are used.

7. **Two documents are not caught.** A person with a passport and a driving licence can open
   two accounts, and so can a person with a renewed passport (a new number). Catching it would mean keeping a mark of the name and birth date, which the
   builder recommended against (more data, wrong matches between different people), and the
   founder accepted the gap (5 December 2026). Is there a duty to do more, or is catching the
   same document enough?

## 50. The share menu names Instagram, TikTok, X, Facebook and Linktree (new, plan 87, 6 December 2026; built)

A host's "Share your link" button on the website now opens a small menu of Connect's own
(`plans/87-share-menu.md`). Five of its lines carry the names of other companies' services:
Instagram, TikTok, X (written "X (Twitter)"; added the same day at the founder's wish), Facebook
and Linktree. The names are written as plain words. No logo of any
of them is shown. (Since 22 December 2026 the menu names YouTube too, and since 29 December 2026 each line reads
"Share on Instagram", "Share on TikTok", "Share on X", "Share on Linktree", "Share on YouTube" and "Share on
Facebook": the founder's wording. Question 1 below is now also about the words "Share on" before each name.) The X line and the Facebook line each open that service's own page for writing
a post, with the
address of the host's Connect page handed to it in the link. The other three lines copy that
address and open the service's website in a new tab, with nothing handed over; the new tab is
opened so that the service is not told which page the host came from.

Connect collects and keeps nothing new: it does not record whether a host opened the menu or
which line she chose.

1. **The names.** Is it fine to name these five services in a menu like this, as plain words
   and without logos, or does any of them ask for more (a line that Connect is not connected
   to them, their written leave)?
2. **Sending hosts there.** A host who follows a line lands on that company's site under that
   company's terms. Does Connect's Privacy Policy need a sentence about links to other
   companies' sites, beyond what it says today?

## 51. A new Host Agreement is accepted with one button, the next time a host opens Connect (new, plan 91, 6 December 2026; decided by the founder; built)

Until now a new version of the Host Agreement was announced in a box on the host's Hosting page
before its day, and from its day a box with a tick on that page asked her to accept it. A host
who never opened that page was never asked, and went on hosting.

The founder asked for it to work as on Uber (`plans/91-accept-new-terms-when-opening-connect.md`):

- From the version's day, a host who accepted an earlier version sees one screen the next time
  she opens Connect, on the website or in the phone app, before anything else: "We have updated
  the Host Agreement", a sentence "By pressing "Accept the new version" you agree to the updated
  Host Agreement" with a link to the exact version, and the button. No tick. She cannot use
  Connect as a signed-in person until she presses it; she can still sign out, and delete her
  account. One line is kept as proof: who, which version, when.
- If several versions have started since she last accepted, she is asked once, for the one in
  effect.
- The boxes that announced a coming version are gone: from the Hosting page, from the Hosting
  screen of the app, and from the last step of signing up (where they also named a coming
  Privacy Policy or Copyright Policy). What is left as announcement (the email sent ahead of a
  new version, named here until 24 December 2026, is gone too: section 119): the document's own page, where the version in effect still says that a new one
  takes effect on its day, with a sentence about what changes and a link.
- The screen does not say what changed. The link leads to the new text, and the notice on the
  document's page says what changes (the email that said it is gone: section 119).

Questions:

1. **A button instead of a tick.** For a new version of the Host Agreement, is pressing a button
   that the sentence beside it names enough, as it is for the general terms (point 1 of the
   review of 3 December 2026)? Her first acceptance, when she applied to host, was a tick.
2. **Stopped until she accepts.** The Host Agreement (19.2) says a new version applies if she
   keeps hosting "having been asked to accept it". She is now stopped at the screen instead.
   What about a call she has already accepted that starts on that day: she must press the
   button before she can enter it. Is that fair to her and to the customer, or should a booked
   call be let through?
3. **Less announcement on the site.** The site now says that a new version is coming only on
   the document's own page, which a person has to open by herself. Is that, with the email,
   enough as notice, also for a person whose email address no longer works? (Point 17 asked
   whether "the notice on the site" is enough for that person.)
4. **Signing up a day before a new version.** The person accepts today's version, is sent the
   email about the coming one in the same step, and is asked to accept it on its day. They are
   no longer shown the coming version on the sign-up page itself. Is that all right?
5. **Not saying what changed on the screen.** Should the screen itself say in a sentence what
   is new, or is the link, with the email before it, enough?

## 52. The line over a host's calendar says "$10.00 scheduled" (new, plan 95, 7 December 2026; the word is the founder's; built)

Over the calendar on a host's home page, on the website and in the phone apps, a line now reads,
for example, "This week: 2 calls, $10.00 scheduled · All time: $1,240.00 earned"
(`plans/95-calendar-week-line.md`).

- **"Scheduled"** is the host's share, after Connect's fee, of the price of the calls in view
  that are booked or over and not charged yet. It is the most those calls can bring her. Less
  arrives, or nothing, when the customer does not come, when a call is cut short, when the card
  is never confirmed, or when the founder decides a review against her.
- **"Earned"** is her share of what was really charged. For the week it is from calls; "All
  time" counts everything (calls, members' months, tips, contributions to her projects; the
  founder's decision of 7 December 2026). A refund that has gone through is taken off. Money
  taken back after a lost bank dispute is not.
- Nothing beside the line explains either word. The Earnings page shows what she can collect.

Questions:

1. **Is "scheduled" a promise?** Could a host say Connect told her this money was coming? Is the
   word safe as it stands, or should the line (or the Host Agreement) say that it is an estimate
   that depends on the call taking place?
2. **"All time earned" and a lost dispute.** The figure does not go down when money is taken
   back after a lost bank dispute. Is a figure that can be higher than what she was finally
   paid a problem, for her tax records for instance, given that the Earnings page is the place
   named for those?

## 53. A host sees who follows her (new, plan 98, 7 December 2026; decided by the founder; the website is built)

Until now a host was told nothing about her followers, not even how many, and the Privacy
Policy and the Host Agreement both said so. The founder decided on 7 December 2026 that a host
sees the number and "each follower's profile", and that nobody sees whom a follower follows.

What is built:

- **The host sees:** how many people follow her, and for each follower the name of their
  account (not a name that holds an email address), their photo if they have one, and the day
  the follow began. If the follower has also asked her for a call, she sees beside it what she
  already saw about that person as her customer (calls, "ID confirmed", "Your member", the
  average rating, her own note).
- **A customer's photo** was shown only to hosts they had asked for a call. It is now also
  shown to hosts they follow.
- **How a person comes to follow a host:** by pressing "Follow" on her page, or by itself after
  a call with her that took place (they can say "Don't follow" on the page after the call, and
  unfollow at any time).
- **A follower who is a host herself, with a page that is open to everyone** (added the same
  day, the founder's decision: "if the follower's schedule is public, not unlisted, then the
  host or anyone should be able to see this person's booking schedule"). The host she follows
  reads on her card "Also a host: Ben Talks", with a link to that page. So the host learns
  that the account "Ben Miller" and the public host page "Ben Talks" are one person. A host
  page that is hidden, waiting for approval, declined or suspended is not shown, and nothing
  says that such a follower is a host.
- **Where the person is told:** the box
  about the follow on the page after a call, the Account page's words about the photo, and the
  Privacy Policy (the short version, sections 2.2, 3 and 4.1). Nothing is said beside the
  "Follow" button itself. **Changed on 20 December 2026:** until then the page "Hosts you
  follow" said it too ("A host you follow can see your name, your photo and your connected
  accounts, that you follow them, and your host page if you have one that is open to everyone.
  Nobody sees whom else you follow."). The founder took that paragraph off the page, on the
  website and in the phone apps (no explaining text on screens). The same day "Unfollow" left
  the rows of that page: a person stops following on the host's own page (the list keeps the
  button only for a host whose page cannot be opened).
- **It ends** when the person unfollows. A follower is also left off the host's list, without
  the follow itself ending, while there is a block between the two and while the follower's
  account is paused or closed. Example: Anna blocks her follower Cara. Cara is off Anna's list
  at once, but Cara's follow is not ended (a block ends only the blocker's own follow). If Anna
  later lifts the block, Cara is on the list again without following anew.
- **The documents:** a new draft of the Privacy Policy (9 December) and of the Host Agreement
  (11 December; sections 12.5, 15.1 and 15.2). For the follower's own host page, one more draft
  of each: the Privacy Policy of 10 December (the short version, sections 3 and 4.1) and the
  Host Agreement of 13 December (section 12.5).

Questions:

1. **Is the notice enough,** given that a call makes a customer follow the host by itself? Or
   must the page after a call, or the "Follow" button, say more plainly that the host will see
   the person among her followers before the follow begins?
2. **The legal ground for people in the UK and Europe.** The Privacy Policy names "legitimate
   interest" for showing a follower to the host. Is that right, or is consent needed, at least
   for the follow that comes by itself after a call?
3. **A follower who is a host herself.** If her host page is open to everyone, the host she
   follows is shown that page beside her account's name, so the two names are tied together
   for that host. She is told so in the Privacy Policy (and was told on "Hosts you follow"
   until 20 December 2026, see above), but she is not asked. Is the notice enough, or must she be able to follow without her host page being
   shown? (If her page is not open to everyone, her card says nothing about it; but she has one
   photo for her account, so a host who knows her page can still recognise her.)
4. **The Host Agreement, 15.2,** now forbids a host to share or publish anything about a
   follower or to use it to contact them outside Connect, "unless that person has clearly asked
   you to". Is that enough, is the exception too wide, or should a host be told more about
   what she may do with her list of followers?

## 54. A host who misses two booked calls in a row is paused as a host (new, plan 99, 7 December 2026; decided by the founder; the website is built)

The founder decided on 7 December 2026: a host who is not there for two booked calls in a row
stops taking calls, by the Service itself, with no person deciding. Example: Hana has a call
with Dan on Friday and a call with her member Cory on Monday. Both wait in the room, and Hana
is there for zero seconds both times.

What is built:

- **What counts as missed.** The other person was in the room and the host was there for zero
  seconds, by the same record the charge uses. A call she joined, however late, is not missed
  and puts the count back to zero. A cancelled call, a call nobody came to and a call from
  "Available now" count neither way.
- **What the pause does.** Only her hosting of calls: nobody can book her or ask her for a
  call, requests waiting for her answer end, and calls that have not started are cancelled at
  no charge. Her account, her earnings, her own bookings with other hosts and the monthly
  contributions to her project stay as they are.
- **Her members.** A member's month that is running goes on to its end; all the money in it
  that was not used then goes back to the member's card, and none of it goes to the host, also
  if she has started again in the meantime. A month whose money was only held is not charged.
  No new month begins while she is paused: the membership is paused, not ended, and the member
  can resume once she takes calls again, with the time they had, at the price they had or at
  her member price of that day if that is lower.
- **The way back.** She gets an email and a box on her home page that name the two calls. She
  starts again herself with one button. If she is then not there for her next booked call, she
  is paused again and only an admin can start her again; she is told where to write.
- **What others are told.** "Hana is not taking calls at the moment." Never that she missed
  calls.
- **The documents.** A new draft of the Host Agreement (12 December): the short version,
  section 4.3, and the new sections 10.7a and 17.2a. The Payment Terms are not changed yet.

Questions:

1. **May the Service stop a host's bookings by itself** after two missed calls, and is the new
   section 17.2a enough notice? For hosts in the UK and Europe: is the email with the two
   calls, sent at the moment of the pause, the statement of reasons the platform rules ask for?
2. **A host whose own connection failed** is counted as "not there". Is the way back (her own
   button the first time, a person the second time) enough, or must there be a way to contest
   the first pause too?
3. **The member's unused money goes back to the member, not to the host,** for a month in which
   the host was paused, even if she started again within the month. Elsewhere unused time runs
   out to the host. Does section 10.7a say this clearly enough for the host to be bound by it?
4. **The Payment Terms (10.6 and 10.11) and the words a member agrees to when joining** do not
   say this rule yet: they say unused time is gone, with one exception. The member now gets
   more than they were told. Is that acceptable until the next version of the Payment Terms,
   or must it be said before the rule runs?
5. **Monthly contributions to her project keep running** while she is paused as a host of
   calls. Is that right, given that a contribution buys no call time?


## 55. A call can be booked on short notice (new, plan 101, 8 December 2026; decided by the founder; a plan only, nothing is built)

The founder decided on 8 December 2026 that a customer can ask a host for a time until 10
minutes before it starts, and that the host can answer until shortly before it (planned: until
5 minutes before the start). Until now a paid call had to be asked for 32 hours ahead. Example:
at 2:15 PM Sam asks Hana for a call at 3:00 PM; she accepts at 2:30 PM; the price is held on
his card at once.

What is planned:

- **Cancelling.** The host's own rule is unchanged (free until the start, or until 1, 12 or 24
  hours before it). A customer who asks after that time has passed reads, before he asks: "This
  call starts sooner than Hana's time for free cancelling. So cancelling is free only until
  the price is held on your card, which happens right after she accepts. After that it costs
  the full booked price."
- **A card that fails.** The customer is told at once and has 24 hours to confirm his card,
  but no later than 1 hour before the call (for a call that is very close: 15 minutes, never
  past the start). For a call accepted 2 days or more ahead that is 24 hours before the call,
  as before. After that the call is cancelled at no cost.
- **Hosts of today.** Every calendar started with a shortest notice of 1 day. Those hosts are
  moved to 10 minutes by Connect; a host who chose 2 or 3 days keeps it. Any host can change it.

Questions:

1. **A customer who asks inside the host's no-free-cancelling time** owes the full booked price
   from the moment the host has accepted and the price is held, with no time after that in which
   he could cancel for free. Is
   the sentence on the asking page enough, in the United States and for customers in the United
   Kingdom and Europe (section 12 of the Payment Terms, the 14-day right)? Must the Payment
   Terms say it too?
2. **Connect changes a setting of existing hosts by itself** (their shortest notice, from 1 day
   to 10 minutes). Does the Host Agreement allow that as it stands, and must hosts be told
   beforehand? (No email is planned while Connect has no hosts with real customers.)

## 56. A host's new videos from YouTube, Instagram and TikTok show on Connect by themselves (new, plan 103, 8 December 2026; decided by the founder; a plan only, nothing is built)

**What is planned.** A host has confirmed her YouTube channel, her Instagram or her TikTok on
Connect, as today. When she publishes a new video there (on Instagram also a photo, or a set of photos to swipe
through), Connect finds it by itself and shows it as a post: on her page, for everyone who can see her page, and on the home page of the people
who follow her. The video stays with the network. It plays in that network's own player, inside
Connect, and only after the person pressed play. Connect keeps the video's number, its web
address, its title or the first 200 letters of its caption, and the day it was published. It
keeps no picture: the picture the network has for the video is fetched by Connect's server and
handed on. Beside each confirmed account the host has a slide "Show my new videos on
Connect", and she can hide any single post. Nothing is sold: the posts are free and public, and
there are no posts for members only. All switches were off until the questions below are
answered.

**Changed on 18 December 2026 (the founder): only people who are signed in see a host's
posts.** Someone who opens her page without signing in sees her name, her accounts, her intro
video and her calendar, and none of her posts (videos or text). Anyone can make a free
account and then sees them, so a post is still not private; but it is no longer on a page the
whole internet and search engines can read. The same holds for the text posts of section 90.

**Changed on 9 December 2026: the founder switched YouTube posts on** ("switch on the Youtube
part"), before these questions were answered. From database change 0118 the founder's switch
"Hosts' videos as posts" is born with YouTube ticked; the founder can untick it on the admin
page "Settings" (it stood on "Reports and safety" until plan 178, part 2). Instagram and TikTok are not built. A host's videos still show
only once her channel is proven, and "Connect your YouTube" (point 57) is still switched off
until the founder's steps at Google are done, so in practice no post shows yet. The questions
below stay open and now concern something that is on.

**The questions.**

1. **YouTube's terms for apps.** They ask that the privacy policy says Connect uses YouTube's
   service and links Google's privacy policy, and that users are held to YouTube's terms. Which
   words are needed, and in which of the documents?
2. **The video's picture, handed on by Connect.** May Connect fetch the picture a network has
   for a host's video (its thumbnail) and hand it on through its own server, without keeping
   it, to show the post before a player is loaded? Meta's own pages say that pictures of other accounts' posts are "subject to download
   and copyright protections". If the answer is no for a network, the post of that network is
   shown without a picture.
3. **Cookies of the networks' players.** A player is loaded only when the person presses play,
   and a line under the post says "Playing loads YouTube's player. YouTube sets its own
   cookies." Is that press enough in the United Kingdom and the European Union, or is more
   needed (a banner, a setting)?
4. **The host's yes.** Planned: the slide is on from the moment a YouTube or Instagram account
   is confirmed, and the screen tells her so; she can switch it off at any time. Is being told
   enough, or must she switch it on herself? Which sentence does the Host Agreement need?
5. **Reading Instagram with Connect's own key.** Connect would read the public posts of a
   host's confirmed Creator or Business account with its own key at Meta, without a sign-in by
   her (the way it reads her bio today). Do Meta's terms allow that for this use?
6. **A TikTok key kept while her slide is on.** TikTok shows a person's videos only to an app
   she allowed. Connect would keep her key, encrypted, for as long as the slide is on (TikTok
   replaces it at every use; one key lasts 180 days). What must the privacy policy say,
   and when must the key be deleted?
7. **Suggested posts, and a paid call counts double.** Posts of suggested hosts would stand in
   the feed, marked "Suggested", and in the rule that orders suggestions a call that was held
   and paid would count for more than a follow. Section 7 of this file asks how the order must
   be explained to users: the explanation must then name both.
8. **Music, pictures and other people in her videos.** A host's video may hold music or
   pictures she does not own, and other people. May it be shown, in the network's player, beside
   a button that sells a call with her? What must Connect do when a rights holder complains
   (section 13, "Things other people own")?
9. **The networks' terms for a commercial page.** Do YouTube's, Meta's and TikTok's terms allow
   their players on a page that sells calls, beside a "Book a call" button?
10. **The videos inside the phone apps (added with part 3, 8 December 2026).** The phone apps
    show the same videos, each in the network's own player inside the app, after a press on
    play. The app tells YouTube its name, as YouTube asks of an app (a stand-in name for now:
    the apps are in no store yet). Under each video anyone signed in has "Report", except the
    host herself, who has "Hide" and "Show again" under her own videos instead. Connect's staff
    can take a video down. Is that enough for the
    rules Apple and Google have for apps that show things their users published (a way to
    report, and acting on reports), or do the apps need more, for example a sentence in the
    terms a person accepts?
11. **Google is told which channels Connect follows (added with part 4, 8 December 2026).** So
    that YouTube tells Connect about a new video by itself, Connect signs up at a service Google
    runs, once for each host whose slide is on, naming her YouTube channel and Connect's own
    address. Google thereby learns that this channel is followed by Connect. The channel and
    its videos are public. Does the privacy policy or the Host Agreement need a sentence for
    this?
12. **Suggestions now use the fact of a paid call (added with part 7, 8 December 2026).** Until
    now a host was suggested to Sam only from who follows whom. Now a person who has paid for a
    call counts double in that sum: if Carla follows the same host as Sam and has paid for a
    call with David, David is a little more likely to be suggested to Sam. Only the fact that a
    paid call took place is used, never the amount or the number of calls, and Sam is never
    told who is behind a suggestion or that anyone paid. The explanation under "Why these
    hosts?" now says "a person counts double when a paid call is part of that link". Does the
    privacy policy have to name payment history as something used for recommendations, and
    does the European rule on recommender systems (the Digital Services Act, article 27) need
    more than that sentence?
13. **Videos of hosts a person does not follow (added with part 7, 8 December 2026).** The feed
    on the home page can hold the newest video of a host from the person's "Suggested hosts",
    marked "Suggested", at most 1 card in 5. It is still played by the network's own player.
    Is the one word "Suggested" enough, or does such a card need a line saying why it is
    there?

## 57. A host proves her YouTube channel by signing in at Google (new, plan 104, 8 December 2026; decided by the founder; built, switched off)

**What is built.** On the Hosting page a host can press "Connect your YouTube". Google's own
screen opens. She picks her Google account and, if she has several channels, the channel, and
allows Connect to "view your YouTube account". Google then tells Connect which channel she
signed in as, and that channel is confirmed on her page. This takes the place of the code in the
channel's description. It is switched off until the founder sets it on, which is planned for
after Google has verified the app for this permission.

**What Connect reads and keeps.** One answer from Google: the channel she signed in as. Connect
keeps the channel's lasting number and its @name, both of which anyone can see on YouTube. The
key Google gives Connect works for less than an hour, is used for that one question and is kept
nowhere. Connect asks for no lasting key.

The questions:

1. **The permission is wider than what Connect uses.** Google has no narrower permission for
   "which channel is mine". The one Connect asks for (`youtube.readonly`) would let an app read
   her whole YouTube account, including things that are not public, such as her private
   playlists. Connect reads the one answer described above. The page says so beside the button:
   "we read which channel is yours, its number and its @name, and nothing else." Is that
   sentence enough, and does the privacy page have to say the same?

2. **Google's rules for apps that use this permission.** Google's "API Services User Data
   Policy", with its "Limited Use" part, applies. As far as Fable knows it asks that the privacy
   page says which Google data is read, what it is used for, that it is not passed on or used
   for advertising, and how long it is kept. Google checks this when it verifies the app. Please
   check the privacy page against it before the founder asks Google for the verification.

3. **YouTube's rules for apps that use its service.** As far as Fable knows, YouTube's "API
   Services Terms of Service" and "Developer Policies" ask an app to say in its own terms that
   its users agree to YouTube's Terms of Service, to say in its privacy page that it uses
   YouTube's service and to link Google's privacy policy there, and to tell users that they can
   take the access back on Google's security settings page. Connect already uses YouTube's
   service with its own key (point 56). Please say which of these sentences the terms and the
   privacy page need, and whether they are needed already for point 56.

4. **The access stays listed at Google.** Connect does not hand the key back to Google to be
   cancelled, because at Google that would take back everything she has allowed Connect, "Sign
   in with Google" included. So "Connect" stays in her Google account's list of apps with access
   until she removes it there, although Connect holds no key and can read nothing without her
   signing in again. Should the page tell her this, and where she can remove it?

5. **It proves control, not ownership.** A person who can sign in to the channel passes, also a
   manager who runs a creator's channel. This is the same as with the code, and as with TikTok
   and Instagram (points on stand-in hosts, plan 62). No new question, noted for completeness.

6. **Her videos start to show at the same moment** when the founder has switched posts on (point
   56): the message that confirms her channel tells her, and the slide to stop it is under the
   account. This is the founder's decision of 8 December 2026 for a channel proven with a code,
   applied to a channel proven by signing in. Is one sentence at that moment enough, given that
   she pressed a button about proving her channel, not about videos?

## 58. A host's YouTube videos are shown with no check of the video itself (new, plan 105, 8 December 2026; decided by the founder; built)

Point 56 said that Connect asks YouTube about each video and holds back one that is made for
children, for adults only, or not allowed to play on other sites, and asks again once a day. The
founder decided on 8 December 2026 to drop these checks ("we don't need these 2", then "Drop
them"), after Fable had named what would then be shown. Connect now reads only a channel's
public list of newest videos, which needs no key, and shows what is in it. The only thing still
held back is a video whose title holds a word the message filter refuses.

1. **A video made for children can now stand on a host's Connect page and in followers' feeds,
   beside "Book a call" and "Call now".** Connect is for adults only (terms, 2.1) and everyone
   on a call confirms being 18. The video plays in YouTube's own player. Does showing a video
   that its owner marked as "made for kids" on a site for paid calls between adults raise a
   point under the children's privacy rules (COPPA in the United States, the UK's Children's
   Code) or under YouTube's own rules for such videos? Should the terms forbid a host to switch
   the slide on for a channel made for children?

2. **A video YouTube marks as for adults only.** YouTube's player does not play it on other
   sites, but its picture and its title are shown on Connect, fetched by Connect's server as for
   every post (point 56). Connect's own picture check is not applied to these pictures (the
   founder's decision F9, point 56). Is that acceptable, given that a person can press "Report"
   on every post and the founder can hide any post?

3. **Reading YouTube's public list without its API.** The list is a public address of
   YouTube's for each channel ("feeds/videos.xml"). Connect reads it with no key, so YouTube's
   "API Services Terms" do not come into it through a key. YouTube's general Terms of Service
   still apply to how its site may be used. Please check that reading this list every 15 to 60
   minutes for each host, and showing the title, the picture and YouTube's own player, is within
   them. (Connect uses YouTube's API for one thing only: reading which channel a host signed in
   as at Google, point 57. Since plan 106, point 59, it reads no channel's description and has
   no key of its own.)

4. **What a host is told.** The slide says "Your new YouTube videos appear on your Connect page
   by themselves". It does not say that every public video shows, with no check. Should the Host
   Agreement say that she is responsible for what her channel publishes, since it shows on
   Connect unseen?

## 59. A host's account is proven by signing in at the network, and in no other way (new, plan 106, 9 December 2026; decided by the founder; built)

Until now a host could prove an Instagram, TikTok, YouTube or X account in two ways: by signing
in at the network, or by pasting a code from Connect into the account's bio, which Connect or a
person on staff then read. The founder decided on 9 December 2026 that the code is "not
user-friendly - therefore not acceptable", for every network, and that X is left out because it
has no free sign-in. A host now connects an account only with a button: "Connect your
Instagram" (she signs in at Meta), "Connect your TikTok" or "Connect your YouTube" (she signs
in at Google). Nothing is typed and nothing is pasted. A page still needs one such account
before it goes live.

1. **The legal texts still name X and the code.** The Host Agreement says a host needs an
   account "of a kind the Service accepts (today Instagram, TikTok, YouTube or X)". The Terms of
   Service (4.5) speak of an "Instagram, TikTok, YouTube or X account" shown as confirmed, and
   of placing a code. The Privacy Policy names X and says Connect reads an account's public
   profile text to find a code. No new versions were published for this change: the texts now
   say more than Connect does, not less. Is it right to wait and correct these passages with the
   next version of each text, or must they be corrected at once?

2. **Connect no longer reads anyone's public profile text.** The reading of an Instagram bio and
   of a YouTube channel's description for a code is removed. Connect still fetches a host's
   Instagram profile picture when she presses "Use my Instagram photo" (point 31 and after).
   Please check that the Privacy Policy's next version describes only that.

3. **A personal Instagram account cannot be connected.** Meta lets only Creator and Business
   accounts sign in to other services. Under the button Connect says so and says how to switch
   for free. A host who will not switch can still connect a TikTok account or a YouTube channel.
   Is there anything to add for a host who has only a personal Instagram account?

4. **Connect now depends on three sign-ins with no other way.** If Meta, TikTok or Google
   withdraws or limits the access (their developer terms allow it), hosts of that network cannot
   connect an account until it is restored; accounts already connected stay. Should the Host
   Agreement say that connecting an account depends on these services?

5. **Accounts proven earlier with a code stay confirmed.** A host who proved an account with a
   code before this change keeps it, and it still counts for her page, with no new proof. An
   account that a person on staff confirmed by reading a code stays shown on her page and, as
   before, does not count. (Fable's choice, not asked of the founder.)

6. **What was deleted.** With this change every X account on a host's profile, and every
   account that was typed in and never confirmed, is deleted from the database. A host is not
   told. On a host's page an X account that was shown is no longer shown. (Fable's choice, not asked
   of the founder.) Is a notice to those hosts needed?

## 60. A person signs up and signs in with Facebook (new, plan 107, 9 December 2026; decided by the founder; built, switched off)

**What it is.** On the sign-in page and the sign-up page there is a button "Continue with
Facebook" beside "Continue with Google". A person presses it, says yes on Facebook's screen and
has a Connect account, or is signed in to the one they have. It is switched off until Connect's
second app at Meta has its keys, and Meta lets only the app's own testers use it until Meta has
verified the business and reviewed the app.

**What Connect gets and keeps.** From Meta: the person's name, email address and the Facebook
account's number. Connect does not keep the Facebook picture and keeps no key to the Facebook
account. The new draft of the Privacy Policy (11 December 2026) says this in section 2.1 and in
the list of companies.

**Points to check.**

1. **No confirmation email.** A person who joins with Facebook is not sent a link to confirm
   the email address: the founder's decision. Facebook hands over an address only once the
   person has confirmed it at Facebook, but its answer does not say so, and Meta makes no
   promise. Connect's emails (receipts, reminders, notices under the agreements) then go to an
   address that Connect itself never confirmed. Is a notice sent to such an address good
   notice under the Terms of Service?

2. **What guards against a wrong address.** The Facebook button never opens an account that
   already exists under the same address; only the person signed in to that account can switch
   Facebook on for it. A password set by "Forgot password?" switches Facebook off for the
   account, and while Facebook is an account's only way in, Google is not joined to it by
   its address. So a person who gave Facebook someone else's address can at most hold a new, empty
   account under it until the address's owner uses "Forgot password?". Is that enough, or
   should the owner of the address be told by email that an account was made with it?

3. **Age.** Facebook lets people of 13 and over have an account. Connect asks every new
   person, also one who came with Facebook, to confirm that they are 18 or older and to accept
   the terms before anything else. Nothing about age is read from Facebook.

4. **Meta's rules for apps that use Facebook Login.** Meta's Platform Terms ask for a privacy
   policy at a public address, a way for a person to ask for their data to be deleted, and
   that the data is used only for what the person was told. Connect's own account deletion
   exists (plan 39). Meta also asks for an address it can call, or instructions, for "data
   deletion requests". Not built: please say which of the two is wanted. (Fable's finding, not
   asked of the founder.)

5. **Switching Facebook off does not remove Connect at Facebook.** "Stop signing in with
   Facebook" on the Account page, and a password reset, remove the connection on Connect's
   side. Connect stays in the person's list of apps at Facebook until they remove it there,
   because Connect keeps no key with which it could do so. The Privacy Policy does not say
   this yet.

6. **The Privacy Policy still names X and reading a YouTube channel's description** (section
   2.3 and the list of companies), which plan 106 ended. Left as it was in this change; it
   needs the same tidy-up in its next draft.


## 61. A public page invites creators to become hosts (new, plan 108, 9 December 2026; decided by the founder; built on 9 December 2026)

**What it is.** One public page, at /creators (until 28 December 2026 at /become-a-host,
which now leads on to the new address; since the same day the example request shows the made-up
follower "Sam" with the best rating there is, "5.0 from 8 ratings", where it said "Rating: New"),
for a creator who has never heard of
Connect. It says what hosting is, shows example screens with made-up people (a host "Maya"
and a follower "Sam"), gives a money example, answers a few questions, lists who can be a
host, and has a button that leads to "Create your account" and then to the Hosting page.
Nothing new is collected and no rule about money changes. The page's words are in
`plans/108-become-a-host-page.md`.

**Points to check.**

1. **The money example.** The page says: "A follower books a one-hour call with you and pays
   $100.00. You get $94.80. Connect's fee for hosting is 2%: $2.00. Stripe, the card payment
   company, has a payment processing fee of 2.9% plus 30 cents: $3.20. (A host in the United States, a follower paying with a card from
   the United States. Before your own taxes. Collecting the money to your bank costs 25
   cents.) This is an example, not a promise. What you earn depends on your price and on how
   many followers book." Are these words enough for an earnings example, and may the heading
   say "Get paid to talk with your followers"?

2. **Memberships.** The page says a member "pays you every month for talk time". It shows
   the offer a host can make, not members who have paid. Is it clear enough that this is not
   income she can count on?

3. **What is said before the Host Agreement.** The page says, in short sentences: joining is
   free and there is no monthly fee; Connect takes 2% and Stripe its own fee (4.9% plus 30
   cents in all for a host in the United States, with a card from the United States); collecting costs 25 cents; the money for a
   call is ready 24 hours after it ends at the earliest, and in some countries Stripe itself
   makes new money available only after some days; for a host in the United States a
   first payout typically takes 7 to 14 days; anyone of 18 or older with a Connect account can ask, unless she has blocked them; she decides on every request; she confirms her ID before she accepts her first call; she can
   end a call, block and report. Do these match the Host Agreement and the Payment Terms,
   for both ways Stripe pays hosts?

4. **"Do followers get my phone number? No."** Calls happen inside Connect and Connect
   keeps no phone number. In the six countries where the customer's card is charged in the
   host's own name, the host's name stands on the customer's card statement, and section
   44 (point 16) still asks whether a real bank shows more than the name there. Should the page say
   this to a creator before she applies?

5. **Example screens.** Five pictures are real screens of Connect with made-up people, each
   marked "Example screen". One more is a drawn call, marked "Drawing of a call". The real
   screens show the days around the day they were taken. Are these marks enough?

**Made shorter by the founder (9 December 2026, plans/108, "The founder makes the page
shorter").** The page no longer shows the money example of point 1, no longer speaks of
members (point 2), and shows three real pictures and the drawn call (point 5). Points 1 and 2
no longer apply to this page as it stands; they are kept here in case the parts come back.
Points 3 and 4 stand: the sentences about cost, about when the money comes and about the
phone number are still on the page, now under "Common questions", each closed until it is
pressed. New question: an answer that is closed until pressed is still "said" to her before
she applies, is it?


**The founder's new words for the four steps (13 December 2026).** The step "Get paid." now
reads: "You can collect the money for the call 24 hours after the call ends." Before, it
said "at the earliest". The answer under "When do I get the money?", further down the same
page, still says "at the earliest" and names when it is later (the follower has not paid
yet, a refund, a bank dispute, Stripe's own waiting days in some countries). New question:
is the short sentence in the step acceptable beside that longer answer, or must the step
itself say "at the earliest"? The step about requests now says "You can choose to accept it
or decline it." and the step about the call says "A private video call with your computer's
browser or your phone."

**The marks are gone (25 December 2026, asked for by the founder).** "Example screen" and
"Example picture" no longer stand under the pictures. For point 5: may the pictures of made-up
people, with an earnings amount ($94.80 from one call) in one of them, stand with no mark?

**Shorter words, and each fee with its own rate (26 December 2026, asked for by the founder).**
No amount, no rate and no rule changed. Only the page's words and one picture did.

- **The button** reads "Start" where it read "Become a host" (the founder: "No one knows what
  a host is"). It leads where it led: a visitor to the page "Create my account" and then to
  the Hosting page, a person who is signed in straight to the Hosting page. Under the last
  button a sentence says what happens next ("You create a Connect account and fill in your
  host profile. …"), as before: only for someone with no host profile yet, and only while a
  network can be connected. Is "Start" clear enough about what she begins?
- **The answer under "What does it cost?"** now reads: "Joining is free and there is no
  monthly fee. Connect's fee for hosting is 2% of each payment. Stripe, the card payment
  company, has a payment processing fee of 2.9% plus 30 cents for a host and a card in the
  United States, and a 25-cent fee each time you collect your money. Other countries have
  other rates; you see yours on the sign-up form, before you apply." For point 3: the total
  ("4.9% plus 30 cents in all") is no longer said, only its two parts. And the 25 cents for
  collecting is now called Stripe's fee here, as under "Getting paid" since 7 December
  (section 44, the question about "Stripe's charge"), while the Host Agreement (6.4) calls
  it Connect's collection charge. The same question holds for this page.
  **Changed since (28 December 2026, the founder's wish):** the middle of the answer now ends
  "... for a host and a card in the United States. In addition, a 25¢ payout fee is taken each
  time you collect to cover Stripe's charges to send money to your bank." It is the sentence of
  her fee list, word for word (section 136, question 0), and no longer says Stripe "has" a
  fee each time she collects.
  **Shortened on 1 January 2027 (the founder's wording),** with her fee list: "... In addition, a
  25¢ payout fee is taken each time you collect, to cover Stripe's transfer to your bank."
  (section 136, question 3).
  The same day "Stripe, the card payment company" became "Stripe, the payment company" here
  and in her fee list (the founder's wish); the Host Agreement still says "the card payment
  company" in section 6. Is the shorter name on screens fine beside the agreement's?
- **The page now follows the reader's country (plan 187, 28 December 2026, the founder's
  wish).** Before she signs up, a reader in Germany reads "a payment processing fee of 4.4%
  plus 30 cents for a host and a card in Germany" (2.9% and the 1.5% every card from outside
  the United States costs), a reader in Australia "3.65% plus 20 cents for a host and a card
  in Australia", and each reads how her country is paid ("for a host in Germany it first
  turns your earnings from US dollars into your own money"; "For a host in Australia, Stripe
  itself makes new money available only after some days"). Her country is guessed from the
  time zone of her device; where that names no country of the list, from the time zone she
  saved when she signed up, then from the network's country where the hosting service names
  it. A host's is the country of her profile, also while new hosts cannot apply from there.
  When none of these names a country we have sentences for, she reads the United States'
  text. Questions: (a) the country
  is a guess, so someone travelling reads another country's rates; the answer still ends
  "Other countries have other rates; you see yours on the sign-up form, before you apply."
  Is that enough? (b) The answer names the rate for a card from her own country only; a
  card from elsewhere can cost more or less, which the sign-up form and her fee list say.
  Must this page say so too? (c) What the exchange into her own money costs is not said on
  this page, as before.
- **Point 4 no longer applies:** the question "Do followers get my phone number?" and its
  answer are off the page.
- **The steps.** The first sentence reads "You choose the hours you want to take a call and
  how much you charge." The second reads only "You can choose to accept it or decline it."
  The third reads "A private one-on-one call between you two." and no longer
  says "video", a browser or a phone; the sentence under the heading still says "a private
  video call". The fourth reads "You can collect the money for the call 24 hours after the
  call." (it ended "after the call ends"); the question above about "at the earliest" holds
  for it unchanged.
- **The picture of her earnings** ends under the button "Collect earnings". The paragraph
  under it ("After we send it, Stripe pays your bank on its own schedule. Your first payout
  from Stripe typically takes 7 to 14 days; Stripe shows you its own estimate.") was cut out
  of the saved picture. The answer under "When do I get the money?" still says the 7 to 14
  days. For point 5: may a picture of a real screen be shown with a part of it cut out?

**Three large steps after "Start" (26 December 2026; plan 180; decided by the founder).** A
creator who presses "Start" on this page now sees three steps with the sign-up form (at its
left on a computer; on a phone, or any screen under 1024 pixels wide, as a row above it), and
again in "Getting started" on her Hosting page: "Create my account", "Set up my profile",
"Verify who I am and set up payouts". So the ID check and the payout set-up are named to
her before she makes an account. The steps are names only: no sentence says that her page
goes live after the second step, or that the third may wait until her first request (the
founder was shown a picture that marked step 3 "Later" and took that out as confusing).
Nothing about when anything is allowed changed. One question: is it enough that the three
steps are named, or should the form say in words that an ID check by Stripe comes later?


## 62. The Host Agreement says "self-employed", and the lowest price against minimum wages (new, 9 December 2026; decided by the founder; a draft of the Host Agreement, 14 December 2026)

**What it is.** The founder asked whether the lowest price a host may set, $5.00 for 15
minutes (`src/lib/payments/pricing.ts`), is below the minimum wage of some countries, and
then said about the Host Agreement: "make it explicit". The draft of 14 December 2026 now
uses the word "self-employed" in its short version and in section 3.1, names "a minimum
wage" and "overtime pay" among the things the agreement gives a host no right to from
Connect, and has two new sections: 3.8 (her price is what her customer pays, not a wage from
Connect and not a promise of earnings) and 3.9 (her own duties as a self-employed person, and
that she has every permission she needs where she does the work). Nothing in the app changed. This adds to the question "Are hosts really self-employed?" in
the wider questions above.

**Points to check.**

1. **Words do not decide it.** Courts and labour offices look at how the work is really
   done, not at what the agreement calls it. Do the facts in sections 3.2 to 3.8 hold in
   each host country, and is there a country where the word "self-employed" (or "worker",
   which the United Kingdom uses for a middle group) should be said differently?

2. **The lowest price as a wage.** $5.00 for 15 minutes is $20 for an hour of calls. A host
   is paid only for the time of a call, not for the time she is open for requests, and
   Connect's and Stripe's fee comes off it. If a host were ever found to be an employee or a
   worker, would the hours she was open count as working time, and in which host countries
   would what she earned then fall below the minimum wage? Places with a minimum wage above
   $20 an hour (the canton of Geneva, some cities in the United States) are the first to
   look at.

3. **Does a lowest price itself count against independence?** Connect sets a lowest and a
   highest price (section 6.1) and calls them "limits of the Service" in section 3.8. The
   lowest one is there because every paid call has costs of its own (the card payment and
   the video); the agreement does not say so. Should it, or would having no lowest price be
   safer, at the cost of calls that lose Connect money?

4. **Section 3.9, "You confirm that you have every permission you need to offer paid calls
   as a self-employed person in the place where you do the work".** Is this a fair thing to
   ask (a person on a visa that forbids self-employment, say), and does Connect have to check
   anything itself?

5. **Status said as a fact.** The short version and section 3.1 say "You are self-employed"
   and "You are not our employee and not our worker" as facts, and add that both sides intend
   this. The second reviewer (Astra) would say only what both sides intend, and add "Your
   legal status depends on how hosting works in practice and on the law that applies". The
   founder asked for the plain statement, so it was kept. Which is safer for Connect?

6. **Rights that cannot be signed away.** In many countries a person cannot give up a
   minimum wage, paid holidays or sick pay by agreement if she is in fact an employee (in
   the United Kingdom, section 49 of the National Minimum Wage Act 1998 makes such a term
   void). Section 3.1 therefore says "This agreement gives you no right to ...", not "You
   have no right to ...". Is that enough, or does it need a sentence that it leaves such
   rights alone, as the second reviewer proposed ("You keep every right the law gives you")?

7. **The European Union's platform work law** (Directive 2024/2831) presumes employment when
   a platform directs and controls the work. Which of its duties (telling a person about
   automated decisions, a human look at a pause) reach Connect even when its hosts are
   truly self-employed?

## 63. The app is shown as "Creator Blvd" while every legal document says "Connect" (new, plan 109, 10 December 2026; decided by the founder; built)

**What it is.** The founder wants to show the app under the name "Creator Blvd" for a demo,
and may change the name again later. Since 10 December 2026 every screen, email and
notification says "Creator Blvd". The legal documents were left untouched on purpose: the
Terms of Service, the Privacy Policy, the Community Rules, the Host Agreement, the notices,
and the short summaries of what changed between versions all still say "Connect". No
document was accepted under the new name by anyone. The founder registered the web address
creatorblvd.com the same day; nothing runs there yet.

**Points to check.**

1. **Two names at once.** A person who signs up reads "Creator Blvd" on the screen and
   accepts Terms that speak of "Connect" throughout. Is that acceptance sound, for a demo
   with test people and for real people? Would one sentence at the top of each document be
   enough ("Creator Blvd is the name under which Connect is offered"), or does each document
   need a new dated version with the name changed?

2. **A rename and the people who already accepted.** When the final name is chosen, is a
   change of the name alone a change people must be told about, or asked to accept again, the
   way a change of substance is (section 51)?

3. **The short rules beside the document.** The app's own short list of rules now says "No
   paying for a Creator Blvd call outside Creator Blvd", while the same heading inside the
   Community Rules says "Connect". Does the difference matter when a host is paused under
   that rule?

4. **Is the name free to use?** Nobody has searched trademarks for "Creator Blvd". The web
   address creatorboulevard.com, the name spelled out, belongs to someone else. The founder
   also thought about "Meetdoor": the United States register showed no "Meetdoor" on 10
   December 2026, but "Nextdoor" is a registered, well-known name in the same classes
   (software, communication, social networks). Before a final name: a proper search in the
   United States, the European Union, the United Kingdom and the other host countries.

5. **Names that must match.** Which name must stand on a card statement, on a receipt, in an
   email's sender line and in the app stores, and must any of them match the company's legal
   name or a registered trade name ("doing business as")?

## 64. The emails go out through Amazon, on an account shared with the founder's other site (new, plan 110, 10 December 2026; decided by the founder; built, no email sent yet)

**What was decided and built.** The app's emails (the link that confirms an email address, the
password link, everything about a call, reminders, the notices of new legal terms) are handed to
Amazon Web Services (its "Simple Email Service", in the United States, region Ohio) to be
delivered. The founder chose Amazon, and chose the Amazon account that the founder's other
website, electionssimplified.com, already sends from. Amazon receives the address and the text
of each email, and tells the app whether the email was delivered, bounced, or was marked as spam
by the person. Opening and clicking are not tracked. The draft of the Privacy Policy of 12
December 2026 names Amazon in the list of companies (section 4.3); the drafts before named
another service, which never sent an email for the app.

**Points to check.**

1. **A data agreement with Amazon.** Amazon's standard terms for its web services include a data
   processing addendum. Is that enough for the email addresses and email texts of people in the
   EU and the UK, or must something be signed or switched on?

2. **One Amazon account for two websites.** Is the elections site run by the same legal person
   as this app? If not, may the two share one Amazon account, and who is then responsible to
   Amazon and to the people written to?

3. **A shared list of addresses.** Amazon keeps one list, for the whole account, of addresses
   that bounced or complained. The app is set to use it for bounces only. So an address that
   bounced for the elections site gets no email from this app either, and an address that
   bounced for this app is kept on a list the other site also uses. Does the Privacy Policy have
   to say so, and is it a passing on of personal information between two businesses?

4. **A notice that bounced.** The notice of new legal terms is counted as given when the email
   service took it, also when the service says afterwards that it bounced (the same was true
   before this plan). The take-back of plan 46 is stricter: its days count only from a reported
   delivery (section 20). Should a notice of new terms that bounced count as not given, and what
   then: no change for that person, or another way to tell them (the screen "We have updated
   our terms" at the next use of the app exists already, plan 91)?

5. **The sender's name and address.** The emails will come from an address at creatorblvd.com
   and are signed "Creator Blvd", while the legal documents say "Connect" (section 63, point 5).

## 65. People's details are kept on a server in the United States (new, 10 December 2026; raised by the founder's question about a hosting company; the founder chose Render, in Ohio, the same day; nothing is created there yet)

**Where it stands today:** the founder chose Render, a company in the United States, with
everything in its Ohio region (see the last paragraph of this section). The text below was
written earlier the same day, before that choice, when the proposal still named Virginia. Read
"Virginia" as "Ohio"; both are in the United States, so the questions are the same.

The founder asked where Connect should be hosted and whether one server in the United States is
allowed for hosts in 39 countries. At that moment no hosting company was chosen. The builder's
and the second reviewer's (Astra's) pick was Render, a company in the United States, with the
website, the helper and the database in its Virginia region. With Anna as a host in Germany and Ben as a
host in London: everything Connect keeps about them (name, email, profile, bookings, messages,
pictures, money records) would sit in that database in Virginia.

**What the builder found on the official pages (10 December 2026), for the lawyer to check:**

- Connect has no office in Europe. European and UK law reach it because it offers its service
  to people there (GDPR Article 3(2), and the same article of the UK GDPR). The European
  Commission's own questions and answers on the standard contractual clauses (question 23) say
  that a business outside Europe whose work falls under the GDPR can use those clauses when it
  passes details to a company outside Europe. The UK regulator's "three step test" for a
  "restricted transfer" gives the same answer for Ben.
- Render's Terms of Service name its Data Processing Addendum as part of what a customer
  agrees to at sign-up, so there is nothing to sign separately. That addendum says details
  from the EU, the UK and Switzerland move under the Data Privacy Framework and, where that
  does not apply or falls away, under the standard contractual clauses, which count as signed,
  with the UK's addendum and the Swiss changes. Render says it has been certified under the
  framework, its UK extension and the Swiss one since 6 January 2025. The builder did not see
  Render's entry on the United States government's own list (dataprivacyframework.gov).
- The framework is under appeal at the Court of Justice (Latombe v Commission, case
  C-703/25 P). The lower court upheld it on 3 September 2025. No ruling was found.
- Section 5 of the Privacy Policy already names both the clauses and the framework. Its table
  in section 4.3 still has the blanks [HOSTING PROVIDER] and [DATABASE PROVIDER].

**Questions:**

1. **Which of the two routes counts for Connect?** The framework speaks of details sent from
   the European Union to a certified company. Connect is itself in the United States and
   collects Anna's details straight from her. Is the framework a route at all here, or do only
   the clauses count? Is section 5 of the Privacy Policy right to name both?
2. **A written look at the risks.** Where the clauses are the route, they ask for a written
   assessment of the law in the receiving country (clause 14; in the UK a "transfer risk
   assessment"). Does Connect need one, is one paper for all its companies in the United States
   enough, and who writes it?
3. **If the Court of Justice strikes the framework down:** is anything needed beyond the
   clauses that are already in each company's agreement?
4. **The same for every other company in section 4.3 of the Privacy Policy.** Stripe, the video
   service, the email service, Amazon, the picture checkers and the notification service each
   publish an agreement of this kind. Does each one apply by itself, as Render's does, or must
   some be asked for or accepted by hand? (The builder read Render's, and saw that Resend's and
   OpenAI's exist with the clauses and the UK addendum; the others were not read.)
5. **A written record of what Connect does with people's details** (GDPR Article 30). The
   exception for small firms does not cover work that goes on all the time. Does Connect have
   to keep this record from the first day, and in what form?
6. **Would a server in Europe change anything?** Render also has a region in Frankfurt. The
   founder and the outside companies would still reach the details from the United States. Is
   there any gain in law from Frankfurt, weighed against slower pages for customers, who are
   mostly in the United States?
7. **The other countries hosts can be in.** The builder found no rule in Japan, Singapore,
   Australia, New Zealand, Hong Kong, Canada or Switzerland that says a private company must
   keep details inside the country. Is that right? Two points stood out and were not read at
   the source: Japan's law (Article 28 of its personal information act) asks for the person's
   yes or for a receiver that keeps equal protection, and for telling the person which country;
   Quebec's law asks for a written assessment before details leave Quebec. Do the agreement
   with the hosting company and section 5 of the Privacy Policy cover these, or is more needed?
8. **Switzerland.** Does Connect have to name a representative in Switzerland as well as in the
   European Union and the United Kingdom (section 12 of the first review)?

**Later the same day (10 December 2026): the founder chose the hosting company.** The founder's
words: "ok let's go with the four small parts on render". So the hosting company and the
database company are both Render. The region is Ohio, not Virginia (the builder's choice,
because the founder's other site is already there); both are in the United States, so the
questions above stay the same. Nothing is created at Render yet
(plans/111-going-online-on-render.md). For the lawyer: the blank "[HOSTING PROVIDER], [DATABASE
PROVIDER]" in section 4.3 of the Privacy Policy becomes Render; is "Render Services, Inc.,
United States" the right way to name it there?

## 66. The terms are accepted on the sign-up form, before the email address is confirmed (new, plan 112, 11 December 2026; asked for by the founder; built)

The founder asked for the tick "I am 18 or older" and the sentence about the terms to stand on
the sign-up form itself, instead of on a step of their own after the email address is
confirmed. With Anna, who signs up with her email address: she fills in her name, her address
and a password, ticks "I am 18 or older", and reads right above the button: By pressing "Create
account" you agree to the Terms of Service, the Payment Terms and the Community Rules. Each
name is a blue, underlined link to the exact version. She presses "Create account". Connect
writes down at that moment, with its own clock, that she ticked the box and which three
versions the form showed. Then she gets the email with the link, and can only use her account
after she has opened it. The same on the website and in both phone apps
(`plans/112-sign-up-on-one-page.md`).

Ben, who presses "Continue with Google" or "Continue with Facebook", has not filled in the
form. He still sees the step "One last step" once, as before, with the button "Finish sign-up"
(section 43, point 1).

**Questions:**

1. **Is an acceptance made before the email address is confirmed as good as one made after?**
   Until 11 December 2026 nobody could accept before confirming. Now the record for Anna says
   "accepted" from the moment the account is made, for an address nobody has yet proven to be
   hers.
2. **Somebody types another person's address.** Carl signs up with Dana's email address and
   ticks the box. Connect's record then says the account of Dana's address accepted the terms.
   Dana gets the confirmation email. If she opens its link, she is signed in to an account
   whose terms she never saw (and whose password Carl chose). She is not asked again, because
   the record says the terms are accepted. Before this change she would have seen "One last
   step" herself. Should the confirmation email say that opening the link also means agreeing
   to the terms, or should a person be asked once more after confirming, or is the record as
   it stands enough? (The email today says: "If you did not sign up, ignore this email.")
   While a new version of the terms is announced, Dana's address would also get the email
   about that version, before anybody confirmed it. Is that a problem?
3. **Section 1.4 of the Terms of Service** says: "You accept these Terms when you finish
   signing up: the last step of sign-up names and links these documents right beside its
   button, and pressing that button is your agreement." For Anna the form with "Create
   account" is now that step, and confirming her address comes after it. Does the sentence
   still describe what happens, or should a next version say "when you create your account"?
   The builder did not write a new version for this.
4. **The same questions as section 43, point 1, for this screen:** the sentence names the
   button, stands right above it, and the links look like links. Is the tick for "18 or older"
   together with a button for the terms, with no tick for the terms, enough here too?

## 67. The lowest price is $1.00 while the app is tried out (new, 11 December 2026; decided by the founder; built)

**What it is.** The founder lowered the lowest price a host may set from $5.00 to $1.00 for
15 minutes, "for testing for now", so that tries with real cards cost little. The lowest
member price follows it. The number is one line in `src/lib/payments/pricing.ts`.

**Points to check.**

1. **The Host Agreement still says $5.00.** Section 6.1 of the draft of 14 December 2026
   reads "The lowest and the highest price the Service allows are shown when you set it
   (today from US $5.00 to US $1,000.00 for each 15 minutes)". The form now shows $1. No new
   version of the agreement was written, because the lower price is meant for the trial
   only. Is the sentence "are shown when you set it" enough to carry that, or does the
   number in brackets have to be right on every day?
2. **Section 62, point 2, gets sharper.** $1.00 for 15 minutes is $4 for an hour of calls,
   below the minimum wage of most host countries. Before real hosts are invited: go back to
   $5.00, or decide on another number with this in mind.
3. **Calls that lose money.** On a $1.00 call the app's fee is 35 cents, and the card
   payment and the video together cost about that or a little more. This is accepted for a
   trial; it is not meant as the price for real use.

## 68. During a call the clock is out of sight (new, plan 114, 11 December 2026; asked for by the founder; built)

**What the app does.** During a call the time left is no longer on the screen all the time. A
small clock button shows it for 6 seconds on a press, and in the last 2 minutes the countdown
shows by itself, together with the choice to add time. In a call that is paid for afterwards,
by the time it ran, the same holds for "This call has run for 12:34" and for the line under it
(that it goes on at the price for each 15 minutes, or an end that lies further ahead). One
thing stays in view without a press: once such a call has got its end ("This call ends at 7:42
PM, because Hana's next call starts then", or because the bank said no), that sentence shows
from the moment the end is known.

**Why it may matter.** A customer who pays by time no longer sees the running time unless they
press the button. The price and the way it is counted are said before the call, and the last 2
minutes are always shown.

**To decide:** whether, in a call that is paid for by the time it ran, the running time or the
price must stay in view the whole time. If so, that one kind of call can keep its line.

## 69. "End call now" has no second question any more (new, plan 116, 11 December 2026; decided by the founder; built)

**What the app does.** During a call there is one red button. A press on it brings two choices
above it: "Step out. You can come back." and "End call now, for both." A press anywhere else
sends them away. The second choice ends the call at once for both. Before, a press on "End
call now" asked a second question that said what ending costs, for a customer in a booked
call: "Your whole booked time is still charged, except time the host was not in the call."
That sentence is no longer shown at the press. The founder found it too long for the screen.

**What still says it.** The words a customer accepts when booking ("If you end the call
yourself with 'End call now', you pay for your whole booked time: ..."), the agreements, and
the call's results afterwards.

**What no longer holds.** Section 25 ("Charging the whole booking when the customer ends the
call") says he is told three times, the third being "the question before the press ('Your
whole booked time is still charged'), which he confirms". That third time is gone; the first
two stand. The answer to a bank about such a charge no longer speaks of a question at the
press either (`src/lib/disputes/proof.ts`).

**To decide:** whether a customer must be told the cost at the moment of the press, and if so
in how few words (for example a short second line under the choice); and whether the question
of section 25 (is the charge safe under consumer law and the card networks' rules) gets a
different answer now that he is told twice.

## 70. A tip's payment fee comes out of the tip (new, plan 117, 11 December 2026; decided by the founder; built)

**What the app does.** Cory gives Hana a tip of $5.00. He pays exactly $5.00. What the card
payment costs (2.9% plus 30 cents, here 45 cents) comes out of the tip, and Hana receives
$4.55. Connect takes no fee of its own. Before, the 46 cents were added on top for Cory
($5.46) and Hana received the whole $5.00 (the first tip point near the top of this file).
The founder changed it because of the rule against an added charge for paying by card (the
United Kingdom, the European Union, card rules in the United States).

**What Cory is told before he pays.** The box shows the amounts alone ($2.00, $5.00, $10.00)
with "You pay exactly the amount you pick." and "The next page shows the payment fee and what
Hana receives, before anything is paid." The founder did not want what Hana receives beside
each amount: it "confuses the customer". The page before the card step says it: "You pay
$5.00, once" and "A payment fee of 45 cents comes out of it, and Hana receives $4.55. Creator
Blvd keeps nothing of your tip."

**Hosts in the six countries (section on plan 78, point 15).** For Tom in Australia the fee is
Stripe's price there for a card from another country, whatever card Cory uses: of $5.00 Tom
receives $4.52. With an Australian card Stripe charges less and Connect keeps that difference
(about 10 cents). So for these hosts the pages do not say "keeps nothing"; they say "The
payment fee is Stripe's price in the host's country for a card from another country."

**The agreements.** New drafts: Payment Terms of 11 December 2026 (sections 1.2 and 11.5) and
Host Agreement of 15 December 2026 (the short version, sections 6.3 and 21.4). The Host
Agreement's drafts are dated ahead of the calendar, so until 15 December its newest text in
effect still says "the whole of every tip". All are drafts; no real host has taken a tip.

**To decide:**

1. Does taking the fee out of the tip settle the rules against an added card charge, given
   that the page still names a "payment fee"?
2. Laws that say a tip must reach the worker in full (the United Kingdom's law of 2023, some
   US states): hosts are not Connect's employees, and the fee is the card payment's cost, not
   Connect's. Is it safe that the host no longer receives the whole tip? Is it enough that what
   she receives is said on the page before the card step, and not in the box?
3. For hosts in the six countries: is it right that Connect keeps the few cents Stripe charges
   less for a card from the host's own country, and are the words for it clear enough?
4. A tip given before 11 December 2026 keeps its numbers (the customer paid the fee on top).
   None was real. Is anything owed to say about them?

## 71. The tip box suggests percentages of the call's price (new, plan 118, 11 December 2026; decided by the founder; built)

**What the app does.** After a call that cost Cory $120, the tip box offers "10% ($12.00)",
"20% ($24.00)" and "30% ($36.00)" and a field for another amount (from $2). The middle one is
chosen when the box opens, as the middle amount was before. After a call that cost less than
$50, or one his card did not pay for, it offers plain $5.00, $10.00 and $20.00. Before, it
offered $2.00, $5.00 and $10.00 after every call. Nothing is paid by anything in the box: the
next page shows the amount, the fee and what the host receives, and asks again.

**Added the same day, by the founder, against a mistyped amount.** The largest tip is $500
after any call (before: $100,000, the ceiling of every card payment); more is refused with
"The largest tip is $500." A tip of $100 or more opens a box before the card step, "You are
sending Hana Host a gratitude of $150.00.", with Confirm and Cancel; only Confirm goes on.
(Since 23 December 2026 these two read "The largest amount is $500." and "a thank-you of
$150.00.": section 117.) The Payment Terms
(section 11.5) name the smallest tip, US $2, and no largest one.

**To decide:** whether the Payment Terms should name the largest tip; and whether suggesting
percentages, or having one amount chosen when the box
opens, is a problem under the rules against pressing or steering a customer (the United
Kingdom, the European Union, the Federal Trade Commission in the United States), and whether
the box should open with nothing chosen.

## 72. A picture of two people in a call on the page for creators (new, plan 108, 12 December 2026; the founder's picture; built)

**What the app does.** The public page "Become a host" showed the call as a drawing with two
letters. It now shows a picture the founder supplied: a smiling person filling a phone's
screen in a video call, and a second person waving from a small box in the corner. Under it
stands "Example picture". The page's story names its made-up people Maya and Sam.

**Not known when it was built:** how the picture was made (a picture tool, a bought picture,
or a photograph), and whether the two people are real.

**To decide:** if they are real people, whether their written permission for advertising use
is in hand; if the picture is bought, whether its licence covers a business's public page; if
a tool made it, whether that tool's terms allow business use, and whether a picture of people
who do not exist must be marked as such anywhere the page is shown (the line "Example picture"
is all it says today); and whether showing two happy "users" who are not users is a problem
under the rules on misleading advertising.

**The line is gone (25 December 2026, asked for by the founder).** Nothing under the picture
says that it is an example. Two things follow. If a tool made the picture, the page now has no
words at all where New York General Business Law § 396-b may ask for a clear notice ("Example
picture" was already not enough: docs/legal/lawyer-review-2026-12-23/g5-platforms-content.md).
And section 1.6 of the Terms of Service speaks of pictures "that are marked as examples", which
no picture on this page is any more. **To decide:** whether a notice must come back, and whether
section 1.6 should say "pictures of made-up people" instead.

## 73. The phone app keeps the last feed on the phone (new, plan 119, 13 December 2026; asked for by the founder; built)

**What the app does.** Sam opens the app in the morning and sees new videos of the hosts he
follows. The app writes the first ten cards of that list into one small file on Sam's phone:
the hosts' names, their page names, their prices, the titles of their videos, Sam's first name,
his account's number, and the time. No photo and no video is in the file. When Sam opens the
app again, it shows that list at once, to look at only, while it asks Connect's server for the
new one; about a second later the new list replaces it.

The file is in the app's own folder for things that may be thrown away, which the phone does
not put into its backups. Nothing in it is sent anywhere, and nothing reads it but the app. It
is deleted when Sam signs out, when the server says someone else or nobody is signed in on the
phone, when Sam blocks someone in the app, and it is no longer shown once it is 7 days old.

Until now the apps kept only the sign-in on the phone (Privacy Policy, section 12), and two
small notes (that a sign-out is under way; the "yes" to the automatic photo check).

**To decide:**

1. Whether keeping this list on the phone needs the person's consent in the European Union and
   the United Kingdom (the rule about storing information on a person's device), or whether it
   counts as needed for the service the person asked for. It is not used to follow anyone, and
   nothing of it leaves the phone.
2. Whether the Privacy Policy must name it. The builder's proposal for section 12: "The apps
   also keep the list of new videos you last saw on your phone for up to 7 days, so that it is
   there at once when you open the app. It stays on your phone and is deleted when you sign
   out." Not put into the policy yet: a new sentence means a new version.
3. Whether Apple's and Google's privacy forms need a new answer for it. (The list is not
   collected: it comes from Connect's server and stays on the phone.)
4. The list shows which hosts a person follows. Someone who holds the unlocked phone could
   already see that in the app; someone who can read the phone's files without the app could
   now see it too, for up to 7 days. Whether that needs anything more.

## 74. "Business or private person" is said under "Full details", not on the host's page (new, 13 December 2026; decided by the founder; built)

**What changed.** Until now two sentences stood in plain view on a host's page and on every
page where a call with her is asked for: "Maya offers calls as a private person, not as a
business. Consumer law about buying from a business may then not apply between you and Maya;
Connect's own terms do." The founder found that this is extra text which confuses a customer,
and that nobody should have to read it.

Now:

- The host's page no longer says it, on the website and in the phone apps.
- On the page where Sam asks Maya for a call it is the last line under "Full details", which
  is closed until Sam presses it. The same on the page of a call now and on a member's booking
  page, each with a closed "Full details" of its own.
- The words begin "Maya says these calls are offered as…", for a business and for a private
  person alike, because Connect does not check her answer and should not claim either.
- The Terms, section 22.7, said "we show it on their page". The draft of 14 December says:
  "we show it before you book: under "Full details" on the page where you ask that host for a
  call."

**The law the builder read** (the texts themselves, on 13 December 2026):

- European Union, Directive 2011/83/EU, Article 6a(1), put in by Directive (EU) 2019/2161:
  "Before a consumer is bound by a distance contract … on an online marketplace, the provider
  of the online marketplace shall … provide the consumer with the following information in a
  clear and comprehensible manner …: (b) whether the third party offering the goods, services
  or digital content is a trader or not, on the basis of the declaration of that third party
  to the provider of the online marketplace; (c) where the third party … is not a trader, that
  the consumer rights stemming from Union consumer protection law do not apply to the
  contract". Recital 27 of the 2019 directive: "a short statement", and "not merely in the
  standard terms and conditions or similar contractual documents".
- The same 2019 directive adds to Directive 2005/29/EC, Article 7(4), a point (f): on an
  online marketplace, whether the seller is a trader counts as information a buyer needs in an
  "invitation to purchase".
- United Kingdom, Digital Markets, Competition and Consumers Act 2024, section 230: its list
  for an invitation to purchase has no such point. Subsection (9) counts information as left
  out when it is given "in such a way that the consumer is unlikely to see it".

So the builder kept the sentence on the booking pages and did not leave it to the Terms alone.

**To decide:**

1. Whether a line under a closed "Full details", one press away and above the button, is "in
   a clear and comprehensible manner" before the customer is bound, or whether it must stand
   in plain view. If it must, the shortest form that would do (for example five words beside
   the price).
2. Whether the host's page, which shows her price and leads to booking, is itself an
   "invitation to purchase" that must say it (Article 7(4)(f) above).
3. Whether "may then not apply" is firm enough for point (c), which says "do not apply".
4. Joining a membership, contributing to a project and giving a tip have no such line on their
   own pages; until now the host's page said it before all of them. Whether each needs one.
5. Whether "Maya says…" is right, given that the law asks for her declaration and not for a
   check by Connect, and whether Connect must do anything when her answer is plainly wrong (a
   host who earns regularly and says "private person").

## 75. "Reserve", a shorter tick box, and a host's accounts without "account confirmed" (new, plan 120, 14 December 2026; decided by the founder; built)

**What changed.** The founder asked for less text on the pages where a customer chooses and
asks for a call (plans/120-reserve-and-a-shorter-booking-step.md). Four of the changes are
for a lawyer to look at.

**(a) The button says "Reserve", and the host still has to accept.** On a host's page a
customer presses a time and then "Reserve". Nothing is reserved by that press: the next page
is headed "Call with Maya" and has a box "Request this time, subject to Maya's approval". The
button that sends it says "Request to book". The host's page itself no longer says that this
is a request (the sentence "This sends a request. It does not reserve the time…" is gone).
Under "Full details" the first point reads "Maya has to accept before the call is booked."
The sentence after it, "Other people may ask for the same time, and Maya chooses.", is gone
from this page (the founder); the Terms, section 5.5, still say it. The Terms draft of 15 December
adds to section 5.5: "Where a host has to accept, the buttons you press may say "Reserve" and
then "Request to book": "Reserve" opens the page on which you ask. Your request is sent once
you have pressed "Request to book" and, for a paid call, your card has been saved. Nothing is
booked until the host accepts."

**(b) One line of the points is in view.** For a paid call, in the founder's words: "Nothing is
charged now. If Maya accepts the call, $50.00 is held on your card 48 hours before the call
starts. You will be charged after the call." Everything else is under a closed "Full details"
above the button: by when the host answers, **the host's cancelling rule and what cancelling
late costs**, what exactly is charged after the call, what "End call now" costs, what happens
when the card cannot be held. Until this change the cancelling rule stood in view.

Changed the same day (the founder): a cancelling rule that costs something is **in view again**,
as a second line right under the first. That is a host's rule of 1, 12 or 24 hours ("You can
cancel for free until 24 hours before the call starts. After that, cancelling costs the full
booked price."), and the words for a call that starts sooner than that time. Only "You can
cancel for free any time before the call starts." stays under "Full details".

**(c) The tick box is shorter.** Beside the box: "I allow Creator Blvd to save my card for
this booking and, if my request is accepted, to charge up to $50.00 after the call. Where I
have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and
know that the right ends once the call has taken place." Under a closed "Card terms" right
below the box: "If your request is accepted, up to $50.00 is held on your card while you are
not present. If you ask for more time during the call, the price of that extra time is held
on the same card and charged in the same way. The card is removed once the call is over."
The wording's version is "2026-12-g" and is recorded with the request, as before.

What the texts say that we went by:

- Stripe, "Save a customer's payment method without making a payment", Compliance: the terms
  must include "the customer's agreement to your initiating a payment or a series of payments
  on their behalf for specified transactions", "the anticipated timing and frequency of
  payments" and "how you determine the payment amount".
- Directive 2011/83/EU, Article 8(8): where the consumer wants a service to begin during the
  withdrawal period, "the trader shall require that the consumer make an express request and
  request the consumer to acknowledge that, once the contract has been fully performed by the
  trader, the consumer will no longer have the right of withdrawal". Article 14(4)(a)(ii): the
  consumer bears no cost where he "has not expressly requested performance to begin during
  the withdrawal period".
- The Consumer Contracts Regulations 2013 (UK), regulation 36: the same two things ("an
  express request", and "the acknowledgement that the consumer would lose that right once the
  contract had been fully performed").

**(d) A host's page lists her accounts without the words "account confirmed".** Only accounts
she has proven are listed, as before. The Terms draft of 15 December changes section 4.5 so
that it holds "with or without the words "account confirmed" beside it". The capital-letter
paragraph that names the words "ACCOUNT CONFIRMED" is unchanged: an app built before still
shows them.

**(e) The note's label is "Message to Maya".** It read: "What would you like to talk about?
(optional, up to 300 characters; Maya sees it, and Creator Blvd only if one of you reports the
other)". The form no longer says who may read the note. The Privacy Policy says that a host
sees the note of a request made to her.

**Questions.**

1. Whether a button "Reserve" over what is a request is misleading (Directive 2005/29/EC,
   Articles 6 and 7; the UK's Digital Markets, Competition and Consumers Act 2024, Part 4,
   Chapter 1), given what the next page says before anything is sent, or whether the host's
   page must say "request" again.
2. Whether "I ask for the call as booked and know that the right ends once the call has taken
   place" is still an express request and an acknowledgement in the sense of Article 8(8) and
   regulation 36. The sentence before read: "I ask for this call to take place as booked,
   also within those 14 days, and I understand that the right ends once the call has taken
   place."
3. Whether a tick beside two sentences covers what stands under a closed "Card terms" directly
   below it: the hold while the customer is not present, and above all more time asked for
   during the call, which is charged to the same card. (Section 23 asks a like question about the one
   tick for a membership.)
4. What cancelling late costs (up to the full booked price) stands in view again (see (b)), so
   this question is smaller: whether the other costs that stand one press away under "Full
   details" (what is charged after the call, what "End call now" costs) may stand there.
5. Whether listing an account without the words "account confirmed" changes what Connect is
   taken to say about it, and whether section 4.5 as redrafted is enough.
6. People who accepted the Terms of 14 December are asked to accept the draft of 15 December
   when they next open the app, as with every new version. Whether a change like 4.5 and 5.5
   needs that, or could be a notice.
7. Whether the Privacy Policy says clearly enough that our staff may read a note when one of the
   two reports the other, now that the form does not say it.

**Added the same day (plan 120, decision 26, decided by the founder).** The paragraph a customer
read under a request that had been sent is removed, on the website and in the apps: "This is a
request, not a reservation. Other people may ask for the same time, and the host chooses. Nothing
is held on your card unless you are accepted. If you are, $50.00 is held on it 2 days before the
call (or immediately, if the call is sooner). Your bank shows a held amount as pending: that is a
hold, not a charge. You are charged after the call." What stays: the page before the request says
when the amount is held and that the charge comes after the call; "Full details" there says that
the host has to accept; the email on acceptance repeats the hold. Question: is it enough that
these points are said once, before the request is made, and not again after it?

## 76. Saved cards, with no tick box (new, plan 121, 14 December 2026; asked for by the founder; the website and the phone apps built on 14 December, see "What was built" at the end of this section)

**What is planned.** Today a card is kept for one call and deleted when the call is over. The
founder wants a card kept in the customer's account for the next calls, with a page "Your
cards" on which the customer can add, remove and choose cards
(plans/121-saved-cards.md). There is to be **no tick box**, as at Amazon. The founder asked
whether Stripe allows that. Stripe's own pages say that a tick box is one way and that an
agreement collected on our own page is another; they ask for clear words on how the card is
saved and used, the customer's agreement, and a record of it. Stripe leaves the law to us.

**The words.** On the page where a first card is typed, right above the button: 'By pressing
"Request to book" you allow Creator Blvd to save this card for your future calls and to charge
up to $50.00 after the call. You can remove the card at any time in Your cards.' With a saved
card, on the booking step: 'By pressing "Request to book" you allow Creator Blvd to charge your
Visa ending 4242 up to $50.00 after the call.' A closed "Card terms" under each holds the rest
(the hold while he is not present, more time on the same card, the 14-day right to cancel).

**Questions.**

1. Whether pressing a button under such a sentence is a valid agreement to keep a card on
   file and to charge it later, in the United States, and in the United Kingdom and the
   European countries Connect serves; or whether a tick box is needed there, and whether it
   may start ticked (the founder's first wish was a box "checked automatically").
2. On which ground of the privacy law the card's details are kept (brand, last 4 digits,
   expiry, kind, Stripe's mark): the contract, or the customer's consent; and what the privacy
   notice must say.
3. For how long a card may be kept. The plan: until the customer removes it, it expires, or
   the account is closed, with no other limit.
4. The sentence for the 14-day right to cancel (United Kingdom and Europe) is today part of
   the tick box ("I ask for the call as booked and know that the right ends once the call has
   taken place"). In the plan it stands under "Card terms" with no tick. Whether an "express
   request" can be given that way (section 75 asks a like question about the shorter tick box).
5. A call now has no fixed length, so the amount is open. Its tick box of today is long for
   that reason. In the plan it becomes: 'By pressing "Call now" you allow Creator Blvd to
   charge your Visa ending 4242 $1.33 a minute for the time you are both in the call.', with
   the rest under "Card terms". Whether that is enough for a charge with no upper amount named.
6. A person who gets into a customer's account could ask for a call on the saved card. The
   plan answers with emails (a card added, a card removed, a request sent) and no second
   password. Whether Connect should do more, and who carries a charge the bank later reverses.
7. The Payment Terms (section 2.2) say today that the card is removed once the call is over
   and is used for nothing else. They need a new draft; so does the privacy notice.

**What was built (14 December 2026, the founder's "Yes, build both"; plans 121 and 122).** The
website only, for booked calls and for a time a host keeps for a person. The phone apps follow.
A call now is unchanged: its own page, its own tick box, and its card kept for that call only.

A customer no longer goes to a booking page. He picks a time on the host's calendar and a box
opens under it, on the same page. The box holds, from top to bottom: the heading "Request a
call with Maya"; one line in view ("**Nothing is charged now.** If Maya accepts the call,
$50.00 is held on your card 48 hours before the call starts. You will be charged after the
call."), and her cancelling rule when cancelling can cost something; a closed "Full details"
with the other points; a field for a message; the card; and the one button, "Request to book".
There is no tick box anywhere in it.

*A card typed for the first time.* Stripe's own card field stands in the box, and Stripe writes
its own line under it ("By providing your card information, you allow [the business] to charge
your card for future payments in accordance with their terms."). Under that, in grey, ours:
"Your card is saved for your next calls." Then a closed "Card terms", right above the button,
which reads in full: 'By pressing "Request to book" you allow Creator Blvd to save this card
for your future calls and, if your request is accepted, to charge up to $50.00 after the call.
If your request is accepted, up to $50.00 is held on your card while you are not present. If
you ask for more time during the call, the price of that extra time is held on the same card
and charged in the same way. You can remove the card at any time under "Your cards" in your
account. Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for the
call as booked and know that the right ends once the call has taken place.'

*A saved card.* The box shows "Visa ending 4242 · Change" and no card field. "Card terms" then
begins: 'By pressing "Request to book" you allow Creator Blvd, if your request is accepted, to
charge your Visa ending 4242 up to $50.00 after the call.', and goes on as above.

What is written down with each request: the version of this wording ("2026-12-h"), the moment
of the press, and which card. With each saved card: the wording version under which it was
saved, and when it was saved and removed.

**More questions, from what was built.**

8. The sentence that gives the permission (the first one under "Card terms") is **folded**: a
   customer sees it only if he opens "Card terms". In view are the money line, Stripe's own
   line (for a typed card) and "Your card is saved for your next calls." This was Claude's
   choice, following the founder's rule that a page carries as little text as possible; the
   founder has not confirmed it. Whether a permission that is one press away, right above the
   button, is enough, or whether its first sentence must stand in view. (Question 4 asks the
   same of the 14-day sentence, which is folded with it.)
9. With a saved card nothing but the money line and "Visa ending 4242" is in view. Whether
   that is enough each time, given that the card was saved under the wording above.
10. Stripe's own line can be switched off. It is left on. Whether to keep it (it names the
    business as Stripe knows it, which may differ from "Creator Blvd").
11. A removed card: the line that says which card it was (brand, last four digits, expiry
    month, kind, Stripe's mark, when saved and removed) is kept after the card is deleted at
    Stripe, as part of the record of what the customer agreed to. For how long it may be kept,
    and whether the mark must be deleted sooner (the Privacy Policy draft of 14 December,
    section 7, says "kept with what you agreed to").
12. Not built, against the plan: no email is sent when a card is saved or removed (question 6
    counted on them). A card is only ever saved while asking for a call, and that request
    sends its own email. Whether that is enough against a stranger in the account.
13. The phone apps (built on 14 December too, right after the website): the same box under
    the chosen time, with no tick box. Two differences from the website. Stripe's card field
    in an app writes no line of its own under the card, so there the only words in view are
    Connect's: "Your card is saved for your next calls.", with the whole permission under
    "Card terms". Whether that is enough in view without Stripe's line. And an app installed
    before this change still shows its tick box; its words now read "I allow Creator Blvd to
    save this card for my future calls and, if my request is accepted, to charge up to $50.00
    after the call. …", and a card typed there is saved in the account too.
14. New drafts: the Payment Terms of 15 December 2026 (sections 2.2 and the new 2.2a) and the
    Privacy Policy of 14 December 2026 (sections 2, 3 and 7). Both are Claude's words and want
    a lawyer's reading.


## 77. Fewer words at the photo, and no email line on the Account page (new, 15 December 2026; asked for by the founder; built)

**What changed.** The founder asked for less text. Four things went, on the website and in the
phone apps:

- The paragraph under "Your photo" on a host's Hosting and Account pages. It said that Connect
  makes its own copy of the picture, that the copy is sent to a checking service before anyone
  sees it, how many tries a day there are, and who sees the photo.
- The sentence under the upload button: "Your photo stays as it is until a new one has passed
  the check."
- The sentence after a successful upload ("Your photo passed the check and is saved. …"). A
  refused picture now reads only "That photo did not pass the check. Please use another photo.";
  it no longer names the reasons (nudity, violence or self-harm).
- The line on the Account page "Email: … To change your email address, write to …".

Someone with no host profile keeps one line: "Hosts you ask for a call see your photo beside
your name, and so do hosts you follow." The phone apps still ask for a yes, in a box, before a
person's first upload; the website never did.

**Questions.**

1. On the website nothing at the upload button now says that the picture is copied and sent to
   another company for a check. The Privacy Policy (draft of 14 December 2026, the table of
   companies and "A picture that a checking service flags is refused") says it. Whether the
   Privacy Policy alone is enough, or whether one short sentence or a link must stand at the
   button.
2. A refused picture is no longer told why. The Community Rules name what is not allowed.
   Whether a person must be told the reason at the moment of refusal.
3. The Account page no longer shows the person's email address nor how to change it. A person
   can still write to the support address named in the Privacy Policy. Whether the right to
   correct one's data needs the way to do it on the Account page itself.
4. A host nobody has rated no longer reads "New on Creator Blvd"; her page simply has no rating
   line. Whether a missing rating could mislead anyone (we think not).

## 78. Customers connect a social account, and a photo from YouTube (new, plan 129, 15 December 2026; asked for by the founder; built for the website and the phone apps)

**What changed.** Until now only a host could connect an Instagram, TikTok or YouTube account
(by signing in there). The founder: "I think customers should be able to connect too", so that a
customer can use that account's profile picture as his photo.

Ben is a customer. On his Account page, under "Your photo", he presses "Connect your Instagram"
(or TikTok, or YouTube) and signs in there. Connect keeps the account's name and the lasting
number the network gives for it. Then he can press "Use my Instagram photo": Connect fetches the
account's public profile picture, has it checked automatically like every picture, and keeps its
own copy as his photo. He can remove the account again; a photo taken from it goes with it.

- **Who sees what.** Ben's photo is seen by hosts he asks for a call and hosts he follows, as
  before. His connected account was first built as shown to no other user. **Changed the same
  day (plan 132): the founder decided "Hosts see the name". The hosts Ben asks for a call, and
  the hosts he follows, now see the account's name with a link. Section 82 says how, and holds
  the questions.** Its number is shown to nobody. Connect's staff can see it.
- **One account, one person.** An account Ben has connected cannot be connected by anyone else,
  a host included. The other person reads "That account is already confirmed for another person.
  If it is yours, write to us." That sentence tells them that someone on Creator Blvd holds the
  account, and nothing else. Staff can then take the account off the person who holds it; that
  person gets an email ("We removed … from your account, because we could not be sure that it
  is yours."), and a photo taken from it is removed.
- **If Ben becomes a host.** His connected accounts are then a host's accounts: shown on his
  host page, and he can be found by them. The form says so before he applies: "The accounts you
  have connected and your photo will be shown on your page."
- **A photo the founder has locked** ("Remove and report") is kept with all of the person's
  connected accounts as evidence, as for a host (section 15, "Remove and report").
- **YouTube.** New for hosts and customers: "Use my YouTube photo". Connect asks YouTube's
  service (YouTube API Services, with a key of Connect's own) for the public picture of the one
  channel the person connected, fetches it from Google's picture server, checks it and keeps its
  own copy. Nothing is fetched until the person presses the button. The copy stays until the
  person changes or removes the photo, removes the channel, or the account is closed. Nothing
  fetches a newer picture by itself.
- **In the phone apps** a host or customer can take the photo from a connected YouTube channel,
  Instagram account or TikTok account too. For TikTok the app opens TikTok's sign-in page in
  the phone's browser sheet; TikTok sends the person back to Connect's website, which fetches
  the picture only if the sign-in was the very account that person had already connected, and
  then shows a page that says only "Return to the Creator Blvd app". An account is still
  connected on the website only.
- **The Privacy Policy** has a new draft version (16 December 2026) that says all this: sections
  2.1, 2.3, 3 (purpose: "Connect a social account when you ask us to, and use its profile picture
  as your photo", to perform our contract), 4.3 (Meta and TikTok named beside Google), 9.1 and 12.

**Questions.**

1. The legal ground for keeping a customer's connected account and for copying its profile
   picture: we wrote "to perform our contract with you", since he asks for it by pressing the
   button. Whether that holds, or whether it must be consent, and then whether pressing "Connect
   your …" and "Use my … photo" is enough of a yes.
2. YouTube's rules for developers (the YouTube API Services Terms and Developer Policies) speak
   of data that is not the person's own being kept no longer than 30 days without being fetched
   again, and of deleting what a person authorised when they ask. The picture we keep is the
   person's own channel picture, taken at their request. Whether our copy may stay until they
   change it, or whether it must be fetched again or deleted every 30 days. Nothing of that kind
   is built.
3. The same rules ask that our Privacy Policy says that we use YouTube API Services and links to
   Google's privacy policy, and that people can take back our access in their Google account's
   security settings. The policy names YouTube API Services (section 2.3 and 4.3). Whether the
   wording there is enough for a use that now includes a picture.
4. Meta's and TikTok's rules for a profile picture taken with their sign-in were looked at for
   hosts (sections 4 and 12). Whether anything in them is different when the person is
   a customer and the picture is shown only to the hosts he asks.
5. Instagram's picture is read with a key of Connect's own, by the account's name, as for a host:
   that is, the public picture of a Creator or Business account. Ben has proven the account is
   his by signing in. Whether that is in order for a customer as it is for a host.
6. A second person who tries to connect an account that Ben has connected learns that someone
   holds it. The policy now says the account is shown to the hosts Ben asks and follows "and to
   no other user" (section 82). Whether that sentence is still true enough, or needs a word
   about this.
7. When a customer becomes a host, accounts he connected for the photo become public on his host
   page. One sentence on the form says so. Whether that sentence is enough notice, or whether he
   must tick or choose which accounts to show.
8. Evidence: a locked photo keeps the list of the person's connected accounts. For a customer
   that list was "used for your photo only". Whether keeping it with a report fits that promise
   (the policy's section on reports says what is kept).
9. In the phone apps the TikTok photo uses TikTok's sign-in for websites, opened in the phone's
   browser sheet, and not TikTok's own kit for phone apps. Whether TikTok's rules for developers
   allow that for an app in the App Store and on Google Play, or whether TikTok's review of
   Connect's app must be told about it.

## 79. A booked call moved to another time (new, plan 131, 15 December 2026; asked for by the founder; parts 1 and 2 built on the website, the phone apps not yet)

Maya is a host, Sam a customer. Plan 131 (`plans/131-propose-all-free-times.md`) lets either of
them propose other times for a call that is already booked; the other picks one, and the call
moves. The price and the length stay.

1. Sam gave his card and agreed to "if Maya accepts the call, $50.00 is held" for one named
   time. Whether that agreement is enough to hold the $50.00 for the new time, also when the
   old hold is let go and a new one is placed days later, or whether choosing or proposing the
   new time must say again what is held and when.
2. Whether the Payment Terms and the Host Agreement need a sentence that a booked call can be
   moved by agreement, and that the free cancelling period then counts from the new start.
3. A customer who moves a call late, with the host's agreement, can afterwards cancel for free,
   where cancelling the old time would have cost the full price. Whether that needs to be said
   to the host before she picks a time.
4. When a held call moves far ahead, the customer's bank may for a few days show the old amount
   as pending and later the new hold. Only one is ever taken. Whether the message to the
   customer about that is enough.
5. (Added with part 1, built 15 December 2026.) Sam asked for one time; Maya answered with
   other times; Sam picks one. His first request has ended and nothing was held for it. For
   the time he picks he sees the usual box again, with the amount, the card and the card
   terms, and presses the button (see point 6 for its words). Whether that fresh agreement is enough, given that the
   price is Maya's price on the day he picks, which may differ from the day he first asked.
6. (Added 15 December 2026, the founder's wish for fewer words.) For a time picked out of
   Maya's proposal, the box shows one sentence before the button: "Nothing is charged now.
   $50.00 is held on your card 48 hours before the call starts … You will be charged after the
   call." (and the cancelling rule, where she has one). The sentence "Your call is booked as
   soon as your card is saved. Maya has already said yes to this time, so there is no waiting
   for an answer." is no longer in view: it is under "Full details", one press away, with the
   other points. The button reads "Choose this time" (the founder's wish; it was "Book this
   call"), and the card terms under "Card terms" name it by those words. The box no longer asks
   for a message to Maya and no longer says that she sees his ID is confirmed (both were on his
   first request). Two questions. (a) Whether "Choose this time" is clear enough for a press
   that books the call and allows the hold and the charge, also where the law asks for a button
   that names the duty to pay (United Kingdom, Europe), given that the amount stands right
   above it. (b) The founder would like the box gone altogether: Sam presses a time and
   "Choose this time", and sees no amount, card or terms again, because he agreed to all of it
   for his first request to Maya (same host, same length; the price is the price of the day he
   picks, which could differ). Not built. Whether that would be allowed, and if so under which
   conditions (same price, same card, same terms version as his first request).
7. (Added with part 2, built 15 December 2026.) How a booked call moves, as built. The person
   who chooses presses a time and reads one line, "The call moves to Friday 6:00 PM – 6:30 PM.
   Everything else stays the same.", and the button "Choose this time". No amount, card or
   terms are shown again: it is the same call, at the same price, with the same card and the
   same cancelling rule. When Sam is the one who proposed and Maya chooses, Sam presses
   nothing at the moment of the move: his agreement is the times he marked and sent. If the
   old hold cannot last until the new time, it is let go and the same saved card is held again
   2 days before the new time, without Sam; the message he gets at the move says so ("Your
   bank may show the earlier $50.00 as pending for a few days. It will not be charged. $50.00
   is held again 2 days before the new time."). This is the built form of points 1 and 4:
   whether that is enough, or whether the line must name the amount and the hold again.

## 80. A refund that can never reach the card is paid by hand (new, 15 December 2026; found by the read of the whole code; fixing it approved by the founder; built)

What happens. A refund of a tip, a contribution or a member's unused time goes back to the card
the person paid with. Sometimes the bank sends it back (the card was closed, for example). Stripe
then takes no other refund of that payment. Until this change the app tried again every hour,
for ever, and no email went out. Now the app stops at once, the founders get one email, and the
person is put on the founder's list "Owed by hand", so that somebody at Connect asks them how
they want the money and pays it another way. A member's page then reads: "$10.00 is to be paid
back to you, and it could not be paid to your card. Creator Blvd will write to you about
another way to pay it." (A call's refund that fails was already handled like this: section 21.)

Questions:
1. Within what time must the money reach the person another way, and does it matter which way
   (bank transfer, another card, a cheque)?
2. The app does not write to a contributor or a tipper itself: only the founders are told, and
   they write. A member reads the sentence above on their page. Is that enough, or must the app
   send its own notice at once?
3. If the person cannot be reached, how long must Connect keep the money for them, and what
   happens to it then?
4. While such a line is open, the person's details are not removed when they delete their
   account, because Connect still owes them money. Is that right?
5. When a host decided the refund (she gives a tip back) and it fails, her share of that
   payment is whole again in the books, and Connect pays the person by hand. Whether Connect may
   then take that money from the host's share, and what the Host Agreement must say for it.

## 81. The founder closes a member's refund that could not reach the card: "I paid it by hand" or "Nothing is owed" (new, plan 127, 15 December 2026; asked for by the founder; built)

What happens. Section 80 says what the app does when a member's unused time cannot be paid back
to the card: it stops trying, and a person at Connect pays the member another way. Until now
the membership itself never learned of that payment. Now the founder closes the line on the
list "Owed by hand" with one of two choices and a note:

- "I paid it by hand." The membership shows the amount as paid back. The member gets an email:
  "$10.00 of your membership with Ana has been paid back to you. It could not go to your card,
  so Creator Blvd paid it another way. ... If you have not received it, write to [support
  address]." Their page says the same.
- "Nothing is owed." The membership closes the amount with nothing paid. The member gets no
  email. Their page says: "$10.00 was to be paid back to you. Creator Blvd closed this on
  [date] with nothing paid: it is not owed any more. If that is wrong, write to [support
  address]." Their receipt lists it as "Closed with nothing paid: $10.00".

Either way the month is then finished, the member can delete their account, and the host can
collect what is theirs of that month. The app moves no money for either choice. The founder's
note (free text, for example "bank transfer on 16 December, reference 4471") is kept with who
pressed and when.

Questions:
1. What must Connect keep as proof of a payment made outside Stripe (date, way, reference, the
   member's own confirmation), and for how long? Today it is one free note.
2. Is the email above enough as a receipt for the member, or must it name the way and the day
   of the payment?
3. "Nothing is owed": in which cases may Connect close money it owed a member without paying it
   (the member says to keep it; the member got it another way; the member cannot be found)? What
   must be on record for each? (See also section 80, question 3, on money nobody claims.)
4. The member gets no email when a line is closed as "Nothing is owed", only the sentence on
   their page. Must they be told at once?
5. When a host had already collected her share and the time was given back afterwards, the
   host owes that share back once the member has really been paid (section 21 and the Host
   Agreement). After "I paid it by hand" that take-back goes ahead. After "Nothing is owed" it
   goes ahead too, although Connect paid nothing, and the host's notice still says that Connect
   gave the member the money back; the founder can settle it by hand. May Connect take the
   share back in that case, or must it leave it with the host?
6. When the member disputes the month's charge at their bank, Connect tells the bank how much
   "has been refunded to the card". A payment by hand is left out of that figure, because it did
   not go to the card. Should Connect tell the bank of it all the same, and how (it would need
   proof of the payment)?
7. While the month's charge is disputed, the app does not let the founder book a payment by
   hand: the bank decides who gets the money. If the founder has paid the member by hand and the
   member then also wins the dispute, the member has the money twice. How does Connect get the
   second payment back?

## 82. Hosts see a customer's connected accounts (new, plan 132, 15 December 2026; decided by the founder; built for the website and the phone apps)

**What changed.** Section 78 let a customer connect an Instagram, TikTok or YouTube account for
his photo, and asked the founder whether hosts should also see the account's name. The founder
answered on 15 December 2026: "Hosts see the name."

Ben is a customer and has connected his Instagram account "ben.bakes". Anna is a host.

- **Who sees it.** Anna sees "Instagram @ben.bakes" under Ben's name, with a link to that
  account, only if Ben has really asked her for a call or follows her. It is the rule that
  already decides who sees Ben's photo, and one piece of code decides both. It stops when either
  blocks the other, when Ben unfollows a host he only follows, while Ben's account is paused or
  closed, and when Ben removes the account. No other customer sees it, and it is on no public
  page and not in the search.
- **What is shown.** The network, the account's name and a link. Never the network's own number
  for the account. Only accounts Ben connected by signing in at the network.
- **Where.** Wherever Anna sees Ben's photo: her list of requests (a request no longer has a
  page of its own, plan 141), a request
  to call right now (there as words without a link), her list of followers, the card of a
  person she keeps a time for, and a coming call on her home page and calendar.
- **How Ben is told.** The sentence above his photo reads "Hosts you ask for a call see your
  photo and your connected accounts beside your name, and so do hosts you follow." It stands
  there before he connects an account. He is not asked to tick anything. **Since 16 December
  2026 the sentence stands on the website only.** The founder took it off the phone apps'
  "Your photo" screen to shorten it. An account can be connected only on the website, so Ben
  still reads the sentence before he connects; in the app he can see and unlink his accounts
  but reads nothing there about who sees them.
- **The documents.** New drafts dated 17 December 2026. Privacy Policy: the short version and
  sections 2.1, 2.3, 3 and 4.1. Terms of Service: section 14. Host Agreement: sections 12.5 and
  15.1, and one new sentence in 15.2: "This holds for a social account they connected: seeing
  its name is not an invitation to write to them there." A new version of the Terms asks every
  user to accept once more when they next open Connect.
- **The draft before.** The Privacy Policy draft dated 16 December 2026 said such an account
  "is not shown to other users". As far as Fable knows no sign-in for customers is switched on
  on the live site, so nobody can have connected an account under those words. Fable could not
  check the live site's settings from here.

**Questions.**

1. Ben connected the account "to use its picture as his photo". Showing its name to hosts is a
   second use. Is the sentence above his photo enough notice, or must he agree to it (a tick,
   or a choice per account)?
2. On what legal ground is the name shown to hosts: Connect's and the host's legitimate interest
   in knowing who is asking, or Ben's consent? The Privacy Policy's table in section 3 has no
   row of its own for it yet.
3. If anyone did connect an account while the draft said "not shown to other users": is the new
   Terms' accept screen, whose summary names the change, enough, or must they be told by email
   or asked before the name is shown?
4. Should the change go live only on or after 17 December 2026, the day the new drafts take
   effect? Before that day the policy in force says nothing of customers connecting accounts at
   all (the 16 December draft takes effect one day earlier).
5. The Host Agreement forbids using what a host sees about a customer to contact them outside
   Connect "unless that person has clearly asked you to" (15.2). With the account's name and a
   link in front of her, a host can now write to Ben on Instagram. Is the sentence enough? What
   is Connect's position if a host does, or harasses him there?
6. A follower's account is shown to a host although the follower never asked her for anything.
   Following takes one press. Is that fair notice for showing the account, or should a
   follower's account be shown only after he has asked for a call?
7. The networks' own rules. The account's name reaches Connect through the network's sign-in
   (Meta, TikTok, Google). Showing it to another user may need to be named in what Connect told
   each network when it asked for the sign-in to be approved, and Google's rules for data from
   its sign-in limit use to what the user was shown. Do the descriptions given to Meta, TikTok
   and Google have to be changed before this is switched on for customers?
8. A request to call right now shows the name without a link, so that a host does not leave
   the app and lose the request. This is a convenience, not a protection. Does it matter that
   the same host sees the link elsewhere?

## 83. A host offers one member more time, so the monthly amount rises (new, plan 133, 15 December 2026; asked for by the founder; the website part built 15 December 2026, the phone apps not yet)

Maya is a host, Sam her member: 2 hours a month for $60.00. Plan 133
(`plans/133-offer-more-time-to-one-member.md`) lets Maya offer Sam 4 hours a month at his same
price per 15 minutes. If Sam presses "Accept", his next month and every month after it has 4
hours and costs $120.00, charged to the card saved for the membership. Nothing is charged on
the day he accepts, and the month he already paid for does not change. If he says "No thanks"
or does not answer, nothing changes.

Questions:
1. Sam agreed, when he joined, to be charged $60.00 a month on his saved card. Before he
   accepts he reads: "From 14 January you pay $120.00 a month for 4 hours with Maya, on the
   card saved for this membership. Nothing is charged today.", and presses "Yes, accept" (the
   card's last digits are not shown). Is that press enough for the higher monthly
   charge, or must he tick the membership sentences again as at joining, or give the card
   again?
2. A new member can cancel within 14 days and get back what he has not used (section 21 and
   the Payment Terms). Does accepting more time start a new 14-day right, for the whole
   membership or for the extra time, and from which day (the day he accepts, or the day the
   first bigger month starts)? As planned there is none. What stays is the start of every
   month, in which the amount is only held and he can cancel at no charge until it is taken
   (after 72 hours at the latest, or earlier when he books a call from that month).
3. Sam gets an email when he accepts, with the new amount and the day of the first bigger
   charge. Every member also gets a reminder a few days before a month ends, with the amount
   as it stands that day. If Sam accepts after that reminder went out, the reminder named
   the old amount. Must he be reminded once more of the higher amount shortly before the
   first bigger charge?
4. Do the Payment Terms and the Host Agreement need a sentence that a host can offer a member
   more time, that it takes effect only if the member accepts, and only from the next month?

## 84. A host offers a member less time without cutting her hours (new, plan 134, 15 December 2026; asked for by the founder; built that day, for the website and then the phone apps)

Maya's membership is 2 hours a month. Sam, her member, accepted 4 hours a month (section 83).
Plan 134 (`plans/134-offer-less-time-to-one-member.md`) lets Maya offer Sam less time again,
at any time and for any reason, but never less than her membership's own time (2 hours). It
is the offer of less time that exists today after a cut in hours: Sam can accept, and then
his next month has the smaller time and costs less; if he says "No thanks" or does not answer
before his month ends, his membership is paused when it ends. The month he paid for does not
change either way.

The Payment Terms and the Host Agreement were not changed for it: they still describe only an
offer of less time after a cut in hours (question 2).

Since the same day (the founder's decisions): a member whose membership was paused without
his doing resumes at the price he had, or at the host's member price of that day if that is
lower, with her membership's time of that day. That is so after an offer of less time he
did not take, after the host paused him, after she switched her membership off, when her
hours had no room for him, and when Connect was not renewing memberships. After a pause he
caused (he cancelled, or his payment did not go through) he gets her membership as it is
that day, her price included (question 4).

Questions:
1. Before plan 134 a host could put this choice to a member only when she cut her weekly hours
   and her members no longer fitted. Now she can do it whenever she likes, to a member who has
   more than her membership's time. Is "accept less, or be paused when your month ends" fair
   to the member in that case, or must a "No thanks" leave him as he is? There is also no
   shortest time to answer: she can send the offer on the last day of his month. Is a
   minimum needed (for example, not in the last 24 hours)?
2. The Payment Terms (10.8) say: "If the host can no longer offer the time, they may offer
   you less time at the same price for each 15 minutes". The Host Agreement speaks of cutting
   hours in the same place. Do both need a sentence for an offer of less time made for
   another reason, and must members accept the changed Payment Terms before a host can use it?
3. A host could offer a member more time and, a month later, less, more than once. Nothing
   limits how often. Is a limit needed?
4. Do the Payment Terms say clearly enough which price a resuming member gets in each case?
   They were not changed. And the host is held to a paused member's old price, possibly for
   a long time (a paused membership has no end date): must the Host Agreement say so, and
   should her pages tell her where she pauses a member or raises her price? Today they do
   not.


## 85. An introduction video at the top of a host's page, which starts by itself (new, plan 136, 15 December 2026; asked for by the founder; the website's part and the phone apps' part were built on 16 December 2026)

**What is planned.** A host can paste the link of one YouTube video from her own connected
channel (`plans/136-host-intro-video.md`). It is shown right under her photo, name and accounts
on her public page, in YouTube's own player, and starts by itself without sound. The video
may be public or unlisted. Connect keeps only the video's number. Connect does not look at
the video (as for her posts, section 58), except that a video YouTube marks as "made for kids"
is refused. When the video ends, Connect takes the player away
and shows the video's picture, so that YouTube's suggested videos do not show after its end
(while it is paused, YouTube can still show a small row of them). The phone apps show the
same. A host with only Instagram or TikTok is invited to connect a YouTube channel
for it. Separately, a host's YouTube account name is shown on Connect only when the channel
has at least one public video.

**How this differs from her posts (section 56, question 3).** A post's player is loaded only
after the person pressed play. This player is loaded when the page opens. YouTube's own page
for site builders says of a video that starts by itself: "playback data collection and
sharing will therefore occur upon page load". Connect uses YouTube's "privacy-enhanced"
player (`youtube-nocookie.com`), of which YouTube says only that the view is not used to
personalise what that person is shown.

**As built (16 December 2026): one more address is asked.** To learn that the video has
ended (so that the player can be taken away) and that a video cannot be played, the page
loads YouTube's own small player script. YouTube offers it only at its ordinary address
(`www.youtube.com/iframe_api`), not at the one without cookies. It is loaded once the video's
box is more than half on the visitor's screen, without a press. And when a host saves a
video, Connect's own server asks Google once about that video, with Connect's key: Google
learns the video's number and that Connect asked, and nothing about her or any visitor.

**As built in the phone apps (16 December 2026).** When a host's page opens in the app, the
app makes a small window that holds YouTube's player and nothing else, without a press. The
window loads YouTube's player script from `www.youtube.com/iframe_api` and the player from
`www.youtube-nocookie.com`, as the website does. What YouTube stores in that window stays in
the app's own storage on the phone. The video's still picture comes from Connect's server.
Question 8 below is about this.

**The founder's decision (15 December 2026): "do the auto play everywhere for now."** The
choice put to the founder was: everywhere; everywhere except for visitors whose device is set
to a European time zone (they would press play, as for posts); or nowhere until question 1 is
answered.

**The questions.**

1. May YouTube's player be loaded and started without a press for a visitor in the United
   Kingdom or the European Union? At first one line stood under it ("This video is played by
   YouTube. YouTube sets its own cookies."); the founder had that line removed on 16 December
   2026 as unnecessary text, so nothing beside the video now tells a visitor that YouTube
   plays it and sets cookies. Must such a line stand there? If the start without a press is
   not allowed: is a press on play enough there, as asked for
   posts? Is the device's time zone a good enough way to tell who is in Europe, given that it
   misses a visitor whose device is set to another zone and the far-away parts of EU
   countries? Do other places (for example California, Quebec, Brazil) need the same care?
2. What must the Privacy Policy say about a host's page that loads YouTube's player when it
   opens (YouTube then learns the visitor's internet address and that Connect showed the
   video)? Does it change the answer to question 1 that the page also loads YouTube's player
   script from YouTube's ordinary address (`www.youtube.com`), where a visitor's browser may
   send the YouTube cookies it already holds?
3. YouTube's rules for sites that show its player say the player must not be changed in ways
   its pages do not describe, and nothing may be laid over it. Connect lays nothing over it,
   but removes the player the moment the video has ended and shows the video's picture with
   a play button, so that YouTube's suggestions are not seen after the end. (While the video
   is paused, YouTube can still show a small row of them.) Is that within the rules? And
   one of Connect's own pop-ups (an invitation to a membership, a call request) can lie over
   the playing video until the person answers it: does that need a change?
4. An unlisted video is one its owner chose not to list publicly at YouTube. By pasting its
   link she puts it at the top of a public page. Is her pasting the link enough of a yes, or
   does the screen or the Host Agreement need a sentence?
5. Connect itself places this one video at the top of the page, and does not look at it.
   Does that change what Connect answers for, compared with her posts (section 58)? What
   exists: anyone signed in can report her page, and staff can remove the video. The
   questions about music, pictures and other people in her videos (section 56, question 8)
   hold here too.
6. The video starts by itself beside the buttons that sell a call with her. Do YouTube's
   terms allow that (section 56, question 9, asked there for a player started by a press)?
7. YouTube's rules for sites that show its player (Developer Policies) say a site "must look
   up the Made For Kids status of each YouTube video that it embeds" and switch tracking off
   for such a video. For the intro video Connect would refuse such a video. For a host's
   posts the founder dropped every look at a video (section 58), so a "made for kids" video
   can be a post, played in YouTube's player after a press. Must that look come back for
   posts, and is refusing such videos enough? For the intro video the mark is looked up
   once, when she saves it; a mark that changes later is not noticed. Is one look enough?
8. The phone apps would load YouTube's player when a host's page opens, without a press. Do
   the privacy forms of Apple's and Google's stores, which the apps have not filled in yet,
   have to name that?

## 86. A host can no longer report or block someone who only sent a request (new, plan 141, 16 December 2026; follows from what the founder asked for)

**What changed.** The founder asked for a customer's requests to be on the home page, in place
of a page of its own for each request (`plans/141-requests-on-the-home-page.md`). That page, and
the same screen in the phone apps, was also where a host could press "Report" and "Block" about
a person who had only sent her a request, and write her private note about that person. With the
page gone, a host can still decline the request. She can report or block the person once there
is a call or a conversation between the two. A customer whose request has ended, and whose
host's page is closed, could report or block the host from that page; that is gone too.

**What exists.** "Decline" on her list of requests. "Report" and "Block" on a call's page, in a
conversation, and for a customer on a host's page. A request holds only a time and, where the
customer wrote any, a few words to the host ("what they want to talk about").

**Questions.**

1. A customer can write words to a host in a request. If those words are abusive, the host has
   no "Report" beside them any more. Does Connect need one there (for the rules of the app
   stores, or for the law on online safety in the countries where hosts are), or is declining
   enough until the founder decides whether to put "Report" and "Block" on the list?
2. People with a phone app from before this change keep the old screen, with both buttons,
   until they update. Is that difference between people a problem?

## 87. The line about the connection before a call is gone (new, 16 December 2026; the founder's decision)

**What changed.** Before a call, the website and the phone apps showed one grey line: "During
the call Connect may measure how good each person's connection is. No sound or picture of your
call is sent to Connect." (plan 77, decision 15; section 42, point 18, of this file). The
founder asked for it to be removed: the page should carry as little text as possible. It is
removed on the website and in the apps. Nothing about the measuring itself changed.

**What still tells people.** The Privacy Policy (the part "Connection grades") and the Terms of
Service ("Measuring the connection"), which every person accepts. Neither promises a line on
the call's page.

**What the review of 3 December 2026 said.** "People are told in three places, and agree by
joining a call: PP 2.2, ToS 7.3, and the line before each call. Keep all three." and "The line
before a call stays in any case." (`docs/legal/lawyer-review-2026-12-03.md`, the answers on the
hidden member, points 1 and 7). That review was written by Claude, not by a licensed lawyer.

**Questions.**

1. Are the two agreements enough as the notice and the consent, without a line at the door of
   each call? The laws in question (the federal wiretap law, California Penal Code sections 631,
   632 and 638.51) are most likely not touched at all, since no sound and no picture is
   received; the line was the extra safety.
2. People who signed up before the versions of 3 December 2026 are asked to accept the new
   Terms at their next visit. The review counted on the line for the time before they do. Is
   anything needed for them?
3. If a line is wanted again, it comes back with one small change. Would a shorter one do, for
   example "Connection quality may be measured."?

## 88. A customer who blocks a host pays the late-cancellation charge (new, plan 143, 17 December 2026; the founder's decision)

**What changed.** A block cancels the calls still to come between the two people. Until now
every such cancellation was free for the customer, whoever blocked. The founder: "do the fair
thing here so customer can't avoid the late charge by blocking. of course if host blocks, then
no cancellations fees" (`plans/143-a-block-follows-the-cancelling-rule.md`). Now a customer who
blocks a host has his calls with her cancelled as if he had cancelled them himself: inside a
call's free time he pays nothing, past it he pays the full booked price and the host is paid,
or, for a call booked with membership time, all the time booked for it is used. When the host
blocks, the customer still pays nothing. When the customer reports the host, which also blocks,
he still pays nothing for the calls he had booked before the report (that last point is
Claude's choice, not the founder's words).

**How people are told.** Before the block, on the website and in the phone apps, a box asks
first and says: "Your calls with Ana that are still to come are cancelled as if you had cancelled
them yourself: one you can no longer cancel for free is charged in full." It does not name the
call or the amount. After the block a sentence says how many calls were charged. The Payment
Terms have a new draft of 17 December 2026 with section 6.1a ("Blocking a host cancels your
calls with that host") and a changed 6.3. One case is not said before the block: a person who
hosts someone and has also booked a call with that same person, and blocks from a page where
she is the host, reads "cancelled at no charge" and is charged for her own late booking.
And a question: "Report" and "Block" on a call's own page work for a person who has not yet
accepted the newest Payment Terms (on purpose, so that nobody is kept from blocking). Such a
person can now be charged by section 6.1a without having accepted it. Is the sentence in the
box enough, or must that block stay free until the terms are accepted? The Terms of Service, section 9.2, still say only that
calls still to come "end".

**Questions.**

1. Is a general sentence before the block enough for a charge of the full booked price, or
   must the box name the call and the amount, as the page does before a call is cancelled by
   hand?
2. A person may block because the other person frightened or harassed them. Is it lawful, and
   wise, to charge a late-cancellation charge in that case? The way out Connect offers is
   "Report", which blocks and costs nothing. Should the box say so?
3. Section 15 of the Payment Terms says a change never applies to a call a person had already
   asked for. The new rule is applied to every block from the day it is live, also for calls
   booked before. Must calls booked before that day keep the old rule (a block is free)?
4. Should section 9.2 of the Terms of Service say what a block's cancellations cost, or is the
   Payment Terms' section 6.1a enough?

## 89. Suggested hosts are switched off, and the documents still describe them (new, 17 December 2026; the founder's decision)

**What changed.** The founder switched "Suggested hosts" off for now, so that customers focus
on the hosts they already talk to (`SUGGESTIONS_ON = false` in `src/lib/suggestions/rules.ts`;
`plans/37-suggested-hosts.md`). Nobody is shown a suggested host or a "Suggested" video, on the
website or in the phone apps, and no new suggestions are made. The code is kept, and the
feature may come back by changing that one line. What was written down before the switch is
still deleted after 90 days; the hosts a person hid stay, as before.

**What the documents still say.** The Privacy Policy describes suggestions as something that
is made and used (sections 2.2, 3, "Steps taken without a person", 7 and 9). The Host Agreement
says how suggested hosts are chosen (section 12) and names "any place in search or suggestions"
among what is not promised. The Terms of Service say the same about how hosts are ordered
(section 22.8). None of these texts was changed.

**Question.**

1. Should the three documents keep describing a feature that is off but may come back, or must
   they be changed while it is off (and changed back when it returns)? A text that describes
   more than is done seems the safer side for privacy, but section 12 of the Host Agreement and
   section 22.8 of the Terms tell hosts and people in Europe how hosts are ordered, and a part
   of that order is not in use now.

## 90. Hosts write short text posts that everyone can read (new, plan 144, 17 December 2026; asked about by the founder, who answered the plan's questions that day; built so far: the part about reports that do not count, and parts 1 to 3 of the text posts, on the website, switched off)

**What is planned.** The founder asked whether hosts should be able to write text posts, as on
Twitter, and what to do about a host who posts "an inappropriate link" or says "inappropriate
things" (`plans/144-text-posts-by-hosts.md`). The plan, as it stands after the founder's
answers of 17 December 2026 (the founder left every point to Claude except the last one here):
a host who has passed the ID check writes plain text of up to 500 characters, at most 3 posts
in 24 hours. The post is shown on her page, which anyone on the internet can open without
signing in, and in the home feed of the people who follow her. (Changed on 18 December 2026,
the founder: her page still opens for anyone, but her posts are on it only for someone who is
signed in. Anyone can make a free account, so a post is not private.) No pictures, no replies. A post
with a web address in it, or with a word the message filter refuses, is not saved. Nobody at
Connect reads a post before it shows. Every post has "Report". When three different people
(with accounts at least 3 days old) have reported a post within 7 days it is hidden by itself, with no person
looking, until the founder decides "Restore" or "Take down". After a second post taken down
the host cannot post until the founder lets her again. She is told about a hidden or removed
post by one line on her own page, not by an email: for a removed post, "Removed by Connect: "
and a few words the founder types about which rule. She can object only by writing to support.
She can delete a post but not change it. The founder's own decision: a report about a post of
a host does not count toward the automatic pause of her whole account (section 9.3a of the
Terms; section 26 of this file): "I want to be more lenient. so report of the host's post
doesn't count." and, asked about videos, "video posts also doesn't count". That holds for a
text post and for one of her videos shown as a post (section 56). Reports about a call, a
request, her page or a message count as today. When this was decided text posts did not
exist, but reports about videos did, and until then they counted: that half is a change to
how Connect behaves now. It
is built (17 December 2026; the founder: "build it part by part carefully"), ahead of the text
posts. A report about one of her videos, or about a post of a project's diary, is left out of
the count. An open report about a video that counted before no longer counts; an account that
was paused already stays paused until the founder lifts it. Section 26's list of reports that
do not count has a line for it. The Terms were not changed (question 3). One thing was left as
it was: the ID mark of a deleted account is still kept while a report from someone who paid
for a call with that person is open (section 49, point 3), also when that report is about a
post.

**What is built of the text posts (parts 1 to 3 of four, 17 December 2026; switched off).**
On the website only. A host who has passed the ID check writes a post in a box on her own
page; it is checked before it is saved, as planned; it stands on her page among her videos;
she can delete it. The founder's switch "Hosts can write text posts" is off: nobody can post
and no text post is shown anywhere until the founder turns it on. The founder has the list of
the newest posts, "Take down" with the few words she reads, and "Restore"; each step is
written into the record of staff actions. Closing an account deletes its text posts at once.

With part 2: a signed-in person who is not the host has "Report" on each text post (since
17 December 2026 behind a small "…" at the post's top right). The
report keeps the post's words as they were, blocks nobody, and never counts toward the pause
of her account. Someone she blocked, or who blocked her, cannot report her post. When three
different people have an open report about a post, made within 7 days (the founder's own
number), it is hidden by itself; only a reporter
whose account is at least 3 days old, and neither paused nor closed, counts, and a report the
team has closed no longer counts. She then reads, on her own page only, "Not shown. Our team
is looking at this post." The founder decides "Restore" (reports never hide that post a
second time) or "Take down". A post she deletes while a report about it is open is kept, as
described under "What is kept"; the founder then presses "Take down" or "Let it go", which
deletes it. The second of her posts that is taken down stops her posting, by itself, until
the founder presses "Let her post again"; she reads "You cannot post at the moment, because
two of your posts were removed. Write to us if you think this is a mistake." with the support
address. Nothing else of hers changes. "Restore" on one of the two lets her post again.
The people who reported are not told what was decided: each reads the usual thank-you, and
the usual email when the founder closes the report. No email was added.

With part 3: on the website a host's text posts are shown in the home feed of the people who
follow her, among the videos, for 30 days, each with her photo, her name, her price and the
button to her page, and with "Report" behind the same "…". A post that is not shown to
everyone (hidden by reports, deleted by her, taken down) is not in anyone's feed, nor is any
post of a host who is paused, whose account is closed, whom the reader has stopped following,
or with whom there is a block either way. A home page that is open drops such a post within
about a minute, by itself. A host who may post also has the line she writes in on her own
home page, with the same checks before a post is saved. A video's "Report", and her own
"Hide", now stand behind the same "…" on the website; in the phone apps they are where they
were. The founder's switch is still off. The website is now whole, so the switch can be
turned on before the phone apps are done: people who use only the app would then see a
host's videos and not her text posts, could not report a text post, and a host could not
write one from the app.

Not built yet: the phone apps.

**What exists.** Private messages between a host and a customer, with the same word filter,
"Report" and "Block" (plan 49, plan 60). A host's YouTube videos shown as posts with their
titles (plan 103, section 56 of this file). The Terms of Service of 17 December 2026, section
10, "Things you post", already cover "what you write on your page": it stays hers (10.2), she
permits Connect to store it, check it "by machine and by people" and show it (10.3), she
promises it breaks neither the law nor the Community Rules (10.4), and Connect "may remove or
hide any content that we believe breaks these Terms or the law" (10.5). The Community Rules of
3 December 2026 say, under "What we do about it", that Connect may "remove or hide what they
posted", that "We tell the person which rule it is about, unless the law or someone's safety
prevents it", and that some steps are taken "by the Service itself, without a person", listed
in section 9.3a of the Terms, with "write to [SUPPORT EMAIL] and a person will look at it".
Nothing in either names posts by that word, a limit on web addresses, a stop of posting, or a
post that hides itself after reports.

**What is kept.** A post she deletes is deleted at once, with one exception: a post that has an
open report (made after the founder's last decision on that post) is taken out of everyone's
sight at once, hers too, but kept until the founder has looked,
and then either deleted or counted as taken down. As built, a post she deleted and the
founder then took down could be shown to everyone again by the founder's "Restore". A post the founder took down is kept, with
its words, so that it can be counted and shown to her, until her account is closed. A report
about a post keeps the post's words as they were on that day, as a report about a video keeps
its title, also after the post is deleted.

**Questions.**

1. Public text written by hosts is new for Connect. Does it change which duties Connect has for
   what its users publish, in the countries where hosts are: in the United States, in the United
   Kingdom (the Online Safety Act's duties for a service where users publish to each other), and
   in the EU (notice and action, a statement of reasons, a way to complain)?
2. The Community Rules promise "We tell the person which rule it is about". Does one line on
   her own page, "Removed by Connect: " with a few words from the founder, keep that promise,
   or must she be given the reason in a message or an email, and a way to object that is more
   than "write to us"? The line under a post hidden by reports says only "Our team is looking
   at this post": is that enough while nothing is decided?
3. A post hides itself after three reports, and her posting stops after two removals, both
   without a person deciding at that moment. Must both be added to the list of steps "taken by
   the Service itself" in section 9.3a of the Terms and in the Community Rules? Reports about
   a post, a text post or a video, do not count toward the pause of her whole account, while
   reports about a call, a request, her page or a message still do: must 9.3a say which
   reports count, or may Connect be milder than its text without changing it?
4. Does section 10 of the Terms, as it stands, cover a post (it names "what you write on your
   page") and Connect's removal of one, or must posts be named? What is certainly new and
   written nowhere: no web addresses, three posts a day, and that Connect may stop a host's
   posting. Which document should say it: the Host Agreement, the Terms, or the Community Rules?
5. How long may the words of a removed post, and the words kept with a report, be kept, and
   what must the Privacy Policy say about them? Section 10.3 of the Terms lets Connect keep
   "what was kept with a report". Does that also cover a post she pressed "Delete" on, which is
   kept out of sight until the founder has looked at its report? She is told "Our team still
   has to look at it."
6. A post can be read by anyone who is signed in (until 18 December 2026: by anyone, and found
   by search engines; anyone can still make a free account), and a host may write about another
   person, for example a customer, by name. Should the Community Rules forbid writing about the
   people she has calls with, and is anything else needed?
7. A host may advertise in a post (a brand, her own goods). Should the rules say that marking
   an advertisement as one is her duty?
8. For the phone stores: is the mild word filter (ordinary swearing and words like "porn" go
   through, English only) together with "Report", "Block" and the founder's "Take down" enough
   as the filtering Apple's rule 1.2 and Google's policy ask for, now that the text is public?
   The notes written for Apple's reviewer said "There are no public posts". With part 4 (the
   phone apps show text posts, 18 December 2026) they now describe the posts, the filter,
   "Report" on every post, the hide after three reports, and "Block"
   (`plans/60-message-word-filter.md`). They have not been sent to Apple; the question
   above stands.
9. If a post holds something that the law says must be reported or preserved (a threat, or
   words about the abuse of a child), does keeping the removed post's line meet that, and who
   must be told?
10. Not planned, only if it is built later: an outside service (the one that checks project
    pictures today) would read every post before it shows. A host's words would then leave
    Connect. What would the Privacy Policy have to say, and is a contract with that company
    needed?

## 91. Booked calls are put into people's own calendars (new, plan 145, 17 December 2026; asked for by the founder; the first way, in the emails, is built and not sent to anyone real yet; the "Add to calendar" button is built too; "Connect Google Calendar" is built and switched off; Outlook and iCloud are a plan)

**What is built (17 December 2026).** The first way below, "In the emails", with the switch
on the Account page and the two short emails of question 10. No such email has gone to a real
person: the checks read the emails where they are written and send none. The button "Add to
calendar" on a call's page is built as well (17 December 2026), on the website and in the
phone apps; what it does is under "The button" below, with questions 13 and 14. **"Connect Google
Calendar" is built too (17 December 2026), and switched off:** nobody can connect until the
founder switches it on, or names a few test people. It has never been tried with a real
Google account. What it does is under "What Connect keeps for a connected calendar" below,
with questions 15 to 19; the draft of the privacy text for it is
`docs/legal/connect-google-calendar-proposed-wording.md`, and the live privacy page is not
changed. Outlook and iCloud are a plan only. Two more points were decided by the
founder that day, after the plan was written, and are marked below: the phone apps write
nothing into a phone's calendar (so question 7 falls away), and connecting a calendar is to
be offered inside the phone app too.

**What is planned.** When a call is booked, it is also put into the calendar each of the two
people already uses (Google Calendar, Outlook, Apple's Calendar), and the entry is moved or
removed when the call is. The founder asked for three ways, all of them
(`plans/145-calls-in-your-own-calendar/00-overview.md`):

- **In the emails.** The emails Connect already sends about a booked, moved or cancelled call
  carry a small calendar file. Google Calendar and Outlook read it and add the call by
  themselves, without the person pressing anything (tried with real mailboxes on 17 December
  2026). A button "Add to calendar" on the call's page is the fallback for a person whose
  calendar the emails did not reach ("The button" below).
- **In the phone apps: not built** (the founder, 17 December 2026). What was considered: after
  asking once, the app writes each booked call into the phone's own calendar. The founder was
  shown that an iPhone app with the narrow permission cannot move an entry it added, only add
  a second one beside it, and chose Connect's server as the only writer of a calendar entry
  ("so just use writer 1, our server to do it instead of the phone app?"). The apps ask the
  phone for no calendar permission. Someone who only ever uses the phone app still gets every
  call in their calendar, by the email or by a connected calendar. A call's screen in the app
  gets the same "Add to calendar" button as the website.
- **A connected calendar.** A person presses "Connect Google Calendar" or "Connect Outlook",
  allows it on Google's or Microsoft's own screen, and from then on Connect writes, moves and
  removes the entries itself. The same button is to be offered inside the phone app, where it
  opens Google's or Microsoft's own page in the phone's browser (the founder, 17 December
  2026: a person should not have to leave the app for the website; not tried yet). For
  Apple's iCloud, Apple's page says a person can allow
  "supported third-party apps" with their Apple Account; how a service like Connect becomes
  one is not known. So the founder chose another way for iCloud, a private web address that
  Apple's Calendar fetches by itself (question 6 below).

**What the founder decided on 17 December 2026, and what is still open.** Each of the five
decisions was the builder's recommendation, and a second reviewer (Astra), asked without being
told the recommendations, chose the same on its own.

- **Google: a calendar of Connect's own.** Connect asks Google only for the permission to make
  one calendar, named "Creator Blvd", in the person's Google Calendar and to write there. It
  cannot see or touch anything else there. This stands on one try, that such a calendar shows
  by itself on a real iPhone and a real Android phone; if it often does not, the question goes
  back to the founder.
- **Google's check.** The feature is built, tried with a few named test people, and switched
  on for everybody only after Google's yes. If Google Cloud shows that this narrow permission
  needs no check, it is switched on sooner.
- **Outlook: private accounts first.** An account from an employer or a school may be refused
  by its organisation, and the page says so. Microsoft's publisher verification is done when
  there is a company.
- **iCloud: "Subscribe in Apple Calendar",** the private web address, after one real try on an
  iPhone. Not the special password. Before it is built, the builder finds out whether Apple's
  way for "supported third-party apps" is open to an app like Connect; if it is, and limited
  to the calendar, this part is planned again around it.
- **The Privacy Policy gets a new draft for this,** and the lawyer's look comes before Google
  is asked.
- **Nothing is still open.** What the iPhone app may do in the phone's calendar was the last
  question; the founder's answer is that the apps do not write there at all (question 7,
  which falls away).

**What an entry holds.** The words "Call with Maya Lopez (Creator Blvd)", the start and the
end, the web address of the call's page, and one sentence saying that the call is moved or
cancelled on Connect. The other person's email address is never in it; each of the two gets an
entry of their own. Nothing about money, and nothing of the note a customer wrote.

**The button (built, 17 December 2026).** The page of a booked call that has not started has
one button, "Add to calendar", with three choices and no sentence beside them. It is on the
website and on the call's screen in the phone apps.

- *"Google Calendar" and "Outlook"* open Google's or Microsoft's own "new event" page in the
  person's browser, with the call filled in. The title ("Call with Maya Lopez (Creator
  Blvd)", so the other person's name), the start and the end, the one sentence and the web
  address of the call's page are in the address of that page. They go to Google or
  Microsoft from the person's own browser when they press, and not before. Connect's
  server sends nothing to either company, and learns nothing of what the person does there.
- *"Apple Calendar or another (file)"* downloads a small calendar file with the same words.
  Unlike the file in the emails it is no invitation: it names no sender and no guest, and
  holds no email address at all.
- The entry the button made is not moved or removed when the call is (question 11).
- In the phone apps the app itself adds nothing to the phone's calendar. The two links
  open in the phone's browser sheet. For the file, the app opens the phone's own browser
  at an address on Connect's site that carries a key (question 14).
- Connect keeps nothing about the button: not that it was pressed, not which choice.

**What Connect keeps for the email way (built).** The calendar file is kept with its email,
in the same record: it holds the address the email went to, that person's name, the other
person's name, the time and the web address of the call's page. It is emptied when the
email's text is: two years after the email went, or when a deleted account's details are
removed. One new yes/no is kept on a person: whether their emails carry such files.

**What Connect keeps for a connected calendar (built for Google, 17 December 2026).** Which
service it is; the number of the calendar Connect made and writes into; a lasting key from
Google, kept locked (it cannot be read without a secret that is not in the database); when
the person connected and, if Google stopped taking the key, since when; and, for each call,
the number of the entry it wrote, the start it wrote and when Google said the entry is
there. Not the address of the person's
Google account: Connect does not ask for it, and does not learn it. All of it is deleted when
the person unlinks and when their account is wiped. Connect reads nothing from anybody's
calendar, and asks Google for one permission only: to make a calendar of its own in the
person's Google Calendar and write there. For a try at connecting that was started in the
phone app, Connect also keeps a small record: who started it, when, until when it counted,
whether somebody came back from Google with it, and what it came to. These records are
deleted when the account is wiped, and not before (question 18).

**What "Unlink" does not do.** Connect deletes its copy of the key and removes the coming
entries, but it does not ask Google to cancel the key. Google's page says that cancelling
"removes all OAuth 2.0 scopes previously granted to a project", and signing in with Google
and "Connect your YouTube" use the same project. So Connect stays in the person's Google
account's list of apps with access until they remove it there, although Connect holds no key
any more. This is the same as for YouTube (section 57, question 4).

**What is not planned:** reading calendars, free times taken from them, changing a booking
because of anything done in a calendar.

The questions:

1. **A call appears in someone's calendar without their asking.** With the setting the test
   mailbox had, which as far as the builder knows is the one Google starts everybody with, an
   invitation in an email is added to the calendar by itself. This is on for everybody from
   the first day, with a switch on the Account page to stop it (the founder's decision of 17
   December 2026: it should run by itself, with nothing to click). Is a switch that starts on
   enough, or must a person be asked first? Does the answer
   differ for people in the United Kingdom and the European Union? Do the Terms or the Privacy
   Policy have to say it?

2. **The other person's name goes to a company the other person did not choose.** When Maya
   connects her Google Calendar, an entry "Call with Tom Baker" is written into Google's
   service: Tom's name and the time of his call go to Google because of Maya's choice, not
   his. The same happens today, in a smaller way, when an email naming Tom is sent to Maya's
   mailbox. Does the Privacy Policy have to tell customers that a host may keep her calls in
   an outside calendar, and hosts the same about customers? Is that enough for people in
   Europe, or does it need more?

3. **A calendar is often seen by others.** A work calendar can be seen by colleagues or by the
   employer; a family may share one. An entry that names a creator, or a customer, would be
   seen there. Should the page that offers the feature say so? Should the entry leave the
   name out? (The builder's choice is to name the person, as the emails' subject lines do.)

4. **Google's rules for apps that use calendar data.** Google's "API Services User Data
   Policy" asks that the privacy page says how the app "accesses, uses, stores, and/or shares
   Google user data", that the page is on the app's own domain and linked from its home page,
   and that what the app does stays within what the page says. Its "Limited Use" rules (use
   only for the feature the person sees; no passing on; no advertising; no person reading the
   data) apply to permissions Google marks as sensitive. Google checks this before the app may
   be used by more than 100 people. Please read the Privacy Policy against these rules before
   the founder asks Google for the check. (The founder decided on 17 December 2026: a new
   draft of the Privacy Policy is written for this, Google is asked only after the lawyer's
   look, and the feature is switched on for everybody only after Google's yes.) Two things may
   stand in the way: every legal
   document is still marked "Draft. Not in force yet", and the app is shown as "Creator Blvd"
   while the documents say "Connect" (section 63). Can Google be asked while that is so?

5. **Microsoft's permission says more than Connect does.** Microsoft has one permission that
   lets an app add a calendar entry, and its screen reads "Have full access to user
   calendars". Connect would only add, move and remove its own entries. Is a plain sentence
   beside the button and in the Privacy Policy ("we add your calls and look at nothing else")
   enough, given that the permission would allow more? Microsoft also has terms of its own for
   apps that use its sign-in, which the publisher must accept; they need a reading, and
   Microsoft's "publisher verification" needs a company, which does not exist yet. (The
   founder decided on 17 December 2026: private accounts first; the page says that an account
   from an employer or a school may be refused; the verification is done when there is a
   company.)

6. **Apple's iCloud: three ways, with different risks. The founder chose the first on 17
   December 2026.**
   - *A private web address* that lists a person's booked calls, the coming ones and those of
     the last 12 months, which Apple's Calendar fetches by itself (the founder's decision, on
     the builder's recommendation, after one real try on an iPhone). Anyone who has the
     address can read the call times and the names. It is long, shown to the person only, and
     ended by "Unlink"; the subscription itself stays in Apple's Calendar until the person
     removes it there. Is that an acceptable way to hand out this information, and what must
     the page say?
   - *A special password* the person makes at Apple and gives to Connect (what Calendly did,
     and stopped offering to new people in 2024). Apple's page says apps ask for this sign-in
     "so that the app can access information like mail, contacts, and calendars that you
     store in iCloud"; as far as the builder knows such a password cannot be limited to the
     calendar. The founder did not choose this way. The question stays, in case it ever comes
     back: what would Connect owe a person whose password it keeps, and what would it have to
     tell them?
   - *Neither.* Not chosen.

   One thing can still change this. Before anything is built, the builder finds out whether
   Apple's way for "supported third-party apps" is open to an app like Connect. If it is, and
   limited to the calendar, Connect would hold a permission from Apple as it does from Google,
   and this question would be written again.

7. **The phone's calendar permission: this question falls away** (the founder, 17 December
   2026). The phone apps write nothing into a phone's calendar and ask the phone for no
   calendar permission, on an iPhone or on Android. So the Privacy Policy and the store pages
   have no calendar permission to name, and no sentence of the app's has to explain one. What
   follows is kept as the record of what was considered, and needs no answer. Three choices
   were before the founder for the iPhone. *Add only:* the app asks for permission to add
   entries only, with a sentence of its own ("Creator Blvd adds your booked calls to your
   calendar. It cannot see what else is in it."). It then cannot move or remove what it
   added. *Full access:* the app can move and remove its own entries, but the iPhone's
   permission would let it read the whole calendar, although it would touch only the entries
   it made. *Later:* the phone apps' own way is built last, after the connected calendars, and
   it is decided then whether it is still needed (the builder's last recommendation; the second
   reviewer would have left the phones' automatic writing out). On Android the phone has
   one permission for the whole calendar, and the app would hold it while reading only the
   list of the person's calendars. Do the Privacy Policy and the store pages have to name the
   calendar among what the app uses, and is the Android wording honest enough? If the founder
   chooses full access on the iPhone, the permission again says more than Connect does, as in
   question 5: what would the app's sentence have to say then?

8. **Naming the services.** The Privacy Policy lists the outside companies Connect works with
   (section 4.3, "Companies that work for us"). Google (calendar), Microsoft (calendar) and
   Apple (iCloud; no longer the phone's calendar, see question 7) would be new there, each receiving the call's time
   and the other person's name. Which of them is a company Connect "shares" with, and which is
   only the person's own tool? A new version of the Privacy Policy is needed either way (the
   founder said yes to a new draft on 17 December 2026); does it have to be accepted again by
   everybody?

9. **An answer to an invitation changes nothing.** Gmail and Outlook show "Yes / No" or
   "Accept / Decline" on an invitation. Connect reads no answer: pressing "Decline", or
   deleting the entry, cancels nothing and refunds nothing. The entry says "To move or cancel
   this call, open it on Creator Blvd." Is that sentence enough, or do the Terms need to say
   that a calendar entry is only a copy and that the call's page is what counts? Could a
   customer who pressed "Decline" in his calendar, and was then charged for a late
   cancellation or a missed call, argue that he had cancelled? One more point from the build:
   the file asks for no answer, and names as its sender the mailbox Connect's emails come
   from. A mail service may still send an answer there when someone presses "Yes" or "No":
   Google's does (tried on 17 December 2026: pressing "Yes" sent "Accepted: Call with ..."
   to that mailbox, which is also the support mailbox). Nobody reads such an answer
   for the booking, and nothing acts on it. Does an answer that sits unread in that mailbox
   change anything about the question above?

10. **Two new emails (decided by the founder on 17 December 2026).** One to a host after she
    accepts a request, sent only when her calendar can be reached no other way: she has not
    connected a calendar and her switch is on. One to a person who
    cancels their own call, customer or host, sent only when the invitation for that very
    call was emailed to them. Each is there only to carry the calendar entry. Once a calendar
    can be connected, the host's email also says in one line that connecting a calendar on
    the Account page stops these emails (the builder's addition, not the founder's). Both are
    about the person's own call and stop with the switch of question 1. Are they service
    emails that need no separate consent, like the other emails about a call (section 5)?
    One case to know of (the builder's choice, built): a customer who blocks a host cancels
    his calls with her as his own cancellations (section 88), so he gets this short email
    too, "Cancelled: your call with Maya Lopez, ...", for a call with the person he has just
    blocked. It is there so that his calendar does not keep that call.

11. **A calendar entry can be wrong.** The button's file is not moved when a call is moved.
    (The phone apps no longer write entries of their own, so the two cases that stood here
    about a phone's entry fall away: question 7.) Apple may fetch a subscribed calendar late.
    Someone who switches the calendar invitations off keeps the entries that earlier emails
    put into their calendar: no later email moves them or takes them out. A person
    could miss a call because their calendar showed the old time, and a customer who misses a
    booked call can be charged for it. The pages say plainly what each way can and cannot do.
    Should the Terms say that the time on Connect is the one that counts?

12. **After "Unlink", Connect stays listed at Google.** See "What 'Unlink' does not do" above.
    Should the page tell the person this, and where they can remove Connect in their Google
    account, given that removing it there also ends "Sign in with Google" and a connected
    YouTube channel?

13. **The two links hand the call to Google or Microsoft (built, 17 December 2026).** When a
    person presses "Google Calendar" or "Outlook" under "Add to calendar", their own browser
    opens that company's page with the call's title (which names the other person), its
    time and the web address of the call's page. Connect's server sends nothing; the person
    chooses it, press by press, and can then still decide not to save. Is this the person's
    own use of their own calendar, or does Connect "share" the other person's name with
    Google or Microsoft by building the link? Does the Privacy Policy have to say so, and
    is the button's name enough on the page, or must a line there say that the call's
    details go to that company? (The founder wants no explaining text on screens; the
    builder put none.) It is the same kind of point as question 2, in a smaller way: here
    nothing is kept by Connect and nothing runs by itself.

14. **The file for the phone app is fetched with a key, not a sign-in (built, 17 December
    2026).** A phone takes a calendar file only from its browser, and the phone's browser
    is not signed in to Connect. So the app is given the file's web address with a key in
    it, and opens that address in the browser. The key opens one file (the other person's
    name, the call's time, the address of the call's page) for one person of that call, for
    5 minutes; nothing is saved for it, and it opens nothing else. Anybody who got hold of
    that address within those minutes could fetch that file. The address can stay in the
    browser's history on that phone and in the records Connect's hosting company keeps of
    requests; after the 5 minutes it opens nothing. Is that an acceptable way to hand a
    person their own entry, and does the Privacy Policy have to mention it?

15. **The privacy page is the only place that explains the calendar button (built, 17
    December 2026).** The founder wants no explaining text on screens. So the Account page
    shows the button "Connect Google Calendar" and nothing under it; the plan's sentence
    ("Creator Blvd adds your booked calls to a calendar of its own in your Google Calendar.
    It cannot see anything else there.") is on no screen. After the button comes Google's own
    screen, with Google's words for the permission ("Make secondary Google calendars, and
    see, create, change, and delete events on them"), and the person allows it there. Is
    Google's screen, with the privacy page behind it, enough for a person to know what they
    allow? Or must a line stand beside the button, or a link to the privacy page? The draft
    wording is in `docs/legal/connect-google-calendar-proposed-wording.md`; please read it
    against Google's rules of question 4 before the founder asks Google.

16. **Nobody is told when a connection stops working.** If the person takes the permission
    away at Google, or Google ends the key, Connect notices at the next call it has to
    write. It then says so on the Account page ("Your Google Calendar is no longer
    connected.", with "Connect again") and sends no email about it (a new email needs the
    founder's yes). From that moment the person's emails carry calendar files again. One
    call can fall in between: booked while Connect still believed the calendar was
    connected, so its email carried no file, and then not written because the key was
    refused. Its page shows "Add to calendar" again, and nothing else tells the person. They
    could miss that call, and a customer who misses a booked call can be charged for it. Is
    the line on the Account page enough, or does the person have to be told at once? (It is
    the same kind of point as question 11.)

17. **A key Google no longer takes is still kept.** After the moment of question 16, Connect
    keeps the locked key, although it opens nothing any more, until the person connects
    again or unlinks. The Account page in that state offers "Connect again" and no "Unlink"
    (the founder named what that state shows). Should such a key be deleted by itself, at
    once or after some time? And if Connect's own calendar is gone at Google (the person
    deleted it there), Connect treats that the same way: is that right, or should it count
    as "Unlink", with everything deleted?

18. **Connecting from inside the phone app: who a try belongs to, and a link passed on.**
    The phone opens Google's page in its browser sheet, which has no sign-in of Connect's.
    So Connect writes the try down when the signed-in app starts it, and the try says who it
    is for; the random value Google hands back counts once, for ten minutes. Two points:
    - *A link passed on.* If the person who started hands Google's page to somebody else, and
      that somebody allows it with their own Google account, the starter's booked calls are
      written into the other person's calendar: the times, and the names of the people the
      starter has calls with. The starter did it themselves, and the other person pressed
      "Allow" on Google's screen; but the people named did not choose it. Does anything have
      to be said or done about this? (It is close to question 2: a name goes to a place its
      owner did not choose.)
    - *The records of tries* are kept until the account is wiped; nothing removes an old one
      sooner. They hold no key and no value, only who tried, when, and what it came to.
      Should they be removed after some time, and does the Privacy Policy have to name them?

19. **What "Unlink" leaves behind at Google (built).** "Unlink" removes the entries of coming
    calls and deletes Connect's copy of the key. It leaves, in the person's Google Calendar,
    the calendar named "Creator Blvd" with the entries of calls that are over, which name
    the other people of those calls. If Google does not answer at that moment, the coming
    entries stay there too, and Connect can no longer remove them, having deleted its key.
    Someone who connects a second time gets a second calendar of the same name. And Connect
    stays on Google's list of apps with access (question 12). The founder wants no sentence
    about any of this on a screen; the draft of the privacy text says it. Is that enough,
    and should a person who deletes their account be told that the calendar stays at Google?
20. **"Connect Outlook": a wider permission than Google's (built and switched off, 17
    December 2026).** Microsoft has no permission for "only the entries this app made". The
    one that lets an app add an event, `Calendars.ReadWrite`, would also let it read, change
    and delete everything in the person's calendars, and Microsoft's own screen says so to
    the person. Connect uses it to add, move and remove its own events and for nothing else;
    no part of the code reads a calendar. The events go into the person's main calendar,
    not into one of our own. The founder wants no sentence about this on the Account page.
    Is Microsoft's screen, with the privacy text
    (`docs/legal/connect-google-calendar-proposed-wording.md`, "Outlook"), enough, and must
    the privacy text promise, in so many words, that nothing else is read or changed?
21. **An event Connect can no longer remove (Outlook).** If Microsoft's answer to "add this
    event" gets lost and Microsoft then answers the repeated request with "this exists
    already" and no number, Connect knows the event is there and cannot move or remove it:
    after a cancellation it stays in the person's calendar. Whether Microsoft ever answers so
    is not known yet. Should the privacy text or the terms say that an entry in a person's
    own calendar can, in rare cases, be out of date, and that the call's page is what counts?
22. **Microsoft's key is replaced at every use, and used once a month for a person with no
    calls,** so that the connection does not run out after 90 days. That is a request to
    Microsoft in the person's name with nothing to write. Does the privacy text need to say
    so?

23. **"Subscribe in Apple Calendar": a private web address (built and switched off, 17
    December 2026).** This is the first way of question 6, as built
    (`plans/145-calls-in-your-own-calendar/05-icloud.md`, "As built"). A person presses the
    button; their Calendar app is handed a web address made for them alone; the Calendar
    fetches the person's list of booked calls from it from time to time. Whoever has the
    address can read the times of that person's calls, the coming ones and those of the last
    12 months, and the names of the people they talk to. Nothing about money and nobody's
    email address is on the list. The address is long and random; Connect keeps only a
    fingerprint of it, never the address; it is left out of the website's own log; "Unlink",
    or connecting Google or Outlook, ends it for good. Three things to know: (a) if the
    person keeps the subscription in iCloud, Apple's own servers hold the address and fetch
    the list; (b) the service that hosts the website may record the addresses of requests
    in a log of its own, which Connect does not control (not checked); (c) on an iPhone the
    address travels over the safe web only (tried); on a Mac this was not tried. Is this an
    acceptable way to hand out the list, and what must the Privacy Policy say? A draft is in
    `docs/legal/connect-google-calendar-proposed-wording.md`, part "Apple Calendar".

24. **Connect notes when Apple's Calendar last fetched a person's list,** and nothing else
    about the fetch (no address of the device). It is used for one thing: after 14 days
    without a fetch the Account page says the calendar is no longer connected, and the
    person's emails carry the calendar file again (unless they switched those invitations
    off on their Account page). Does the Privacy Policy need to name this?

25. **After "Unlink" the subscription stays in Apple's Calendar** until the person removes it
    there, with the calls it last fetched. Connect cannot remove it. The page says once,
    after "Unlink": "Now remove "Creator Blvd" in Apple's Calendar too." Is one sentence at
    that moment enough? And a call that is cancelled leaves the list, and so the calendar,
    only at Apple's next fetch, which Apple times: a person could see a cancelled call in
    their calendar for a while (question 11 has the same point for a moved call).

## 92. A host offers up to three call lengths and types them (new, plan 146, 18 December 2026; the founder's decision)

**What changed.** A host used to choose a shortest and a longest call, and a customer could book
any step of 5 minutes between the two. Now a host offers one, two or three lengths, each a whole
number of minutes from 5 to 360 that she types (16 minutes is allowed), and a customer picks one
of them. The price of a call still follows its length at her price for 15 minutes, rounded to the
nearest cent, and it stands beside each length where she sets them and where the customer picks.

1. **A sentence about Stripe's fixed amount left one screen.** Where a host set her lengths she
   read: "Stripe's part of the fee includes 30 cents for each paid call, whatever its length, so
   on a short call at a low price it takes a larger part. The same 30 cents is taken again each
   time paid time is added during a call." That paragraph is gone (the founder wants no
   explaining text on screens). The fee, with its fixed amount, is still said where she sets her
   price and in the Payment Terms. Is it enough that it is said there?

2. **Odd lengths and odd cents.** A 16-minute call at $25.00 per 15 minutes is $26.67. The
   documents say a call's price follows its length at the host's price per 15 minutes; they do
   not say "to the nearest cent". Should they?

3. **The grey sentences on the host's calendar page are gone or shorter** (the founder, the same
   day: no descriptions that are not needed). Removed: "Changing this moves your future open
   times. Calls already booked do not move." (time zone); "How close to its start a time can
   still be asked for. You answer a request within 24 hours, and no later than 5 minutes before
   the start." (the heading is now "How soon before a call it can be booked"); "With a short
   break, your next customer may already be waiting in their room while you finish. Their
   waiting is never counted."; the sentences under "Time off" and "Taken by your own bookings".
   Shortened: under "A time for one person" she now reads "Keep a time for a past customer. They
   can book it without waiting for your answer." Before, it also said "by keeping it you have
   already said yes", "They pay your usual price" and that a kept time must start at least 10
   minutes from now. The rules themselves did not change. (25 December 2026, the founder: that
   last sentence is removed too, and the heading is now "A time set aside for one person". No
   sentence stands under the heading, on the page or in the apps.) Does a host have to be told any of
   this on the screen where she sets it, or is the Host Agreement enough?


## 93. A customer asks to be told when a host has a time open (new, plan 149, 19 December 2026; asked for by the founder; built the same day, not online yet)

Bob wants to talk to Maya on a weekday evening, and her evenings are all booked. On her page he
marks the hours of the week that suit him. When a time opens inside those hours (a call is
cancelled or moved, or she adds hours), Bob gets a notification on his phone ("A time you asked
about has opened.", no name), a message from Creator Blvd inside the app, and an email "Maya has
a time open: Wed, Jan 6, 2:00 PM". Nothing
is kept for him: he asks for the call as anyone does. It ends when he books a call with her or
stops it; there is no time limit (the founder's decision). At most one message about one host
in 24 hours. Maya sees how many people wait for which hours, never who. The plan is
`plans/149-tell-me-when-a-time-opens.md`.

Questions:

1. **Is this email an advertisement in law, although Bob asked for it himself, for this one
   host and these hours?** If so it needs the sender's postal address and a way to stop, like
   the emails to followers in section 5, and there is no registered company and no address yet.
   The plan takes the careful reading: no email is written until an address
   exists, while the phone notification and the message inside the app go out. Every email has
   one link that stops it.
2. **The UK and Europe:** is Bob's own marking of the hours, on that host's page, enough consent
   for the email and for the notification on his phone? Is anything more needed, such as a
   sentence at the box or a separate tick? (The founder's rule is no explaining text on screens,
   so the box has none.)
3. **No end date.** Bob may be emailed for months if the host is always full and he never books
   or stops it, at most once a day. Is a limit needed, or a regular "do you still want this"?
4. **What is kept:** the hours he marked, his time zone, the call length and the times he was
   already told about, for as long as he waits; deleted when it ends. Must the Privacy Policy
   name this on its own, and does the host seeing "3 people are waiting" for an hour count as
   sharing Bob's data with her when the number is 1? (The numbers count everyone who waits,
   also a person she has blocked, so that blocking someone cannot show her which hours were his.)
5. **The emails to followers ("Maya is available now") stay switched off by the founder's own
   decision of 19 December 2026**, whatever the answer to section 5. The new email gets a
   postal-address setting of its own, so that setting it does not switch the follower emails on.
6. **The Privacy Policy draft of 19 December 2026 now names this** (sections 2.2, 3, 4.1, 7 and
   9.1, written with part 1 of the build). It gives "your consent, given for each host by
   marking the hours" as the ground for telling Bob, and "legitimate interest" for showing the
   host the numbers. Are those the right grounds? The setting that holds the postal address is
   `TIME_OPENS_EMAILS_ADDRESS`; it is empty, so no such email has been sent.

## 94. A call now with no tick box, and its card is saved (new, plan 151 part 5, 19 December 2026; asked for by the founder; the website and the phone apps are built)

Sam sees "Available now" on Leo's page and presses "Call now". Until now he came to a page of
its own with eight points, ticked a box beside a long paragraph about his card, and typed the
card on a second page. That card was kept for the one call and deleted after it. The founder,
looking at that page on 19 December 2026: "Do you see the amount of text we have here? it
scares people off", and: no tick box, "just like Amazon" (decided for booked calls on
14 December, section 76).

Now the box under "Available now" opens in place. In view are the price ("$40.00 per 15 minutes
($2.67 a minute). You pay for the minutes you talk."), the line "Nothing is charged now. Your
card is charged after the call.", his card (a saved card by its name, or the card field with
"Your card is saved for your next calls."), and the button "Call now". Closed, one press away:
"Full details" (the eight points) and "Card terms" (the permission, below). There is no tick
box. Pressing "Call now" is the agreement; the version of the words and the moment are recorded
with the request, as the tick was. The plan is `plans/151-call-now-starts-at-accept.md`, part 5.

The words under "Card terms", for a card typed now (`payAfterCardTermsMore` in
`src/lib/booking/now-words.ts`, wording version `2026-12-pay-after-c`):

> By pressing "Call now" you allow Creator Blvd to save this card for your future calls and to
> charge it $2.67 a minute ($40.00 per 15 minutes) for the time you and the host are both in
> the call. Nothing is held on it when you ask or when the host accepts. The call has no fixed
> length. During the call your bank is asked, without asking you again, to hold the price of
> each part of the call (the first 15 minutes, then each further hour). After the call your
> card is charged for the time you were both in it, also for a part your bank was not asked
> about during the call. If a payment does not go through, you owe that amount, and you cannot
> ask for or book a new call until it is paid. You can remove the card at any time under "Your
> cards" in your account. Where you have a 14-day right to cancel (United Kingdom and Europe),
> you ask for this call to take place right away, also within those 14 days, and know that the
> right ends once the call has taken place.

For a saved card it begins 'By pressing "Call now" you allow Creator Blvd to charge your Visa
ending 4242 $2.67 a minute…' and does not speak of saving.

Questions:

1. **Is a press on "Call now", with these words one press away and not in view, enough
   permission to charge a card later for an amount that is not known when he presses?** The
   call has no length; the price by the minute is in view. This is the question of section 76
   (questions 8 to 14) for the one case where no total can be named. A booked call's box shows
   its total; this box cannot.
2. **Should the sentence that begins 'By pressing "Call now" you allow…' stand in view above
   the button**, and not under "Card terms"? It was proposed in view first; it went under
   "Card terms" because the founder asked for that in the booked call's box (14 December 2026)
   and wants as little text as possible. Astra, the second reader, called the folded sentence
   "slightly weaker" here than for a booked call, because the amount is open; the line "Your
   card is charged after the call." was added in view for that reason.
3. **The 14-day right to cancel (United Kingdom and Europe).** The sentence by which Sam asks
   for the call to take place at once was part of the tick. It is now under "Card terms". Is
   that an "express request" in law, or does it need a tick or a line in view for customers in
   those countries? The app knows a host's country, not a customer's. Not built: a tick box
   for those countries (as in section 76).
4. **A card typed for a call now is saved in the account**, where until now it was deleted
   after the call. Sam reads "Your card is saved for your next calls." under the card field
   before he presses. The Payment Terms draft of 19 December 2026 (section 2.2) says so. Is
   one line in view enough for keeping a card, as section 76 asks for a booked call?
5. **A saved card is checked with the bank each time he asks for a call now**, with nothing
   typed (a card set-up at Stripe that takes no money). His bank may ask him to approve it in
   its own window. Does this check need to be named anywhere beyond "your bank is asked
   whether the card is good" (Payment Terms, 2.2 and 4a.2)?
6. **A prepaid card that is refused for a call now is saved all the same**, because he was
   told so when he pressed, and it can pay for a booked call. Is that right, or should a card
   that is refused not be kept?
7. **A phone app that is not updated still shows a tick box.** The server sends it new words
   for that box (`payAfterCardTickWords`): they say the card is saved, or, for an account that
   already has 5 cards, that it is kept for this call only. The website's words and the
   "saved" tick words share one wording version (`2026-12-pay-after-c`); the "this call only"
   words have their own (`2026-12-pay-after-c-once`), and a card typed under them is deleted
   after the call, also when a place in his cards has become free meanwhile. Is one version
   for the website's words and the app's tick words a problem for showing later what a person
   agreed to?
8. **Requests made before this change** carry the version `2026-12-pay-after-b` (a ticked box,
   the card for that call only) and are treated as they were told: the card is deleted after
   the call.

**The phone apps (part 5b, 19 December 2026).** An updated app shows the same box as the
website: the same line in view, the same words under "Card terms" (wording version
`2026-12-pay-after-c`), no tick box, and the press of "Call now" recorded as the agreement.
The questions above are the same for it. One difference: with five saved cards and none that
can pay for a call now, the app falls back to the older screen with a tick box, where the card
is for this call only (`2026-12-pay-after-c-once`, question 7).

## 95. A call now starts the moment the host accepts, and cannot be cancelled after that (new, plan 151 part 1, 19 December 2026; follows from the founder's rule that a call now works like a phone call; built)

Sam presses "Call now" on Leo's page. Leo's screen rings. Until now, when Leo pressed
"Accept", the call was set to start one minute later, and in that minute Sam could still
cancel for free. The founder on 19 December 2026: a call now must work like a phone call,
"as soon as the other person accepts, both people would be talking".

Now the call starts at the moment Leo accepts. There is no minute, so there is no time after
his yes in which Sam can cancel. Sam can take his request back for free for as long as Leo
has not answered (up to 2 minutes). After Leo's yes Sam can end the call at any time, and he
pays only for the time he and Leo were both in the call, counted to the second; if he never
enters it, or ends it before Leo is in it, he pays nothing. (A host who does not charge: the
same, with nothing to pay.)

What Sam reads before he asks, one press away under "Full details": "When they accept, the
call starts at once. Keep this tab open: it takes you to the call." and "You can cancel the
request for free until it is accepted. After that you can end the call at any time."

The Payment terms, section 4a.2 (the draft of 19 December 2026, changed before anyone was
shown it): "You can take the request back for free until it is accepted. **The call starts
the moment the host accepts**, as a phone call does when it is answered, so there is no time
after that in which it can be cancelled. You can end the call at any time, and you pay only
for the time you and the host were both in it (section 4a.4)."

The founder was told of this point (the free cancelling goes with the minute) before saying
to build it, and did not speak to it separately.

Questions for the lawyer:

1. **Is it fair, and clear enough, that a call now cannot be cancelled once the host has
   accepted**, when the customer pays only for time both are in the call and can end it at
   any moment? Is "one press away" enough for this sentence, or must it stand in view?
2. **The 14-day right to cancel (United Kingdom and Europe).** The service now begins at the
   host's yes, not a minute after it. Does that change anything in the answer to section 94,
   question 3 (asking for the service to begin at once)?
3. **Her yes may come up to 2 minutes after he asked.** He may have put the phone down. He
   pays nothing for time he is not in the call. Is anything more needed?

## 96. In a call now the camera and the microphone switch on without a second press (new, plan 151 parts 2 and 3, 19 December 2026; the founder's rule that a call now works like a phone call; built on the website and in the phone apps)

Until now everyone came to a check screen before a call, saw their own picture and pressed
"Join call". For a call now that is gone, on the founder's word of 19 December 2026 ("as soon
as the other person accepts, both people would be talking like facetime").

Leo presses "Accept and start" on a ringing request and is in the call, camera and
microphone on. Sam pressed "Call now" up to 2 minutes earlier; when Leo accepts, Sam's
waiting page turns into the call, camera and microphone on, and Sam presses nothing.

What limits it: only the page that was ringing or waiting goes straight in, once, within 30
seconds of Leo's yes, and only while it is in view. The browser's own permission for the
camera and the microphone is still asked for by the browser as always. Opening the call's
address any other way shows the check screen as before. Sam is told beforehand, one press
away under "Full details": "When they accept, the call starts at once, with your camera and
microphone on. Keep this tab open: it takes you to the call." On his waiting line he reads:
"Keep this page open: when they accept, the call starts and it takes you there."

The phone apps do the same (part 3): only the phone that was ringing, or the phone Sam
pressed "Call now" on, and only if the phone has already been allowed the camera and the
microphone. A phone that was never asked shows the check screen and its own question first.

Questions for the lawyer:

1. **Is Sam's press on "Call now" enough of a yes to his camera and microphone going on up
   to 2 minutes later**, with the sentence one press away? Or must "with your camera and
   microphone on" stand in view, on the waiting line or by the button?
2. **Does the Privacy Policy need a word on this?** It describes calls as video calls; it
   does not say when the camera goes on.

## 97. In a call now, leaving the call ends it for both (new, plan 151 part 4, 20 December 2026; the founder's "Add to plan 151" of 19 December; built on the website and in the phone apps)

Until now a call now went on when one person left it. Sam closed the page and thought the
call was over; Leo still counted as in a call, and nobody else could call him, until he
ended it himself or the paid part ran out (up to an hour).

Now a call now is hung up like a phone call:

- The red button ends the call for both in one press. It no longer offers "Step out. You can
  come back." A booked call keeps its two choices.
- Once both have been in the call: if one of the two leaves it (closes the page or the
  app, or loses the connection) and is not back in it within 30 seconds, the call is over
  for both. (Before both have been in it, the one who waits ends it with the button; since part 6,
  section 98, such a call also ends by itself after a minute.) The one who stays
  reads: "Sam is disconnected from the call. The room ends in 25 seconds unless they come back."
  (the founder's words of 20 December; first "Sam has left the call. It ends in …").
- Someone who has not entered the call can end it too, with "End call" on the check screen
  (since part 1 a call now cannot be cancelled once it is accepted).

What is paid does not change: only the time both were in the call (Payment terms 4a.4).
The Payment terms draft of 19 December says the new rule in section 4a.1 ("Leaving the call
ends it too: once you have both been in the call, if one of you closes it, or loses the
connection, and is not back in it within 30 seconds, the call is over for both of you."), and the summary of that version
says it. Sam reads before he asks, under "Full details": "The call goes on until one of you
ends it or leaves it, for up to 6 hours."

Questions for the lawyer:

1. **Is it fair to end a paid call for both after 30 seconds of a lost connection**, when
   only the time both were in it is charged and either can ask for a new call at once? The
   30 seconds are our choice.
2. **A hang-up by the customer and a hang-up by the host are treated alike** (nothing is
   charged beyond the time both were in the call). Is that enough said in 4a.1 and 4a.8,
   which still names the button "End call now"? In a call now the button's name is "End
   call".

## 98. A call now nobody came to ends after a minute, and the host is available again after a call now (new, plan 151 part 6, 20 December 2026; the founder asked for both that day; built on the website and in the phone apps)

Two rules for a call now ("Call now" with a host who is "available now").

**A call one of the two never came to.** Mia presses "Accept", and Sam has walked away from
his phone. Until now Mia counted as "in a call" until she ended it herself or its first 15
minutes ran out, and nobody else could call her. Now such a call is over by itself one
minute after its start, for both. Nothing is charged: only time both were in the call is
ever charged (Payment terms 4a.4). The Payment terms draft of 19 December says it in 4a.1
("A call that one of you has not come into a minute after it started is over too, and
nothing is charged for it."), and the summary of that version says it. Nothing new is read
on a screen: the one who waited sees "The call has ended".

**Available again after the call.** Accepting a call now switches a host's "Available now"
off (one call at a time). Until now she had to slide it on again after every call. Now a
browser tab or phone of hers that is open and in view switches her on again when that call
is over, within 5 minutes of the call's end. Every rule of sliding it on still
holds (not with something booked within 10 minutes, not while she is paused), and callers
reach her only after her break (2 minutes, or the longer one she has set). She can slide it
off as always. She gave her "available now" herself before the call; this only keeps it.

Questions for the lawyer:

1. **Is one minute fair** before a call that one person never entered ends, when nothing is
   charged for it and either can ask again at once? The minute is our choice.
2. **A host is shown as available again without a new press of hers.** She chose "Available
   now" before the call, the device she is using must be open and in view, and she can
   switch it off. Is that enough, or should her agreement (Host Agreement) say that being
   available continues after each call now until she switches it off?

## 99. One payment for a call now, in place of one for each part (new, plan 152, 20 December 2026; asked for by the founder; question 5, the known card, is built; the rest is a plan only)

Today a call now is paid in parts: the first 15 minutes, then each hour. Each part is a
payment of its own, and the fixed card fee (30 cents in the United States) is taken from the
host's share for each of them.

The plan (`plans/152-one-payment-for-a-call-now.md`): the bank is still asked during the
call, at the same moments and for the same amounts. A few minutes after the call the bank is
asked once more, for the price of the whole call. If it says yes, the earlier holds are let
go and the call is charged as one payment. If it says no, the call is paid in parts, as
today.

What the customer may see: for a short time his bank shows the earlier holds and the total
side by side (for a 2-hour call at US $20 per 15 minutes: $20 and $80 held, and $160 for the
call). The earlier holds are never charged. How fast they disappear is up to his bank;
on a debit card the money cannot be spent until then.

Questions for the lawyer:

1. **Do the card words the customer agrees to cover this?** They say that his bank is asked
   "during the call to hold the price of each part of the call" and that his card is charged
   "after the call for the time we were both in it". The total is a new question to his bank
   after the call, for an amount that includes time his bank already agreed to hold.
2. **Must he be told beforehand that two held amounts can stand side by side for a while?**
   The founder wants no explaining text on screens; the Payment terms (section 4a.5) could
   say it.
3. **Payment terms 4a.5 says "The call is paid for in parts".** It will be rewritten when
   this is built. Is "your bank is asked in parts during the call, and the call is charged
   as one payment where your bank agrees, otherwise part by part" enough?
4. **The Host Agreement (section 4.12)** tells the host that the fixed card fee is taken for
   every payment. After this it is taken once for most calls, and for every part only when
   the customer's bank refuses the total. Is "once, or for each part when the customer's
   bank does not agree to one payment" enough?
5. **A known customer's bank is not asked in the first 75 minutes** (part 3 of the plan,
   added by the founder on 20 December 2026). "Known" is said of the card, not of the
   customer (the founder, 20 December 2026): this card has paid in full for one or more
   earlier calls, with any host, that together cost at least the price of these 75 minutes;
   neither the card nor the customer has ever owed a payment; no call of either is still
   waiting to be charged; and no payment of either was ever disputed at a bank. For him the check
   near minute 12 is left out; the first check comes near minute 72, for the first 75
   minutes. If his card cannot pay at all, the host loses up to 75 minutes of her price
   where today she loses at most 15; if a later check fails, up to 75 in place of 60. The
   Host Agreement (6.2 and 8.7) and her "Available now" screen will say so, and the
   customer's card words and Payment terms 2.2, 2.2a and 4a.5 will name both cases. Is it enough to tell her so, or must she be able
   to switch this off for her own calls? And may the app decide this from a customer's
   payment history without telling him (nothing changes for him but the moment his bank is
   asked)?

   **Built on 20 December 2026.** The drafts of that day say it: Payment Terms 2.2 and 4a.5
   (the whole rule, under "A known card", and that nobody has a right to the longer first
   part), Host Agreement 6.2 and 8.7 ("the most of a call that one failed check can leave
   unpaid is an hour and a quarter", and that the Service decides it by itself, that she is
   not asked and cannot switch it off). Section 2.2a was not changed. The customer's card
   words (version "2026-12-pay-after-d") read "the first 15 minutes, or the first 75 minutes
   with a card that has already paid for calls now as section 4a.5 of the Payment Terms
   says"; a request sent under the words before keeps the first 15 minutes. Further
   questions from the build:

   - The rule also looks at the card on **other people's accounts**: a card is known, or not
     known, by Stripe's mark of the card number, whoever typed it. A mark against one person
     (a dispute, an amount once owed) so changes when another person's bank is asked, if they
     share the card. Nothing is shown to either. Is that use of the mark covered by what the
     Payment Terms (4a.3) and the Privacy Policy say about it?
   - For a dispute the rule goes further still: any payment ever disputed by **anyone who
     paid for a call now with the card** counts against the card, whatever that payment was
     for. Payment Terms 4a.5 says so.
   - A card that once owed, or was once disputed, is **never known again**, also after
     everything is paid and also when the bank decided the dispute for the host. Is a rule
     with no end acceptable here, given that all it changes is the moment the bank is asked?
   - A debit card counts like a credit card.

## 100. A host who is away is paused, may invite the people she missed, and may add a note (new, plan 155, 20 December 2026; asked for by the founder; all four points are built)

The plan is `plans/155-away-pause-invitation-and-note.md`.

1. **The pause.** When a host has not opened Creator Blvd for 14 days, and in that time three
   different people asked her for a call and got no answer, the app stops new bookings and
   requests for her by itself. Her booked calls stay booked. She can start again herself with
   one button, every time. May the app do this by itself, and is a new sentence in the Host
   Agreement enough notice? The draft of the Host Agreement of 21 December 2026 has it as the
   new section 17.2b, with a line in the short version; section 10.7a (her members' unused
   time is paid back to them) now names this stop too. Two further points in it to read: a
   customer who cancels a booked call while she is stopped this way pays nothing for
   cancelling late, so she is not paid for that call; and she gets no warning before the stop,
   only the email for each request and one email at the stop.
2. **Her members during that pause.** As after two missed calls (section for plan 99): what a
   member has not used of a paid month goes back to the member at the month's end and not to
   the host, and no new month is charged. Do the words plan 99 added to the Host Agreement
   cover this second reason, or does it need its own? The Payment Terms still say that unused
   time is gone at the month's end.
2a. **Members are no longer emailed when their host is paused** (the founder, 20 December
   2026; this changes plan 99 too). The host may only be away for a few days. A member reads
   on her page and on his membership page that she is not taking calls and that his unused
   time goes back to his card at the month's end. He still gets an email when a booked call of
   his is cancelled, when money goes back to his card, and when his membership is paused. Is
   it enough that a paying member learns of the pause only when he looks, or must he be told
   at once that he cannot book for now?
3. **The invitation (built 21 December 2026).** A host may send one invitation to a person
   whose request for a call ended without a call in the last 30 days (she did not answer, she
   said no, her time was taken, or she was paused for being away). She can have ten open at
   once. He gets a message on Creator Blvd, an alert on his phone and one short email with a
   link. He may never have had a call with her. Is that email advertising? Does it need a postal address or a way to stop such
   emails? (The founder does not want to ask hosts for an address.)
4. **A host's own words to a stranger (built 21 December 2026).** With a "no", with times she proposes and with an
   invitation, a host may add up to 300 characters of her own. The person reads them on
   Creator Blvd under "Hanna wrote:", cannot answer, and can report them. They are not in any
   email. Until now a host could write only to someone she had had a call with. Do the
   Community Rules and the Terms cover what she writes there? Must Creator Blvd read such a
   note before it is shown, or is the report enough? How long may the note be kept?
   As built: nobody at Creator Blvd reads a note unless the person reports it; a report copies
   the note for our team. The note is kept with the request it belongs to, for as long as that
   request is kept, and is deleted with it when either account is deleted.

## 101. After a call: the next call first, then stars that save at a press (new, plan 157, 21 December 2026; asked for by the founder; the website is built, the phone apps follow)

**What changed.** Sam has had a call with Maya. The moment it is over he now sees one screen
first: "Next call with Maya Chen", with her call lengths and prices, her calendar, and a small
grey "Skip". He can ask for his next call right there, with the same box and the same card
wording as on her page. Whether he asks or presses "Skip", the stars come next. The stars are
five star shapes; a press on a star saves the rating at that press, with no "Send" button. For
five minutes after his first press he can press another star; after that the rating stands.
The tip amounts stand under the stars only once he has given 4 or 5 stars; before he has
rated, a small link "Give a tip" stands there ("Send a thank-you" since 23 December 2026:
section 117). Plan: `plans/157-next-call-first.md`.

The screen is not shown after a call that was cancelled or that nobody came to, after a booked
call ended with the safety button, when either has blocked the other, when she is paused or
has no open time, or while he still owes for a call.

**Questions.**

1. **An offer to buy again, before anything else.** Right after a paid call the customer is
   shown the next paid call first. "Skip" is on the screen, nothing is ticked or chosen for
   him, and a request holds no money until she accepts. Is this allowed everywhere we have
   customers (rules on pressure in selling, "dark patterns")? Must "Skip" be as easy to see as
   the calendar? It is small and grey because the founder asked for that.
2. **The sentence about ratings is gone from the screen.** Until now the screen said: "Maya
   Chen never sees what you gave, and you never see what they gave. A rating cannot be changed
   afterwards. You have 7 days from the call." Nothing is said there now. The Privacy Policy
   still says that nobody is shown the rating one person gave. Must the seven days, or that the
   rating is private, be said at the stars?
3. **A rating can be changed for five minutes.** No legal text says a rating is final; only the
   screens said so. A rating still counts toward an average, a warning or a pause only seven
   days after the call, when rating has closed, so a change can never alter something that was
   already counted. Does anything need saying about the five minutes?
4. **The tip offer depends on the stars.** The Payment Terms say: "A tip is always your own
   choice: no call, booking or rating depends on it." That still holds: nobody has to tip in
   order to rate. But the offer of a tip does depend on the rating: after 1 to 3 stars no tip
   can be given (the rule since tips were built), and now the amounts only show after 4 or 5
   stars. A host who gets a tip can therefore tell that this customer had not given her 3 stars
   or fewer at the moment he tipped. It tells her no more than that: he may not have rated
   yet ("Give a tip" stands there before the stars are pressed), and he can still give or
   change his stars afterwards. The Privacy Policy says nobody is shown the rating one person gave. Is that
   sentence still right, or should it say what a tip tells her?

## 102. Less to read after a call and in the request box (new, plan 157 part 3, 21 December 2026; asked for by the founder)

**What changed.** The founder marked four pieces of text as too much to read. All four are a
change of what a person is shown, not of any rule.

1. **The paragraph about following is gone.** After a call the customer follows the host by
   itself (unless he presses "Don't follow …"). Until now the screen said: "After a call you
   follow the host, so you see on your home page when they are available now. Hosts you
   follow can see your name, photo and connected accounts among their followers; nobody sees
   whom else you follow." Now only the small link "Don't follow Maya Chen" stands there, and
   once he follows her, "You follow Maya Chen." with "Unfollow". The Privacy Policy still
   says what a host sees of her followers. **Question:** a follow that comes by itself shows
   his name, photo and connected accounts to that host. Must that be said on the screen at
   the moment it happens, or is the Privacy Policy with the link "Don't follow" enough?
2. **"Nothing is charged now…" only at a person's first request.** The paragraph "Nothing is
   charged now. If Maya Chen accepts the call, $50.00 is held on your card 48 hours before
   the call starts, or immediately if the call is sooner. You will be charged after the
   call." stands in view the first time someone asks for a call. Once he has asked for any
   call before, it is under "Full details" in the same box, one press away, with the same
   words. The host's cancelling rule stays in view every time, and so does the price on the
   button's row and the tick for the card terms. **Question:** must the amount and the
   moment of the hold be in view at every request, or is the first time, with "Full details"
   afterwards, enough?
3. **"You paid $50.00" is no longer shown to the customer after a call.** The amount, the
   charge and the receipt are under "Details" on the same page, as before. Lines that tell
   him something he must act on or know stay in view ("You owe …", "Payment disputed",
   "Under review", "Refunded", "Nothing was charged"). The host's line ("You earned …") did
   not change. **Question:** must what was charged be in view without a press?
4. **"Ask for a refund" is behind the "⋯" button.** It stood as a link under the money line.
   It is now the first entry behind the three dots beside "Write to …", above "Report" and
   "Block"; pressing it opens the same box as before. The time limit and who decides did not
   change. **Question:** is a way to ask for a refund that is one press further away still
   easy enough to find (rules on making a consumer's rights hard to use)?

5. **"Write to Maya Chen" moved to her page.** A customer no longer has "Write to …" on the
   page after a call. Instead "Message" stands beside "Follow" on her page, for someone who
   has had a call with her as her customer. It only
   opens the conversation. Who may write, and for how long, did not change: after seven quiet
   days the conversation says "Book a call to write to Maya Chen again." The host's page
   after a call still has "Write to Sam". Nothing to decide, unless a button that opens a
   conversation he cannot write in is a problem.

6. **"Card terms" is inside "Full details", right above the button.** The request box had two
   folds: "Full details" under the title, and "Card terms" above the button. It now has one,
   "Full details", right above the button "Request to book". Inside it the points come first,
   then the seller line, then the words of the card terms under the small title "Card terms",
   word for word as before. Pressing the button is still what agrees to them, and they are
   still one press away, but under a fold whose name no longer says "card". The box for a call
   now keeps its own "Card terms" fold. **Question:** must the fold that holds the words a
   person agrees to by pressing the button be named after them ("Card terms"), or stand open?

"Book another call with …" was also taken off this page: her calendar is shown before it
("Next call with …", section 101).

The phone apps get the same from the server (no follow paragraph, no "You paid" line, no
"Book another call", the money paragraph folded); "Ask for a refund" behind the three dots
in the apps comes with the apps' part of plan 157.

## 103. After a call, "Don't follow" is gone: the way out of the follow is "Unfollow" on her page (new, plan 157, 21 December 2026; asked for by the founder)

A call that took place makes the customer follow the host, a few minutes after it (section
on following, plan 30). Until now the page after the call had a small link "Don't follow
…" to say no before it happened. The founder took it off ("You can just have 'Unfollow' in
the host's profile page and that would be sufficient"). Now nothing about following is on
that page while the follow is still to come; he follows her, and "Unfollow" on her page
ends it at any time. A host he unfollowed is not followed again for him. Emails to
followers are switched off.

The Privacy Policy named "Don't follow" on the page after the call, so a new draft (21
December 2026) says instead: "A call with a host that took place also makes you follow that
host. You can unfollow at any time on the host's page."

**Question:** a follow shows the host that he follows her (his name, photo, and since
when). Is it enough that it starts by itself after a call, with the Privacy Policy saying so
and "Unfollow" always in reach, or must he be asked, or told on a screen, before it starts?

## 104. Under "Details" the two people no longer see each one's connected time (new, plan 157 part 4, 21 December 2026; asked for by the founder)

After a call, "Details" showed both people the receipt and the whole record: the host's
connected time, the customer's, the time together, and a list of when each was connected.
The founder cut it down ("do you really need to know this"). The two people now see the
receipt ("Charged … of the … booked", the price, "Time together", "Time the host waited"
only when she waited, and "Total" in place of "Paid by the customer"). The line "Why this
amount: The time the host was in the call" is gone too for an ordinary call (the founder,
the same day); it still stands when the charge is not the ordinary one (a late cancelling,
a review, a call the customer ended). Each
one's own connected time and the list of when each was connected are no longer shown to
them, on the website or in the apps. The founder's view keeps all of it, and the record
itself is kept as before.

**Question:** a call is charged by the time the host was in it (or, for some calls, the
time together). Must a customer be able to see the connection times the charge rests on,
on his own screen, and must the receipt itself say the rule the charge follows? Or is it
enough that the terms say the rule, the receipt says the price, the time together and the
total, and the full record is given on request or in a refund or bank dispute?

## 105. The fee is named by what it is for: "fee for hosting" and "payment processing fee" (new, 21 December 2026; asked for by the founder)

Every screen that shows a host the fee in its two parts called them "Stripe's part" and
"Connect's part" (section 44, point 5). The founder asked that each part say what the money
goes into, in the words the page "Become a host" already used (section 61:
"Connect's fee for hosting is 2%"), with the company's kind named
before its name. **No amount, no rate and no rule changed. Only the names did.**

What a host reads now (a host in the United States; the app's name stands where "Connect" is):

- Under "Getting paid", on the website and in the apps: "The fee is 4.9% plus 30 cents per
  paid call: Connect's fee for hosting is 2%, and the card payment company, Stripe, has a
  payment processing fee of 2.9% plus 30 cents. A card from outside the United States costs
  another 1.5%. Each collection costs 25 cents, which is Stripe's charge."
- Under the price field and on the sign-up form: "Of a 15-minute call at $20.00 you get
  $18.72 (93.6%). Connect's fee for hosting is $0.40 (2%), and the card payment company,
  Stripe, has a payment processing fee of $0.88 (2.9% plus 30 cents): 6.4% in total. With a
  card from outside the United States, Stripe's fee is $1.18 (another 1.5% of the payment),
  so 7.9% in total, and you get $18.42."
- For the six countries of section 44: "… so Stripe's payment processing fee is Stripe's
  price in Japan", and "Stripe's fee includes its 2% for turning dollars into your own money."
- Under "Details" after a call, for the host only, two rows: "Stripe's payment processing
  fee" and "Connect's fee for hosting" (before: "Stripe's part", "Connect's part").
- On the yearly statement: "Connect's fees: the fee on calls, memberships and
  contributions: Stripe's payment processing fee and Connect's fee for hosting together."
- On "Become a host": "… Connect's fee for hosting is 2%, and the card payment company,
  Stripe, has its own payment processing fee." (Since 26 December 2026 that page gives each
  fee its rate and no total: section 61, its last paragraph.)

**Not changed:** the Host Agreement (6.2 and 21.3) still says "Connect's part" and "Stripe's
part", and 6.2 for the 33 countries still names one fee that Connect keeps. A new version of
the agreement would have to be accepted again by every host, so its words were left for you.

**Questions:**

1. May the screens call Connect's 2% a "fee for hosting"? Connect says elsewhere that it is
   not a party to the call and only provides the platform. Does the word "hosting" fit that,
   and does naming what the fee is for change anything for tax on the fee (section 44,
   point 6)?
2. "The card payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents."
   The rate is the one Connect states from Stripe's price list. Stripe passes the whole fee
   to Connect, Connect pays Stripe's bill, and a small difference either way is Connect's
   (section 44, point 5). Is it fair to call the stated rate Stripe's fee, or must the
   sentence say that it is the rate Connect charges for Stripe's cost?
3. Must the Host Agreement use the same two names as the screens, and if so, can that wait
   for the next version that is written for another reason?

## 106. "Remind me to check in" and "Haven't called lately": a host's reminder about a customer, and a suggestion whom to write to (new, plan 158 parts 1 to 4, 21 December 2026; asked for by the founder; built for the website and the phone apps)

A host can set a reminder about a past customer. Maya opens Sam's box on "People you have
talked to", presses a bell and picks "Next week" or "Next month". From that day her home
page says "Check in with Sam" until she presses "Done"; a press on the words opens Sam's
box with her private notes about him and "Message". The reminder has no text of its own.
What is stored: who set it, whom it is about, and the day. Only she ever sees it: not Sam,
not another host, and it is on no page of the founder's. There is no email for it. It
follows the rule of her private note (section 8 and the notes of plans 32 and 139): only
about someone who asked her for a call; hidden from her while there is a block between the
two or his account is closed; deleted when either account is wiped.

**Questions:**

1. Sam is never told that Maya keeps a reminder about him, as he is never told about her
   note. Is the Privacy Policy's wording about what hosts keep about customers wide enough
   for it, or does it need a line of its own?
2. When Sam asks for a copy of his data, or asks for it to be deleted while his account
   stays open, must a host's reminder about him be handed over or removed (the same
   question as for her note)?
3. The reminder leads her to write to a past customer. Her message is written and sent by
   her, inside the app, to someone who asked her for a call, and he can switch her messages
   off. Is that enough for it not to count as marketing that Creator Blvd sends or takes
   part in (the UK and the EU)? The second half of this feature, in which Creator Blvd
   itself suggests whom to write to, will be asked separately when it is built.

**Added with part 2 (the phone apps).** The same bell and the same yellow row are in the
phone apps. On the reminder's day, from 9 in the morning where she is, her phone also gets
one notification that says only "You have a reminder." It names nobody; who it is about is
shown once she has opened the app. A column was added to what is stored: when that
notification was written. Real phone notifications are still switched off for every kind.

4. Is a notification with no name on a locked screen enough care here, given that the
   reminder is about a named customer?

**Added with part 3 ("Haven't called lately", on the website).** A host's home page can now
show a box "Haven't called lately" with up to three of her past customers: photo, name and
the day of the last call ("Last call Nov 2"). A press opens her conversation with that
person; nothing is written or sent until she writes herself. This is the first place where
Creator Blvd itself suggests whom she might write to.

Who is suggested is worked out from the days of that customer's past calls with her, and
from nothing else about him: someone who called every week is suggested after three weeks
of silence, someone with one call after 45 days, never later than 180 days. The result is
not stored; it is worked out afresh each time she opens her home page. Never suggested:
anyone with a call, a request or proposed times still open with her; anyone whose account
is closed; anyone who blocked or reported her, or whom she blocked or reported; anyone who
switched her messages off or unfollowed her; anyone with whom a call was ever ended with
"End call and report", or whose last call has a refund request or a bank dispute; anyone either of them
wrote to in the last 30 days. She is never told why someone is not there. A small "×"
takes a person off her row; that press is stored (who pressed, about whom, when) and is
deleted when either account is wiped. The customer is never told that he was suggested.

5. Creator Blvd now suggests to a host whom to write to. Does that make her message, or
   the suggestion itself, marketing that Creator Blvd takes part in (the UK and the EU)?
   Does it matter that she writes and sends the message herself, to a past customer of
   hers, inside the app, and that he can switch her messages off?
6. The suggestion is worked out from a customer's history of calls with her. Is that
   "profiling" that the Privacy Policy must name, and must he be able to object to it?
7. Is leaving out the people listed above enough care for people who may not want to hear
   from her, or is more needed (for example a setting "do not suggest me")?
8. She is never told why someone is missing, but she could sometimes work it out: a regular
   who is not on her row has done one of a short list of things (blocked or reported her,
   unfollowed her, switched her messages off, asked for a refund). Is that a problem?

**Added with part 4 (the phone apps).** The same box "Haven't called lately" is on the home
screen of the phone apps, with the same people, the same press and the same "×". Nothing
new is stored and nothing is sent. Questions 5 to 8 are the same for the apps.

**Added with plan 168 ("Follow up", 23 December 2026; asked for by the founder; website and
phone apps).** The box "Haven't called lately" is now called "Haven't seen lately"; nothing
else about it changed. Directly above it a host's home page can show a second
box, "Follow up", with up to three people: photo (only where she is already shown it), name,
"First call Dec 21" and a "Message" button that opens her conversation with that person.
Someone is on it from 24 hours after the end of his first call with her as her customer until
7 days after it, unless he has booked her again or she has written to him since. The same
people are left out as on "Haven't seen lately" (question 8 applies to it too), and she is
never told why someone is not there. A small "×" takes a person off the box; that is the one
thing stored (who took whom off, and when), seen in its effect only by her, and deleted with
either account. Connect sends nothing to anyone: no email, no message, no phone alert. Connect suggests no words; she writes herself.

**Added the same day (one box; asked for by the founder).** The two boxes are drawn as one, titled
"Follow up": first the people after a first call, then the people of "Haven't seen lately",
each with their own line ("First call Dec 22", "Last call Oct 22"). Who is on it, what is
stored and what is sent are unchanged. A small "i" beside the title opens a little box for
the host: "Suggested people to follow up with:", then two short points, "First call with you
in the last week" and "No call for more than 45 days, or for longer than is usual for them". It promises no result. Nothing new is stored.

9. Question 5 again, sharper: this box suggests that a host write to a customer one day
   after his first call, when he has not booked again. Is her message then advertising that
   needs his consent, and does it matter that Connect suggested the moment?

## 107. Less to read on every screen: what was shortened or folded (new, 21 December 2026; asked for by the founder)

The founder asked for a walk through every screen of the website and the apps, and for every
sentence nobody needs to be cut ("cut all unnecessary noise safely"). **No rule, no price and
no right changed. Only what stands on the screens did.** Sentences that money, safety or the
law rest on were shortened or folded behind a button, never dropped; the agreements, the card
terms in the request box ("Your card is saved for your next calls." stays, it is part of the
card consent, section 94), the Identity Check Notice, the block box and the page for deleting
an account were not touched. A second reader (Astra) went through the list before anything
was cut, and its points are taken. Below is every such line, as it reads now (the app's name
stands where "Connect" is).

**Money**

1. Hosting page, "Getting paid". The fee paragraph of section 105 is behind a button, "Fees
   and how you are paid", on the website and in the apps; the sign-up form still shows it in
   full. Under the price field one line stays in view: "At $25.00 per 15 minutes you get
   $23.47 with a card from the United States." (the card's country is named whenever a card
   from elsewhere costs more), with the whole example of section 105 folded under it.
2. The earnings box: "$47.00 to your Stripe account after the $0.25 collection charge."
   (before: two sentences that named the charge, the amount and the account). For a host
   outside the United States it still adds "Stripe then pays your bank in your own money, at
   its exchange rate of that moment."
3. The cancelling rule a host picks: "Customers can cancel for free" over the choices, and
   under them "After that they pay the full booked price. You can refund them."
4. A booked call, for a customer: the amount line says "up to $50.00" (it is a ceiling, not a
   price); "Booked: … to …" became one time line; before the room opens one line, "Opens
   Dec 25, 10:55 AM EST" or, in the last hour, "The room opens in 12:40."
5. "Propose another time", for the host: "This ends their request. They have 24 hours to
   choose a time; it is then booked without asking you again."
6. A member's page. The hold is said once, at the top, with its deadline ("… taken when you
   make your first booking of the month, or on Dec 24, 7:59 PM EST, whichever comes first");
   the month's receipt says only "Held on your card, not yet taken." "Your next payment" is
   unchanged. In the apps, "Cancel now" and "Cancel within 14 days" no longer have their
   paragraph over the button: the same words stand in the question the button asks before
   anything happens (they did already). "Cancel at the end of the month" acts at one press
   and keeps its paragraph in view. A 14-day request that is on record and not finished stays
   in view. The last day reads "until the end of Jan 5, 2027 (UTC)" (before: "2027-01-05").
7. On a host's page, a member's box: the sentence "A call you book with your membership is
   booked at once … It must end before your month ends." is gone there; the box that books
   says both points before the booking. The link reads "Manage membership".
8. Past calls: an ordinary finished call shows no "Finished" and no "Charged $26.03" (the
   amount is under "Details"). Everything that is not ordinary is still said in the list:
   cancelled, refunded, not charged, a payment that failed, "Rate".
9. Saved cards, empty: "No saved card."
10. Yearly statement: "What the columns mean" is folded on the screen and written out on a
    printed page. The box "This is a summary for your own records. It is not a tax form. …"
    stays in view.

**Safety and privacy**

11. The ID check. On "Confirm who you are" the paragraph over the notice is one line:
    "Stripe checks your photo ID and a selfie to confirm that you are 18 or older." The
    Identity Check Notice, the tick and the button under it are unchanged. On the Hosting
    page the check stands once, in the to-do list; on the Account page: "Not confirmed." and
    the button "Confirm your ID".
12. Report form: "Only our team reads this. Reporting also blocks this person: they cannot
    contact you again." The emergency line and the link to the rules stay.
13. A conversation: "Stop messages from … between calls" and "Block" are behind a button with
    three dots, as on the page after a call. The sentence under the switch is gone. The block
    still asks first, in its box. The line about paying only through Connect stays.
14. Following: no notice after "Follow" or "Unfollow" (the button itself changes), and no
    paragraph over a host's list of followers.
15. Account page: "From recent ratings of up to about 50 people." stays (section 26). The
    Facebook line: "Use the same email address at Facebook. We get your name, email address
    and account number from Facebook." (it said "and nothing else" before, which left out the
    account number the Privacy Policy names). One tick for reminders: "Reminders for calls and
    requests, by email and on my phone".
16. Social accounts on the Hosting page: only "Connecting another account of the same network
    replaces the old one."; "Confirmed. It is shown on your page." is no longer drawn for an
    ordinary confirmed account (the account's name with its tick is).
17. Connection test page: "Takes about 12 seconds." The two paragraphs around it are gone,
    among them "does not use your camera or microphone. Only you see the answer, and nothing
    about it is kept." The apps' line that the camera's picture is sent stays (section 28).
18. A host's project page: "Anyone can read your project diary when your page is public."

**Questions:**

1. Points 1 to 3: may the fee's parts and the rate for a card from elsewhere stand behind a
   button on the Hosting page, when the sign-up form showed them in full (sections 44, 105)?
   Is the short late-cancelling line enough where a host picks her rule (Payment Terms 6)?
2. Points 4 and 5: is "up to $50.00" on a booked call, and the short hint for the host,
   enough before a changed booking is agreed (section 79)?
3. Point 6: is the 14-day button easy enough to find when its paragraph is in the question
   and not over the button, and is "until the end of Jan 5, 2027 (UTC)" the right way to
   state the last day (section 23; Payment Terms 10.2 and 12.3)?
4. Points 8 and 14: may an ordinary charged amount stand one press away on the list of past
   calls, and is following after a call still told well enough without the notices
   (sections 102 and 103)?
5. Points 12 and 13: are the shortened report line and the block behind three dots enough
   for what the app stores ask of an app with messages (sections 8, 86, 88)?
6. Point 11: does the notice alone say enough about the date of birth, the mark made from
   the ID's number and when our team may look at the ID picture (sections 15 and 49)?
7. Point 17: the Privacy Policy (version of 21 December 2026, the list of what is collected)
   still names connection-test results, while section 28 says nothing of the page's test is
   kept. Which of the two should the policy say? (Found on this walk; not changed.)

**Added the same day, after the founder saw the opened box.** Behind "Fees and how you are
paid" the rules are now short lines, one sentence each, on the website and in the apps; put
together they are the same paragraph. Two sentences were shortened. "Collect your earnings with
the button below, once every 24 hours." became "Collect once every 24 hours." And "After we
send it, Stripe pays your bank on its own schedule. Your first payout from Stripe typically
takes 7 to 14 days; Stripe shows you its own estimate." became "Stripe then pays your bank. A
first payout typically takes 7 to 14 days." Left out: that Stripe pays "on its own schedule"
and that Stripe shows its own estimate. The fee, the dearer card, the 25 cents per collection,
the 24 hours and the "later if the customer has not paid yet or asks for a refund" all stay.

**Added later the same day (the founder).** Three more things wait behind one line each; nothing
was reworded or left out. (1) On a member's page, the monthly receipts are behind "Monthly
receipts", on the website and in the apps: what is held or taken for the running month is still
said at the top of the page, and "Your next payment" stays in view. (2) In the apps, the
"Cancel membership" box is behind its title, as it has been on the website; a 14-day request
that is on record keeps it open. (3) In the apps, "I have moved to another country" is one
line on a host's profile screen, and its paragraph, list and button open at a press, as on the
website. Question: is it enough that the ways to cancel a membership are one press away, on a
page the member reaches from "Your memberships"?

**Also taken away that day (the founder).** Under the box where a host or a customer writes a
message stood one line: "Calls and payments for them stay on Creator Blvd.", with a link to the
rules. The founder found it confusing, and it is gone, on the website and in the apps. No rule
changed: the Rules and the Host Agreement still say that calls and payments stay on the app, and
the Rules are linked at the foot of every page. Question: does it matter, for holding someone to
that rule, that the message screen no longer reminds them of it?

## 108. Reminders on a host's calendar, with her own words and several customers (new, plan 159, 21 December 2026; asked for by the founder; built for the website and the phone apps)

Section 106 describes a host's reminder about one past customer, with no text. It is now
wider. Maya can put a reminder on any day of the calendar on her home page: two quick
presses on the day, or a small "+". It holds the day, one line of her own words (up to 80
characters, "Send the recipe") and the past customers she links to it: one, several (up to
ten) or nobody. On her calendar it shows as a small yellow mark with a first name ("Sam",
"Sam +1"), never her words. From that day her home page has a yellow row with her words and
the names until she presses "Done"; a press on a name opens that person's box with her
private notes. She can have up to 50 at a time.

What is stored: who made it, the day, her line of words, and the customers linked to it.
Only she ever sees any of it: not the customers, not another host, and it is on no page of
the founder's. There is no email for it. The same rules as section 106 hold: only about
someone who asked her for a call and had a call with her; if any one linked person blocks
her, is blocked by her, or closes his account, the whole reminder is hidden from her (her
words may name him); if her account or any linked person's account is wiped, the whole
reminder is deleted.

The phone apps show the same (part 3): the server sends her app her reminders with her
words and the names of the linked customers each time her home screen is read; the app
shows them and keeps none of it on the phone. A phone notification, once those are switched
on, says only "You have a reminder." and names nobody.

**Questions:**

1. A reminder can now carry a free line of the host's own words about named customers, and
   link several of them, without their knowing. Is that covered by what was asked for her
   note and the bell (section 106, questions 1 and 2), or does a free line about several
   people change what the Privacy Policy must say?
2. When one of the linked customers asks for a copy of his data, or for it to be deleted
   while his account stays open: must the reminder be handed over or removed, and if it is
   about him and two other customers, what of the others' names and of her words?
3. The founder chose to show her words on her home page (not behind a press), where someone
   watching her screen could read them. Hosts often share their screen. Is a word about
   that owed to hosts or to customers anywhere, for example in the Host Agreement?
4. Her line is free text. She could write something about a customer's health or another
   sensitive matter. Is a sentence needed that tells hosts not to (as for her notes), or is
   the notes' answer enough?

## 109. A customer who marked hours is also told when the host is "Available now" in them (new, plan 160 part 1, 21 December 2026; asked for by the founder)

Section 93 is about a customer who presses "Notify me" on a host's page and marks hours of
the week: he is told when a time he could book opens in those hours. The same hours now do
a second thing. When the host switches on "Available now" inside them, he gets:

- a row on top of his own home page, on the website and in the phone apps, "Maya Chen is
  available now", which leads to her page and goes away by itself when she switches off;
- a notification on his phone, which reads "A host you asked about is available now." and
  names nobody. At most one about one host in 24 hours. (Phone notifications are not
  switched on in the apps yet, so today it is the row only.)

There is no email and no message in his inbox. He is told only while he could really call
her (no block, no pause, nothing owed, she did not just say no to him). It stops the way
section 93 stops: when he books a call with her, or presses "Stop".

**Changed on 24 December 2026 (plan 160, asked for by the founder).** The row has a small
"×". He presses it and the row is put away until that host next switches "Available now"
on. We store which switched-on stretch of hers he put away, on the record of his marked
hours. The host is not told. His hours and his phone notifications stay as they are.

**Questions:**

1. He asked for it himself, for that host and those hours. Is a phone notification "she is
   available now" still an advertisement that needs a consent of its own, or its own way to
   switch it off apart from "Stop", in the countries hosts and customers are in?
2. The Privacy Policy says what the marked hours are used for. Does "and to tell you when
   she is available now in those hours" need its own sentence there? (Nothing was added.)
3. "Notify me when a time opens" is what he pressed. Is it a fair reading of that button
   that he is also told when she is available for a call right now, or must the button or
   the line under it say so?


## 110. Post results: a host sees how her posts did (new, plan 161, 21 December 2026; asked for by the founder; the chart and the counting are built on the website, the counting is switched on)

A host's posts (her videos, section 56, and her short text posts, section 90) are shown to
her followers on their home pages. The founder wants a host to learn which posts bring
requests for a call. The plan (`plans/161-post-results.md`):

- Under each of her own posts, only she sees one line: "320 views · 32 opened your page
  (10%) · 3 requests". A view is the post being on a signed-in person's screen in the home
  feed. "Opened your page" is a press on her name on that post. A request counts for a post
  when that person sent her a request for a call within 30 minutes of the press.
- A chart of all requests she got, day by day, with a mark on each day she posted. It is
  drawn from what is stored already and counts nothing new.

What would be stored: three numbers per post (four since 22 December, see below), with no names and no days. And, for at most
30 minutes and about one clean-up round more, one note per person and host: which of her
posts he pressed last, and when. The helper's clean-up deletes it once it is older than 30
minutes. No list of who saw which post is kept, there is no cookie and no other company's tool.
Only people who are signed in see posts at all, so every view and press is by an account
holder. A host with fewer than 5 followers gets no numbers per post, because with so few
she could tell who pressed.

**Changed on 22 December 2026 (the founder's decisions).** The counting gets its own switch
for the founder, and it is **switched on from the start** (the plan had said "born off"
until a lawyer has looked; the founder: "leave it on by default"). And the line under a post
also says how many of its requests came from people who had never sent her a request
before: "3 requests · 2 from new people". That is a fourth number per post, again with no
names and no days.

**Built (22 December 2026), on the website:** the chart, and the counting with the line under
each post. The counting is switched on. What it does, as built:

- A view is counted when at least half of a post was on a signed-in person's screen in the
  home feed for one second; a press when he presses her name on it. Both are believed only
  for a post that person may really have in his feed (she is someone he follows or was
  suggested, nobody blocked the other). A post's numbers are added to only in its first 7
  days. A press on an older post adds nothing, but it is still written down as his last press
  for that host (so that an older press of his earns nothing either).
- The note of the last press holds: his account, her account, the post, the moment. One per
  person and host. It is deleted once it is older than 30 minutes; the clean-up runs about
  once an hour, so a note can stand for up to about 90 minutes, and nothing reads it after 30.
  It is also deleted when either account is wiped.
- A request he sends her within those 30 minutes adds one to the post's requests, and one to
  "from new people" if he had never sent her a request before. Nothing is written on the
  request itself.
- The four numbers go with the post when it is deleted. Only the host is ever handed them,
  and not while she has fewer than 5 followers.
- The founder's switch "Count post results" (admin page "Settings") stops all
  counting and hides the lines. Nothing is deleted by it.
- There is no limit on how many views one account can send. Views could be made up by a
  follower; they would mislead only that host, since nobody else sees them.
- The phone apps send the same two signals since 22 December 2026 (question 9 below).

The Privacy Policy draft of 22 December 2026 says this in sections 2.2 (what is counted), 3
(legitimate interest, with the right to object), 4.1 (what a host sees, and that she may be
able to tell which post a request came from) and 7 (the 30 minutes).
Since part 5 (questions 10 to 12 below) the same draft also says, in the same sections: the
number per host and day and its 35 days, that a host may tell from it that a request came from
a post, and that a host's price changes are kept for 35 days. The draft was not online yet, so
it was changed in place and keeps its date.

**Questions:**

1. Counting what signed-in people look at and press, to show a host totals: must the
   Privacy Policy say so in its own sentence, and is a legitimate interest enough in the
   countries customers are in, or is a consent needed?
2. The note "this person pressed this post" lives for about 30 minutes. Is that short
   enough that nothing more is owed (a copy of his data, a deletion on request)?
3. A host sees who sent each request. When a post's line goes from "2 requests" to "3
   requests" as his request arrives, she can tell that he came from that post. Is that
   acceptable without telling the customer?
4. Is 5 followers a sound floor for showing numbers per post, or should it be higher, or
   should small numbers be hidden in another way (for example nothing below 5 views)?
5. The founder has decided that the counting is on from the start, before these answers
   (the visit count of section 39 still waits). Is there a country customers are in where
   it must be switched off until then?
6. "2 from new people" beside a post's requests: with the request itself in front of her,
   a host can tell which of the senders were new to her anyway. Does saying it per post
   change anything in questions 3 and 4?
7. The Privacy Policy draft says a person "can object" to this counting (section 9). There
   is no button for it: an objection would come by email, and today the only way to stop the
   counting for one person is by hand. Is that enough, or must each person have a switch?
8. Built on 22 December 2026 on the same page (now called "Insights"): a line of how many
   people followed the host at the end of each of the last 28 days. Nothing new is stored; it
   is worked out from when each follow began and ended. She can see on which day her number
   went down, and her list of followers shows since when each one follows, so she could work
   out who left. She could do the same before, by comparing her list on two days. The Privacy
   Policy already says a host sees who follows her and since when (section 4.1). Does the
   graph need a sentence of its own?
9. Since 22 December 2026 the phone apps count the same two things from their home feed (a
   post that was on the screen, a press on the host's name), under the same rules, and show
   the host the same page. Nothing more is kept than on the website. The Privacy Policy
   draft speaks of "your home feed" without naming the website, so it was not changed.
10. **Built on 22 December 2026, on the website** (plans/161-post-results.md, part 5, the first of three
    pieces; not online yet). The graph of a host's requests shows in a second colour how many of a
    day's requests came from a post (the customer pressed her name on a post in his feed and asked
    within 30 minutes), and says the sum beside the total: "25 requests · 14 from posts". For this
    one number per host and day is kept: her account, the day on her own clock, the time zone it
    was counted in, and the number. No name and no post. It is deleted after 35 days, and when her
    account is closed or wiped. A host with fewer than 5 followers, or with the founder's switch
    off, is handed none of it. A host who had one request on a day can see afterwards that this
    person's request came from a post, also when the post is gone; before, she could only notice
    it by watching a post's number change. Is the limit of 5 followers enough here, and are the
    Privacy Policy draft's new sentences right (sections 2.2, 4.1 and 7)?
11. Built in the same piece (the founder, 22 December 2026): a booking made with membership time
    is no longer counted as a request in these numbers (in the graph, for a post, and beside the
    visits to her page). The numbers a post already had stay as they were. "New" still means: he
    had never sent her a request before. The Privacy Policy draft says "A call booked with
    membership time is not counted as a request here."
12. Built in the same piece: each change of a host's own price (the moment, the old and the new
    price, and the call length the words are said for) is kept for 35 days, and deleted when her
    account is closed or wiped. It will be shown to her alone as a mark on her graph (the next
    piece); nothing shows it yet. A closed account gets no such record. The Privacy Policy draft
    has a sentence for it in section 2.2 and a line in section 7. Is that sentence needed, and
    is it enough?
13. Also said beside the total since this piece: "6 from Available now", how many of the 28 days'
    requests were sent while she had her "Available now" switch on. It is read from the requests
    themselves, which she sees anyway; nothing new is kept for it.
14. **Built on 23 December 2026** (plans/161-post-results.md, part 6; not online yet). Over that
    graph a host is shown one line about herself: "9 hours 30 minutes talked · $897.75 earned · 12
    members · $480.00 a month". "Earned" is what she received in the 28 days after the fees
    (calls, membership time, tips, project money), by the rule of "All time: … earned". "A month"
    is what the members she has now pay for a month, added up, before the fees. A small "i" beside
    it says so with her numbers: "A month: your 12 members pay $480.00 each month, before fees."
    Nothing new is kept and nobody else sees it. The founder chose the wording. Question: "a
    month" is no promise (a member can cancel or pause, and time a host cancels goes back to the
    member). Is the "i" enough, or should the Host Agreement say that numbers shown to a host
    about her members are for her information and no promise of income?
15. **Built on 23 December 2026** (plans/161-post-results.md, part 7; not online yet). Under the
    graph a host is shown a list "People you talked with" (first called "Your customers"; with
    each person's small picture where she is already shown it elsewhere): each person whose payments brought her money
    or call time in the last 28 days, by name, with what she earned from them after the fees,
    how long the two talked and in how many calls ("Ana Ruiz · Member · $283.50 earned · 2 hours
    talked · 6 calls"). She can put it in order by money or by time. It is worked out from
    payments and calls she already sees one by one (her earnings page, the page about one
    customer, the people who gave to her project); nothing new is kept, nobody else sees it, and
    a person with a block between the two or with a closed account is not listed. Question: the
    Privacy Policy tells a customer that a host sees his name, his calls and what he paid her.
    Does it need a sentence that she also sees these added up and ranked beside her other
    customers, or is that covered?

**Changed on 24 December 2026 (the founder's decision): 30 days in place of 28.** Everything a
host sees here for "the last 28 days" (requests day by day, followers day by day, what she
talked and earned, the people she talked with) now covers the last 30 days. Nothing new is
stored and nothing is kept longer: the daily numbers behind the graph are still deleted
after 35 days. The newest draft of the Privacy Policy (2026-12-25) says 30 days in the three
places of section 4.1 that said 28. It was corrected in place: that draft had never been
online, so nobody had been shown it. Its summary says so too. **Question:** none new; the questions above
are the same for 30 days.

## 111. "We talked 7 times": a note for each call, a customer's own words shown again, and one page about a customer (new, plan 164, 22 December 2026; asked for by the founder; built on the website and in the phone apps, for the host and for the customer)

The founder wants a host to know the customer before a call: that the two have a relationship,
and what they talked about. The plan (`plans/164-we-talked.md`):

- Before a call a host sees her photo and the customer's side by side, "We talked 7 times ·
  Since March", "Last time Dec 2", and her latest private note about him.
- Her private notes (section 8, and the notes of plans 32 and 139) get a second kind: one note
  for each call she hosted, kept with that call. The one notepad she has today stays. Only she
  ever reads either. Who may keep a note about whom does not change.
- Beside each finished call she is shown what the customer typed when he asked for that call.
  She sees these words today on his request, on "Earlier requests" and on the coming call; new
  is that they stay in her history of calls with him. A report still gives Connect its copy.
- A new page about one customer, which only that host can open, puts together what she is
  already shown in several places: his photo, his name, the names of his linked accounts, his
  membership with her, how often and when they talked, and her notes.
- The customer sees, on her page, his own photo beside hers and the same two lines. He never
  sees her notes.

As built (22 December 2026): a note for a call is kept in a table of its own
(`host_call_notes`: the host, the call, the text, when it was changed). It can be written only
by the host of that call, once both were in it and it has ended. It is hidden from her while
either has blocked the other or an account is closed, and it is deleted when either person's
account is wiped, with her other notes about him. It is in no email, and the founder's pages
do not show it. The iPhone and Android apps show a host the same things and keep nothing more
on the phone: a note is read from Connect each time and is not stored in the app. A customer who
has talked with a host sees, on her page, his own photo on the corner of hers, "We talked 7 times
· Since March" and "Last time Dec 2": only what he already knows about his own calls. He is shown
none of her notes, and nobody else sees these lines. They do not go when she blocks him (so a
block is never given away), and a host who was only ever his host does not see them on his page.
Since 23 December 2026 the host's page about a customer also says what he has paid her in all
(question 4).

Questions:

1. A host's note is now tied to a day the two talked. If a customer asks for a copy of what
   is kept about him, or asks for it to be deleted, does that change what is owed for these
   notes compared with the one notepad of section 8?
2. A customer's words for a call ("I want to plan my January videos") would be shown to the
   host again for as long as the two can see each other. How long may they be kept and shown,
   and must the Privacy Policy say that a host sees them again later?
3. Does putting what a host is shown about a customer on one page change anything, for example
   under the rules on building a profile of a person in the UK and the EU? Nothing new is
   collected for it, and no one else can open it.
4. Built on 23 December 2026 (plan 164, rule 23; the founder: "Show what he paid", "with tips
   and membership"): that page now has one line, "Sam paid $420.00 in total". It is what his
   card was charged for this host (his calls, his membership months, his tips), less what went
   back to his card or is still owed back to it. The fees are in it, so it is more than she earned. Only she sees it, only
   on the page about him; he is not told that she sees it. In the phone apps it shows only
   while tips are switched on for the apps. Is there any country hosts are in where showing a
   host such a sum about a customer needs a word in the agreements or the Privacy Policy?
   Each amount in it she could already see one by one (a call's earnings, a tip, a month).
   Since 25 December 2026 the line reads "Sam supported me with $420.00 in total" (the founder:
   "paid" sounded too commercial). The sum is the same. Most of it is the price of calls and
   membership: can "supported" be read as calling that a gift?
5. Left out of the plan: showing a host the posts of a customer's linked Instagram, TikTok or
   YouTube account. He agreed that his hosts see the account's name (section 82), not his posts.
   What would he have to be told, or agree to, first?
   (Since 23 December 2026 this has a plan of its own: section 113.)

## 112. A host's page found by Google and by AI: "you can book a call with him here" (new, plan 165, 22 December 2026; asked for by the founder; built: the title, the line and the facts for machines on her page, the list of pages and the robots file; not yet on the live site, and Google and Bing have not been told)

The founder wants a person who asks Google or an AI about a creator to be told that he can
book a call with her on Creator Blvd, and to be handed her page. The plan
(`plans/165-found-by-google-and-ai.md`):

- A host's page that anyone can open today is, new, handed to search engines and AI on
  purpose: a list of all such pages (`/sitemap.xml`), and on each page a block of facts for
  machines with her name, her photo, her "about" text, her accounts, the call lengths she
  offers and their prices. Nothing is in it that her page does not already show to a person
  who is not signed in.
- The block names each account her page lists as hers (for example YouTube @mayacooks). Such
  an account is confirmed: today only by her signing in with it; a few from before plan 106
  by a person on staff who read a code in its bio.
- Every AI reader is let in: the ones that search the web to answer a question, and the ones
  that collect text to train a model.
- A page that is hidden, or whose account is closed or paused, is not in the list. A paused
  account's page still opens, as today.
- A host is offered a ready sentence for her own channel: "Book a one-on-one video call with
  me: https://creatorblvd.com/@maya".

Questions:

1. Do the Host Agreement and the Privacy Policy have to say that her page is handed to search
   engines and to AI, and may be quoted by them? Today they say her page is public.
2. AI readers that collect text to train a model would read her name, her photo and her own
   words. May we let them in for every host, or does she have to be asked, or be able to say
   no for her page alone? Does the answer differ for hosts in the UK and the EU?
3. We would state, for machines, that the account is hers. It rests on the confirmation
   above; the name she typed is not compared with anything. What do we owe if that turns out
   wrong, for example when an account changed hands after it was confirmed?
4. When she hides her page or closes her account, our list drops it at once and the page
   answers "not found", but Google, Bing and AI tools keep their copies for a time. Is that
   enough, or must we ask them to remove it when she asks us to delete what we hold about her?
5. An AI may quote her price wrongly, or an old price. Do the terms need a sentence that the
   price on her page at the time of booking is the one that counts?
6. The sentence a host posts on her own channel points to a service she is paid for. Do the
   rules on advertising for creators (for example the FTC's in the United States, and the
   platforms' own) ask anything of her there, and should we tell her?
7. Her account's name, and with a photo taken from it her picture, reached us through her
   sign-in at Google, Meta or TikTok. Do the permissions those companies gave us, and what we
   told them we use the data for, cover handing it to search engines and AI in a form made
   for machines, and to readers that train a model? What must happen to the copies others
   hold when she unlinks the account or takes her permission back?

## 113. A customer chooses to show his newest public videos to the hosts he books (new, plan 166, 23 December 2026; asked for by the founder; built on 23 December 2026, website and phone apps)

The founder wants a host to know a customer better before they talk. The plan
(`plans/166-a-customers-videos-for-his-host.md`):

- A customer who has linked his YouTube channel by signing in at Google (section 78) gets one
  slide beside that account: "Show my newest videos to hosts I book". It is off until he
  switches it on, and he can switch it off at any time. There is no other text beside it.
- While it is on, a host he has booked (a booked call still to come, or a call that took
  place) sees, on her private page about him and where she opens one call, the three newest
  public videos of his channel: the picture, the title and the day. A press opens YouTube.
- Nobody else sees it: no other customer, no host he only follows, no public page. It follows
  the rule of his photo and his account's name (section 82): not when his account is closed
  or paused, and not when either has blocked the other.
- The videos are whatever YouTube lists as public for his channel. Connect asks YouTube for
  that public list when the host opens the page, remembers the answer for up to three hours,
  and writes nothing about his videos to its database. The pictures pass through Connect's
  server, which holds one in its memory for up to an hour and writes no copy anywhere. The
  Privacy Policy says both times. The only new thing stored is his yes, for which channel,
  and when he gave it. A video Connect took down before is not shown here either.
- Instagram and TikTok are meant to follow later, when those companies have approved reading
  a person's posts; he would have to sign in there once more to allow it.

Built as described, on the website, on 23 December 2026. The Privacy Policy has a new draft
version of that day: section 2.1 says the choice and its moment are kept, and section 4.1 has a
new point, "Your newest videos, only if you switch this on". The Terms were not changed.
Someone who also hosts has the same slide beside the channel on the Hosting page.

The phone apps have the same slide and the same row since the same day (part 2). Nothing new is
collected or kept for it: the app shows the row and its pictures while the screen is open and
writes none of it to the phone.

Questions:

1. Is switching the slide on enough as his agreement, with one sentence in the Privacy
   Policy, or must the Terms say it too? Must the slide's own words say more, for example
   that he can stop it at any time?
2. He linked the account for his photo, and agreed that hosts see the account's name
   (section 82). Does using the same link to read his channel's public list need anything
   more from him than the slide, in the UK and the EU as well as the United States?
3. The permission Google gave for the sign-in was asked for proving that a channel is his.
   Does reading the channel's public list, which needs no sign-in at all, fall under what
   Google was told, or must Google be told of this use?
4. The videos are public, but a host sees them beside a named customer and her private notes
   about him. Does that change anything for the page about a customer (section 111,
   question 3)?
5. His sign-in at Google proved once that the channel is his. If he later gives the channel
   to someone else and leaves it linked, the new owner's public videos would stand under his
   name for his hosts until he unlinks it. Is that acceptable for videos that are public, or
   must ownership be asked again from time to time?
6. May a customer under 18 never be shown this slide? (Everyone confirms being 18 or older
   at sign-up.) And if a video shows other people, is that his matter alone, as on YouTube?

## 114. A call paid partly with member time and partly by card (new, plan 169, 23 December 2026; asked for by the founder; built on the website; the phone apps follow; not yet on the live site)

The founder wants a member to be able to use the last minutes of his month when they are fewer
than his host's shortest call. The plan (`plans/169-member-time-and-card-for-one-call.md`):

- Sam is a member of Emma. He has 10 minutes left this month; her shortest call is 15 minutes.
  His box on her page offers "15 minutes: your 10 member minutes + $6.67". The missing 5 minutes cost
  her regular price, not his member price.
- It is a request, like every request by card: Emma accepts or not. At her yes his 10 minutes
  are set aside in his month, and the $6.67 is held on his card before the call and taken after
  it, by the rules every card booking has (section on bookings; the words beside the card box
  are the same, with $6.67 as the amount).
- After the call each part is settled by the time Emma was in the room. The card pays for the
  first 5 minutes of the call, his member time for the last 10. If she comes 5 minutes late, his
  card is charged nothing and his 10 minutes are used.
- Cancelling follows her cancelling rule for both parts. A late cancellation by Sam, once his
  card is held, uses his 10 minutes and charges the $6.67. If she cancels, the hold is let go
  and his minutes come back.
- If his card cannot be held in time the call is cancelled, as for every card booking, and his
  minutes come back to him.
- If his bank disputes the card payment, the bank is told that the whole call was booked for
  15 minutes, that the customer chose to pay the rest from his membership with this host, and
  that the card payment is for 5 of them.

Questions:

1. The Membership Terms describe member time as paying for calls booked with it. Should one
   sentence name this second way to use it (the last minutes of a month together with a card
   payment for the rest, as a request the host answers)?
2. The words beside the card box name $6.67 as the amount held and the most that is charged.
   They do not say that member time is used for the same call; the line above them does
   ("15 minutes: your 10 member minutes + $6.67"). Is that enough, or must the card terms themselves
   name the member's part?
3. A late cancellation costs Sam both parts: the card charge and his member minutes. Her
   cancelling rule says "the full booked price". Is "the booked price" clearly both parts here,
   or should the rule's sentence say so for such a call?
4. The missing minutes cost the regular price while he is a member with a lower price. Is one
   line in the offer enough to make that plain, given that the amount is shown before he asks?

## 115. One advertising email to a host who has gone quiet (new, plan 170, 23 December 2026; asked for by the founder; built and switched off: there is no postal address yet)

The founder wants to write once to a host who has stopped using Connect, "so we don't lose a
potential host". The plan (`plans/170-quiet-host-email.md`):

- Maya hosts from the United States. She has not signed in for 45 days, has no money waiting at
  Connect, and neither her hosting nor her account is paused. She gets one email: "Your
  followers would love to talk with you. Open a few hours and let them book a call", with a
  link to her host page. No sum of money is promised.
- Its last lines name Connect and its postal address, say "Advertisement", and give a link
  that stops such emails for good with one press and no sign-in. The link does not stop her
  call reminders or any email about calls or money. Marking the email as spam stops them too.
- She gets one more only if she comes back and goes quiet for 45 days again.
- Nothing is written or sent while Connect has no postal address to put into the email.
- Hosts in every other country get no such email.

What the builder read on 23 December 2026: the Federal Trade Commission's guide to the CAN-SPAM
Act; regulation 22 of the United Kingdom's Privacy and Electronic Communications Regulations;
Article 13 of the European Union's Directive 2002/58. Canada and Switzerland only in
summaries. Australia, Singapore, New Zealand, Japan, Hong Kong and Gibraltar not at all.

Questions:

1. Is the email as described enough for the CAN-SPAM Act: the sender's name and domain, the
   subject "Your page is still here", the word "Advertisement" in the last line, the postal
   address, and the link? Must "Advertisement" stand higher up or in the subject?
2. Which postal address may be used: must it be the registered company's, or is a registered
   post office box or private mailbox in the founder's name enough before the company exists?
3. The link stops this kind of email. The emails about hosts a person follows (section 5) and
   "a time opened" (section 93) each have a link of their own. The Act asks for a way to stop
   all marketing email from a sender. Must one link stop all three kinds?
4. Do state laws ask for more than the federal Act for such an email (California, for
   example)?
5. "Your followers would love to talk with you": is that a claim that needs proof, for a host
   whose page nobody follows yet?
6. Hosts outside the United States get nothing, because their countries ask for a yes first.
   If the founder wants to write to them too: is a tick on the "Become a host" form ("Email me
   tips about hosting") enough everywhere, and may hosts in Canada be written to without it,
   since the Host Agreement is a contract between them and Connect?
7. The Privacy Policy (draft of 24 December 2026, section 3) names "our legitimate interest in
   hosts using the Service" as the ground. Only hosts in the United States are written to. Is
   a ground under European and United Kingdom law needed at all here, and is this the right
   one?
8. A host in the United States who lives in, or has moved to, another country without changing
   her profile: is the country on her profile enough to go by?

## 116. The app in 24 more languages (new, plan 171, 23 December 2026; asked for by the founder; a plan only, nothing is built)

The founder wants the website and both phone apps in 24 languages besides English: German,
French, Spanish, Italian, Portuguese (Brazil and Portugal), Simplified and Traditional
Chinese, Japanese, Korean, Dutch, Polish, Turkish, Indonesian, Arabic, Hindi, Swedish,
Danish, Norwegian, Finnish, Greek, Czech, Hungarian and Romanian. The plan
(`plans/171-the-app-in-your-language.md`):

- The app shows the language of the person's phone or browser, or the one they chose on
  their account page; English when it has neither. The place a person is in plays no part.
- The screens, the emails and the phone notifications are translated. The translations are
  written by an AI (Fable) and, as planned, read by no native speaker before they go live.
- The legal documents (Terms of Service, Payment Terms, Community Rules, Host Agreement,
  Privacy Policy, the copyright policy, and the notices before the ID check and the face
  check) stay in English until these questions are answered. The sentence a person
  ticks at sign-up ("I am 18 or older and agree to ...") would be in their language.
- A person's language is saved on their account, so that an email can be written in it.
- What people write themselves is not translated. The word filter for messages between a
  host and a customer knows English only. Reports, refund reasons and emails to support
  reach the founder in whatever language the person wrote.
- Hosts can still be in 39 countries only. Customers can be anywhere, as today.

Questions:

1. A person signs up on German screens and ticks a German sentence, but the documents
   behind it are in English. Are they bound by them? Does the answer differ for a consumer
   in the EU or the UK, and for a host (who is self-employed)?
2. Which of the countries we work in demand consumer terms, or a whole website, in their
   own language? (As far as Fable knows, and not checked: France, and Quebec in Canada,
   have such laws.) What should the app do there while the documents are English only?
3. If the documents are translated later: may we say that the English one counts when two
   differ, and does that hold against a consumer in the EU?
4. Does offering a language count as aiming the service at that language's country, so that
   its consumer law applies and a customer there may sue at home? With this plan the app
   would speak Turkish, Hindi, Indonesian, Korean, Arabic and Chinese, among others. Should
   any language be left out for that reason?
5. The screens state rules about money: what cancelling costs, when a refund is given, that
   an amount is "held" and not yet paid. If a translation written by an AI says one of them
   wrongly, which sentence binds us: the English one or the one the person read? Should the
   screens about money and rules be read by a native speaker before a language opens?
6. Some emails are notices we owe (new terms take effect on a day; a payment failed; a
   membership renews). Must each be in the person's language, in English, or both?
7. Apple asks for "a method for filtering objectionable material" where people write to
   each other, and the UK and the EU have their own safety laws. Is a filter that knows
   English only, together with report and block in every language, enough once the app is
   offered in 25 languages? What do we owe for reports the founder can read only through a
   translator?
8. Help is given in English only. Must that be said before a person signs up?
9. A person's language is a new piece of saved data. Is one line in the Privacy Policy
   enough? Can a language ever be sensitive data (it can hint at where someone comes from)?

**Built since (24 December 2026, part 1, pieces 1a and 1b; every language is still closed, so
nobody but the founder can see any of it):**

- The sign-up, sign-in and password pages and their three emails exist in German. The
  sentence above the sign-up button is German there ("Wenn du auf „Konto erstellen“ drückst,
  stimmst du diesen Dokumenten zu: Terms of Service, Payment Terms und Community Rules.");
  the documents' names in it stay English, as the documents are, and each still leads to the
  exact version. The tick reads "Ich bin 18 Jahre oder älter." This is question 1 above,
  now with the real sentence.
- 10. A new cookie, `connect-language`. It is written only when a person presses the small
  link "Language" at the foot of a page and chooses one; it holds the language's code
  ("de") and nothing else, for one year, so that the sign-in page is in that language the
  next time. The Privacy Policy's section 12 names the cookies we set ("one that keeps you
  signed in, and short-lived ..."), and this one is not in it. Does it need a line there
  before the first language is opened, and does a cookie a person asks for by choosing a
  language need consent anywhere we work? (Fable's understanding, not checked: a cookie that
  remembers a choice the person made themselves is exempt in the EU and the UK.) The link
  is not shown while no language is open, and the page behind it writes nothing then, so the
  cookie cannot be written before a language is opened. (A second cookie of the same kind,
  `connect-language-look`, is written only for the founder's own account, to look at a
  language before it is opened.)
- 11. The emails "reset your password" and "you already have an account" go out in the
  language saved on the account they are sent to, never in the language of whoever asked
  for them. "Confirm your email address" is in the language of the page the person signed
  up on.
- 12. The step "We have updated our terms" exists in German too (the second half of piece
  1b). A person who is asked to accept a new version reads: "Wir haben unsere Bedingungen
  aktualisiert", and beside the button: "Wenn du auf „Den neuen Bedingungen zustimmen“
  drückst, stimmst du der neuen Fassung dieser Dokumente zu: Terms of Service, Payment Terms
  und Community Rules." The documents' names stay English and each leads to the exact new
  version, which is in English. Is accepting a NEW version this way good enough where the
  person cannot read the changes in their language? (Question 1, for a change of terms.)
- 13. The account page exists in German, with its lines about money: "Auf deiner Karte
  vorgemerkt; abgebucht wird am … Bis dahin kannst du stornieren." for "Held on your card;
  taken on … You can cancel until then." "Held" is "vorgemerkt" in every German sentence,
  never "bezahlt" (`docs/translating/german.md`). This is question 5 above, with the first
  real sentences about money.
- 14. The phone apps (piece 1c). The sentence beside the apps' sign-up button, and beside
  the button of "We have updated our terms", is now the same ONE sentence as on the website,
  with each document's name a link inside it to that document's exact version. Before, the
  apps showed the sentence's beginning, a colon, and the documents as a list under it. In
  German it reads as on the website (point 12 and the first point above). Is a document
  named inside the sentence as good as the list was, for showing what was accepted?
- 15. Two new things about a phone and a language. The app sends the server the list of
  languages the phone is set to, with every request (as a browser does by itself), and the
  server reads it only to choose the language of its answer; it is not saved. And the app
  keeps the code of the language in effect ("de") on the phone itself, so that its first
  screen is in that language the next time it is opened. Does either need a line in the
  Privacy Policy? (Question 9, for the apps.)
- 16. All 24 languages now exist for those screens (piece 1d, the first round of
  translating, 24 December 2026): sign-up, sign-in, the password pages, the welcome step,
  "We have updated our terms", the account page, the three emails, and the same screens in
  both phone apps. Every language is still closed. Each translation was written by an AI
  helper and read again only by that helper; nobody who speaks the language has read any
  of it. The sentences include the one beside the sign-up button, the tick "I am 18 or
  older", and the account page's lines about money. Before a language is opened: must a
  person who speaks it have read these sentences, and does it matter who (a translator, a
  lawyer of that country)? Who checks the translations is the founder's open question.
- 17. The word for "held" differs by language, and in two it is the banks' word "reserved".
  The rule given to every translator: "held on your card" must never read as "paid", and
  never as the word that language uses for a booked time. Swedish says "reserverat" and
  Danish "reserveret", which is what a bank there calls a pending charge; a booked time is
  another word in both. The full list is in
  `plans/171-the-app-in-your-language/01-the-groundwork.md`, "Piece 1d as built". Is a
  sentence about a hold on a card held to a stricter standard of wording in any of these
  countries (question 5 above)?
- 18. "Contribution" and "donation". A host's project takes "contributions". In Finnish
  the translator chose "tuki" (support) and ruled out "lahjoitus" (donation), saying that
  collecting donations needs a permit in Finland. That was not checked. Two questions: is
  that so in Finland, and does it reach a host's project on Connect, whatever the word?
  And in which of the other languages, or countries, does the everyday word for a
  contribution mean a donation in law (a charity's word, a tax word), so that it must be
  avoided there too? The word chosen in each language is in its file under
  `docs/translating/`.
- 19. A tip and a contribution now have separate sentences for "Held on your card…",
  "Paid." and "Waiting for your card." on the account page. In English they read the
  same as before, word for word; they are separate only because the two words have
  different genders in many languages. Nothing about what is charged, or when, changed.
- 20. The request box (piece 2g, 24 December 2026; nothing of it is translated yet). The
  sentences a person agrees to about their card by pressing "Request to book" are now kept
  in a group of their own: what is held and when, when it is charged, what cancelling
  costs, "End call now", the day to put a card right, that the card stays in the account,
  more time during a call, and the 14 days (29 sentences, all of the wording recorded as
  version "2026-12-i"). A round of translating can leave this group out, and then these
  sentences stay English beside a translated screen. The founder has not decided whether
  they may be shown translated before you have read them. Three questions. (a) If they are
  translated, the database still records the version of the ENGLISH wording. Is that a good
  record of what a person agreed to in German, or must the record name the language and
  keep the translated text? (b) If they stay English while the rest of the screen is
  translated, is the yes good where the person cannot read them (question 1 above)?
  (c) The sentence 'By pressing "Request to book" you allow …' names the button as the
  screen shows it, so a translated button name would stand inside an English sentence, and
  "My cards" inside "You can remove it under My cards" must match that screen's translated
  name. Any concern with either?
- 21. Two other sentences of the request box that the law or the app stores turn on. They
  are NOT in that group and will be translated with the rest of the screen unless you say
  otherwise: "A live, private one-on-one video call. It is not recorded." (the translators'
  rule: all four facts stay in every language), and the line about a host who is not a
  business ("Consumer law about buying from a business may then not apply …"). Must either
  stay English, or be read by you in each language, before that language is opened?
- 22. "Call now" (piece 2j, 24 December 2026; nothing of it is translated yet). The
  sentences a person agrees to about their card by pressing "Call now" are kept in a second
  group of their own, as in point 20: that nothing is charged now, that the card is saved
  and checked, the price for 15 minutes and by the minute, that the bank is asked during
  the call, what happens when the bank says no, that there is no fixed length, the charge
  after the call, what happens if it is not paid, removing the card, and the 14 days (25
  sentences, the wording recorded as the two versions of a call paid for afterwards). The
  three questions of point 20 are the same here.
- 23. Promises about money that are NOT in those two groups (pieces 2h to 2k). They will
  be translated with the rest of their screen unless you say otherwise. On the request's
  page: "Cancelling this request is free." and "Nothing was held or charged." In the "Call
  now" box: "If they do not, the request ends by itself and nothing is charged." and "You
  can cancel the request for free until it is accepted." On the call's page, at the step
  that holds the price on the card: "{price} is held on your card now. Nothing is charged
  until after the call, and you are never charged more than that.", "You pay for the time
  the host is in the call during the booked time. …", "If the host is late, leaves early or
  does not show up, you do not pay for that time.", "You can cancel for free until 48 hours
  before the call starts. After that, cancelling costs the full {price}, unless the host
  chooses to refund you.", and before cancelling late: "Cancelling now is past the free
  period: the full {price} is charged. The host may choose to refund you." And the
  sentences the server refuses a request or a payment with. Must any of these stay English,
  or be read by you in each language, before that language is opened? (Stripe's own card
  form now speaks the reader's language on the website; those words are Stripe's.)
- 24. More time during a call (piece 2m, 24 December 2026; nothing of it is translated
  yet). What more time costs and how it is paid, which a customer agrees to by pressing a
  choice in the bar during a call ("+5 min $6.67", "The price is held on your card when you
  ask, and let go if the host says no.", the lines about membership time, and the host's
  question "Sam asks for 10 more minutes ($13.33 more)."), is kept in a third group of its
  own (10 sentences). The three questions of point 20 are the same here, with one more:
  for these sentences NO wording version is recorded with the press (the card wording
  agreed when booking covers "more time during a call" in general). Is that enough, in
  English and in a translation?
- 25. "End call now" (piece 2n). The question that says what the press costs ("End this
  call for both of you? Nobody will be able to come back in. Your whole booked time is
  still charged, except time the host was not in the call." and its four other readings)
  is kept in a fourth group of its own (6 sentences). A fact for you beside the
  translation question: since the call screen was made simpler (plans 113 to 116), the
  screens no longer draw that question. A person presses the red button and then chooses
  between "Step out. You can come back." and "End call now, for both."; what ending costs
  is in the card wording agreed when booking (point 20) and on the receipt afterwards.
  Is that enough, or must the cost be said again at the press?
- 26. The tip's terms (piece 2p; website only). What a person agrees to before the card
  step of a tip ("You pay {amount}, once: a tip for your call with {host} on {day}.", the
  payment fee, that Connect keeps nothing, the hold of normally three days, that a tip buys
  nothing and is no donation, that giving it back is the host's decision) is kept in a
  fifth group of its own (10 sentences, the wording recorded as version "2026-12-11"). The
  three questions of point 20 are the same here.
- 27. The receipt after a call (piece 2o). Once translated, a customer reads the record of
  a charge in their language ("Charged $50.00 of the $50.00 booked.", "To be charged:
  $13.33, on …", why an amount is what it is, what was refunded and by whom), while the
  reason kept in the database and the money records stay English. Which text counts if the
  two are read differently in a dispute with a customer or a bank? And, as in point 23,
  promises about money on these screens that are in no group: under the clock of a call
  paid for afterwards ("You pay {price} per 15 minutes…", "You can pay after the call."),
  what a request for more time is refused with, and in the tip box "You pay exactly the
  amount you pick." Must any stay English, or be read by you in each language first?
- 28. The public page "Become a host" (piece 3b, 24 December 2026; nothing of it is
  translated yet). The page is what a future host reads BEFORE she applies, and it states
  what hosting costs and when she is paid: "Get paid to talk with your followers.",
  "Joining is free and there is no monthly fee.", the fee for hosting of 2% and the payment
  processing fee, "4.9% plus 30 cents in all", "Collecting your money costs 25 cents each
  time.", "You can collect the money for the call 24 hours after the call ends.", "a first
  payout typically takes 7 to 14 days", "Yes, from $1.00 for 15 minutes, in US dollars."
  Nothing is agreed to by a press on this page (the tick for the Host Agreement comes
  later, on the form), so these sentences are in no group of their own and would be
  translated with the rest. Once translated, is the page an advertisement aimed at that
  language's country, and must its statements about fees and payout times be read by you
  in each language first? Which text counts if a translation and the Host Agreement
  (English only) say a fee differently? The card a chat app makes from the page's link and
  what a search engine reads stay English. (Since 26 December 2026 the page says the fees
  in other words, with no total, and the step about the call no longer says "video":
  section 61, its last paragraph.)
- 29. The ID check's page (piece 3g, 24 December 2026; nothing of it is translated yet).
  The Identity Check Notice stays English. What a person presses and ticks under it is kept
  in a group of its own (4 sentences), so a round of translating can leave it out: the
  tick "I am doing this check myself, with my own ID. If I host calls, I am the person
  customers will see on them. If someone else manages my page, they must hand this step to
  me.", the line "By pressing the button you confirm that you have read this notice, and
  you agree that Stripe, for Creator Blvd, compares a picture of your face with your
  identity document as it describes.", and the buttons "I agree, continue to Stripe" and
  "I agree, start a new check at Stripe". What is recorded with the yes is unchanged: the
  notice's version, once per person and version, and again on the check's own line; not
  the four sentences, not the tick, not the language they were read in. Three facts for
  you: the tick's sentence stands word for word in the English notice, so a translated
  tick would no longer match the text it points to; the Privacy Policy quotes the button
  "I agree, continue to Stripe" by its English name; and the consent is to face data, which
  some laws want given in writing a person understands. May these four be translated while
  the notice is English? Must the notice then be translated too, and must the language be
  recorded?
  *Changed on 25 December 2026 (plan 176, section 124):* the tick and the long line are no
  longer on the page. The group is now the line "By continuing you agree to the Identity
  Check Notice." (the notice's name is the link), the buttons "Verify who I am" and "Start a
  new check", and the tick's old sentence, which is still sent to older copies of the phone
  app. The Privacy Policy draft of 25 December no longer quotes a button by name.
- 30. "My yearly statement" (piece 3j; website only). Once translated, a host reads her
  statement in her language. The PAGE says: "This is a summary for your own records. It is
  not a tax form. You are responsible for reporting your own earnings.", the column names
  ("Creator Blvd's fees", "Payment fees on tips", "Collection charges"), what each column
  means (among them "such a refund now lowers your share, and you owe that part back" and
  "a record of the year, not a balance"), and that a payment a bank took back is not
  included. The downloaded FILE holds less: its first line, the column names, the months,
  the names of what customers paid for, and one short notice of its own (the entry
  `fileNote` of the group "statement"); it does not carry the column explanations or the
  sentence about reporting earnings. The amounts, their order and the file's name never
  change with the language. Is a translated "It is not a tax form" enough in each country, or does a
  country expect its own wording or its own form? Which text counts if a host's tax
  adviser reads a translation differently from the English?
- 31. A host cancels a member's call (piece 3k, 24 December 2026; nothing of it is
  translated yet). What she is told before the press, about her own pay, is kept in a group
  of its own (4 sentences): "{name} gets this time back. If {name} has time left when the
  month ends on {day}, up to {amount} can go back to {name}'s card, and you are not paid
  for that part." and "{amount} goes back to {name}'s card, and you are not paid for it."
  (each also with "the member" where a name cannot be said). Nothing is recorded with the
  press but the cancelling itself: no wording version, so question (a) of point 20 does not
  arise, and the four sentences name no button, so neither does (c). Question (b) is the
  same here: if these four sentences stayed English on a translated screen, would she have
  been told clearly enough that she is not paid for that part?
- 32. Moving a booked call (piece 3p). The person who chooses one of the proposed times
  presses "Choose this time" under two sentences, kept in a group of their own: "The call
  moves to {when}." and "Everything else stays the same." They name no amount; the price
  and the cancelling rule stay those of the booking. The hold on the customer's card stays
  when it lasts until the new time; when it does not, it is let go after the move and a
  new one is placed on the same card before the new time, as for any booking that far
  ahead (a move is refused where there is no card to try). No wording version is recorded
  with the press. Is "Everything else stays the same" enough, in English and in a
  translation, where moving the call also moves the last moment for cancelling without a
  charge, and can let a hold go and place a new one?
- 33. Becoming a host and the Host Agreement (piece 3c). What a host agrees to or answers
  on her Hosting page is kept in a group of its own (17 sentences): the tick "I have read
  and accept the Host Agreement." (also with the Identity Check Notice as a second
  document; the apps word two documents "…the Host Agreement, Identity Check Notice.", the
  website "… and the …", as before), "Read the {document}", the question "Do you offer
  calls as a business, or as a private person?" with its two answers ("As a private
  person", "As a business (it is part of your work or trade, or you do it regularly to
  earn money)") and the line "People can see this where they ask you for a call. In some
  countries a customer has more rights when buying from a business.", and the box for a
  new version ("Two things we need from you", "The Host Agreement has a new version",
  "One thing we need from you", "The Identity Check Notice has a new version", each with
  its sentence). Recorded with the press, unchanged: the document, its version, the
  occasion and the time, and her answer "business" or "private". The Host Agreement
  itself stays English. Which language counts when she ticked or answered in a
  translation? Is "business or private person", which changes what a customer is told
  about his rights, safe to ask in a translation the lawyer has not read?
- 34. A host's price and cancelling rule (piece 3d). Five sentences are kept in a group of
  their own: "Customers can cancel for free", "After that they pay the full booked price.
  You can refund them.", "Any time before the start (our default)", "Until {hours} before
  the start", and "You can no longer set a price of zero. Saving this form sets your price
  for new requests to at least {lowest} per 15 minutes. Requests and calls already made
  keep their price." Nothing but her choice is recorded. Left in the ordinary group, for
  the lawyer to say whether they belong here too: the line about the country she is based
  in ("For now, hosts can only be paid in these countries. Choose carefully: your payout
  account is opened for this country. …"), "Your handle cannot be changed later. …", and
  "Your cancelling rule was saved. It applies to calls created from now on."
- 35. Connecting a social account (piece 3e). The text under each button is kept in a
  group of its own (4 sentences): under "Connect my YouTube" ("You sign in at Google and
  allow Creator Blvd to see your YouTube account … we read which channel is yours, its
  number and its @name, and nothing else. We cannot post, change or delete anything, and
  we never see your password."), under TikTok ("You sign in at TikTok, and your account is
  confirmed at once. We never see your TikTok password."), under Instagram ("You sign in
  at Meta and share the account with us …"), and the note that Instagram lets only Creator
  and Business accounts sign in. They say what we read from her account and quote Google's
  and Meta's own screens in English. Must a translation keep those quoted screen texts in
  English (Google and Meta show them in her own language), and may the promise "nothing
  else" be shown translated before the lawyer has read it?
- 36. Saving her hours (piece 3l). What a save means for calls, requests and members
  already there is kept in a group of its own (7 sentences): "Your calendar settings were
  saved. They apply to requests made from now on.", "Your hours are saved. Calls already
  booked still happen.", "Those hours were removed. Calls already booked in them still
  happen.", "Those hours were changed. Calls already booked in the old hours still
  happen.", "Your time off was added. Calls already booked in it still happen; cancel them
  yourself if you need to.", "Your hours were changed, and your members were told what you
  chose for them. Months that have started go on as they are.", and 'Hours marked "Members
  only" can be booked by your members with their membership time, and by nobody else. They
  count toward the room you have for members like any other hours.' They are shown after
  the save, not agreed to before it, and nothing records which wording she saw. Do they
  need the lawyer's reading before a translation is shown, since a host relies on "still
  happen" when she takes hours away?
- 37. "Fewer hours: what happens to my members" (piece 3n). Before she saves fewer hours
  than her members' time needs, she chooses per member, under sentences kept in a group of
  their own (11): "Offer less time: {time} a month, at their price", "Their next payment
  is still open. Pausing cancels it and pauses them at once.", 'Has an open offer of
  {time} a month. "Keep" leaves it open. "Pause" cancels it.', "Months already paid for do
  not change: this month you still owe {owed}.", the two lines about invitations that
  would be taken back and offers of more time that would be cancelled (each also with the
  names), and under the choices: "Pause: they are told by email and keep the month they
  paid for. They can resume when there is room.", 'Offer less time: they get an email to
  accept or say "No thanks". With "No thanks" or no answer, they are paused when their
  month ends. You cannot undo a "No thanks".', "You can undo a pause or cancel an
  unanswered offer in your member list, while their month runs and there is room."
  Recorded with the save: her choice per member, no wording and no version. These state
  what she still owes her members and what cannot be undone. May they be shown translated
  before the lawyer has read them, and which text counts if a translation differs?
- 38. A time kept for one person (piece 3n). Three sentences say what a press leads to
  and stand in the ordinary group, not in one of their own: "Keep a time for a past
  customer. They can book it without waiting for your answer.", "Their request for this
  time ends at once, and they are told. The time you choose is kept for them for up to
  {hours} hours: if they book it, the call is fixed without another step from you.", and before a
  kept time is removed, "This time will no longer be kept, and the person is told." For
  the lawyer to say: do they count as wording a host agrees to (then they are kept back
  with the others until read), or as plain description? (25 December 2026, the founder: the
  first of the three, "Keep a time for a past customer. They can book it without waiting
  for your answer.", is removed; the part's heading is now "A time set aside for one
  person". Two sentences are left. The rule did not change: the person can still book a
  kept time without waiting for her answer, and she is no longer told so on this page.)
- 39. Accepting a request (piece 3o). The question a host answers before a request is
  accepted stands in its own group, `host-request-terms` (3 sentences): "Accept a
  30-minute call on [the moment] for $50.00?", "Accept a call with no fixed length on [the
  moment], at $20.00 per 15 minutes?", and, only for an old request with no price,
  "Accept a 30-minute call on [the moment], for free?". With her "yes" the call is
  fixed. Nothing records which wording she saw. May it be shown translated before the
  lawyer has read it?
- 40. "Available now" (piece 3q). Two sentences under "What is Available now?" say what a
  host takes on, in the group `available-now-terms`: "The customer pays after the call.
  If their card fails, the call ends and you are not paid for up to about an hour and a
  quarter of it." and "The fixed card fee comes out of your share for each payment. A
  long call can be more than one payment." She reads them; no press records them. The
  same question as for points 36 to 38.
- 41. The question before a photo is checked (piece 3f), group `photo-terms` (3
  sentences): the title "Before my photo is checked", the question "Before anyone sees
  your photo, our copy of it is checked automatically, to keep out pictures that break the
  rules. For that check our copy is sent, without your name or anything else about you, to
  these companies: OpenAI, Microsoft (Azure AI Content Safety) and Sightengine. Do you
  agree to that?", and the button "I agree". Two things for the lawyer. First: nothing is
  recorded on the server with the press, and no version of the wording; the phone keeps
  one mark per person. Second, noticed while moving it: only the phone apps ask this. The
  website sends a picture to the same three companies with no question and relies on the
  privacy page. Should the website ask too, and should the "yes" be recorded with the
  wording's version? May the question be shown translated before the lawyer has read it?
- 42. Changing her country, and a move (piece 3h), group `country-terms` (5 sentences):
  what she reads before she presses ("You can change this at once because you have not
  been paid through Creator Blvd yet. …", "Stripe never changes the country of a payout
  account. So a move means a second payout account, for your new country. …") and the
  three questions "Change your country?", "Start your move?", "Cancel your move? The new
  payout account is closed. Nothing else changes." What she reads AFTER a move (where her
  earnings go now, the earlier account) stands in the ordinary groups `country` and
  `payouts`: for the lawyer to say whether those belong with the agreed wording too.
- 43. The fee in words (piece 3h), group `fee-terms` (26 sentences): the fee rule in each
  reading ("The fee is 4.9% plus 30 cents per paid call: Creator Blvd's fee for hosting is
  2%, and the card payment company, Stripe, has a payment processing fee of 2.9% plus 30
  cents."), the worked example under her price, the short line "At $25.00 per 15 minutes
  you get $23.47.", the three sentences for the six countries where she is paid in her own
  name, and the four about being paid in her own currency. These sentences were glued
  from pieces before and are whole sentences now; English reads to the letter as before.
  A translation of a fee sentence is a statement about money: may it be shown before the
  lawyer has read it, and which text counts if a translation differs?
- 44. "My earnings" (piece 3i), group `earnings-terms` (58 sentences): the rules behind
  "Fees and how I am paid" (collect once every 24 hours, when money is ready, a member's
  month), why she cannot collect yet, what a press on "Collect earnings" sends and costs
  with its question "Are you sure?" and "Yes: Collect earnings", why a line still waits
  (11 reasons), what her last collection did (19 readings), and the answers to a press.
  The same two questions as for point 43.
- 45. The connection check (plan 171, part 4, piece 4j), group `connection-terms` (2
  sentences), said by the phone apps before and while a check runs: "About 12 seconds. The
  check sends your camera's picture to the video service. Nobody sees it, and {app} does not
  keep it. Your microphone is not used." and "Your camera's picture is being sent to the
  video service for this check. Nobody sees it, and {app} does not keep it." The website's
  check uses no camera and says none of this. No yes is asked for and nothing is recorded;
  the phone asks its own question for the camera. English reads to the letter as before.
  Is a sentence enough for sending a person's picture to the video service for a test, or
  does it need a yes of its own? And may it be shown translated before the lawyer has read
  it? A line beside it that only tells a person to switch the camera on ("The check needs
  your camera's picture…") is not in this group.
- 46. Joining a membership (piece 4b), group `membership-terms` (7 sentences): the six
  sentences a person agrees to before joining and the tick box's line
  (`src/lib/membership/terms-words.ts`). What is recorded with a joining is the wording's
  version (`MEMBERSHIP_WORDING_VERSION`), never the text, and neither changed. If a person
  reads these in a translation and ticks, which text did they agree to, and may a
  translation be shown before the lawyer has read it?
- 47. "Cancel within 14 days" (piece 4b), groups `fourteen-days-terms` (2) and
  `fourteen-days-refusals` (17) (`src/lib/membership/fourteen-days-words.ts`): what stops a
  request that is on record for now, and every answer a member gets when a request to
  cancel within 14 days cannot be carried out. The second group is named as refusals, but
  each sentence tells a person about a right the law gives them: a translation round must
  leave both groups out until the lawyer has answered. May they be translated at all
  before that?
- 48. A member's own pages (piece 4b), group `member-terms` (126 sentences,
  `src/lib/membership/member-sentences.ts`): the invitation, what the membership is, the
  card step, a started month, whether it renews, "Keep my membership", cancelling, "Cancel
  within 14 days", the days between two months, a payment that did not go through, a pause
  and what resuming brings, the end, an offer of less or of more time, the receipts with
  the eleven "not charged" sentences and the pay-backs, paying an unpaid month, and the
  notices after a step. Every one says what is charged, held or paid back, and when. The
  same two questions as for point 43.
- 49. Refunds (piece 4f), group `refund-terms` (62 sentences,
  `src/lib/home/refund-words.ts`): who decides a refund and until when (16), the questions
  before an answer that cannot be changed (15), and the app's own answer with its evidence
  from the call's connection (31). The same two questions as for point 43; and for the
  third part, is a translated statement of the evidence safe to show?
- 50. A bank dispute (piece 4h), group `dispute-terms` (10 sentences,
  `src/lib/disputes/page-words.ts`): the host's choice between fighting a dispute and
  giving the money back, what each means, and until when. What the bank itself reads
  (`src/lib/disputes/proof.ts`, `evidence.ts`) stays English always.
- 51. Money owed back (piece 4h), group `owed-terms` (24 sentences,
  `src/lib/disputes/owed-words.ts`): when an amount is taken from a host, from where, after
  which notice, that she can object and what an objection does. The same two questions as
  for point 43.
- 52. A message that was not sent (piece 4e), group `messages-terms` (1 sentence,
  `src/lib/conversations/terms-words.ts`): "Your message was not sent. It has words that
  {app} does not allow…", said when the word filter holds a message back. The filter knows
  English words only, so a message in another language passes it unread. Is the sentence
  still right for a reader of another language, and may it be shown translated before the
  lawyer has read it?
- 53. A host's project (piece 4k, website only), group `project-terms` (13 sentences,
  `src/lib/projects/terms.ts`): when contributions are collected and why not yet, a paused
  monthly contribution, an amount that is held or disputed, her share that was sent, a
  refund she gave, what ending and what removing a project means with their "yes", the rule
  for pictures, what changing her country does to a project, and the line beside
  "Contribute". The same two questions as for point 43.
- 54. Contributing and a tip's own page (piece 4k, website only), group
  `contribution-terms` (26 sentences, `src/lib/contributions/contribution-terms-words.ts`).
  Lines 34 to 45 of that file are the wording a contributor agrees to, recorded by its
  version ("2026-12-24", unchanged), moved letter for letter: what is paid once or every
  month, that the amount is first held, what a bank can shorten, that it supports a person
  and is no charity, who decides on giving back, stopping at any time, and the tick box.
  The rest says what is charged, held and refunded on the pages themselves. Three of the
  sentences read the same as three of `tip-terms` and are kept apart, because each agreed
  wording has its own version. If a person reads the recorded wording in a translation and
  ticks, which text did they agree to?
- 55. A member's booking (piece 4c). Group `member-book-terms` (12 sentences,
  `src/lib/membership/book-sentences.ts`, lines 80 to 100): what pressing "Book" does with
  member time (booked at once, the month's first booking takes the held payment, what is
  used), the "End call now" rule, the four cancelling rules with their times, what happens
  when the month ends, and a booking that waits for its month's payment. Group
  `member-time-terms` (22 sentences, `src/lib/membership/time-sentences.ts`, lines 119 to
  155): what an invitation costs, the held month, unused time, what each part of a call
  with member time and the rest by card costs and what cancelling it does, and what
  cancelling did. No recorded version changed. The same two questions as for point 43.
- 56. A host's own membership (piece 4d), group `host-membership-terms` (47 sentences,
  `src/lib/membership/host-sentences.ts`, lines 164 to 237): what members pay and what she
  receives, the fee and a lowered price, what pausing does (now, after the month, an unpaid
  month), the warning before she ends a membership, an offer of less or of more time, and
  what switching the membership off does. Nothing is recorded when she presses. The same
  two questions as for point 43.
- 57. Reports (piece 4g), group `report-terms` (20 sentences,
  `src/lib/safety/report-sentences.ts`, lines 88 to 121): what a report is about, that
  nothing is charged while a report "Someone else took my call" is looked into and when a
  refund follows, what a report's picture is used for and how long it is kept, and the
  lines of a payment that waits for the report. A report's reason and text are saved as
  sent and are read by the founder in the language they were written in. The same two
  questions as for point 43; and: is a promise such as "you are not charged while we look
  into it" binding in the wording of the translation a person read?
- 58. Blocking (piece 4g), groups `block-terms` (8 sentences,
  `src/lib/safety/block-sentences.ts`, lines 60 to 74) and `block-web-terms` (2 sentences,
  `src/lib/safety/block-web-terms.ts`, website only, because they name a monthly
  contribution): the question before a block, which says that a block costs what
  cancelling costs (calls past their free time are charged in full), that a membership or
  a monthly contribution between the two ends, and what blocking again does. The same two
  questions as for point 43.
- 59. The face check (piece 4g), group `face-check-terms` (5 sentences,
  `src/lib/safety/face-sentences.ts`, lines 37 to 43): why it is asked, the sentence a host
  agrees to, and what she can do without it. The Face Check Notice itself is a legal
  document and stays English with the other legal pages; its recorded versions are
  unchanged. If she agrees under a translated
  sentence that names an English notice, is the agreement as good?
- 60. Deleting an account (piece 4i), groups `delete-account-terms` (27 sentences,
  `src/lib/profiles/delete-words.ts`, lines 88 to 153) and `delete-account-web-terms` (3
  sentences, `src/lib/profiles/delete-web-terms.ts`, website only: contributions and a
  project): what is removed at once, what is kept and for how long, what happens to calls
  still to come, to a membership and its members, to earnings not yet collected and to a
  request under "Cancel within 14 days", the tick and the button of the step that cannot
  be undone. Nothing is recorded when "Delete my account for good" is pressed. The same
  two questions as for point 43.
- 61. A paused account (piece 4i), group `paused-account-terms` (21 sentences,
  `src/lib/safety/paused-words.ts`, lines 36 to 64, website only): what a paused person
  can still do, the reason of the pause as a person reads it (five saved reasons and the
  twelve rule titles, looked up; the record keeps its English), and how to say it was a
  mistake. A reason the founder typed is shown as she typed it. The twelve rule titles also
  stand in the rules of the terms: once translated, a reader sees a rule's title in their
  language beside English terms. Is that acceptable until the legal pages are translated?
- 62. Emails, the app's own messages, phone notifications and calendar entries in the
  receiver's language (plan 171, part 5). Until now every email was English. They can now
  be written in the language the person chose, once the founder opens that language and
  the emails are translated into it; until then a person gets English, the whole email.
  What is written is kept as written: an email, a message or a calendar entry is not
  rewritten when the person changes their language later, and the founder's own page of
  sent emails shows each one in the language it was written in. Notices to the founder
  stay English. Three questions that hold for every point from 63 to 70: (a) when a
  notice that sets a deadline, states an amount or says what happens next is sent in a
  translation, which wording counts, the translation the person received or the English
  it was translated from? (b) must such a notice also carry the English, or a line that
  says the English version governs? (c) is it enough that the record keeps the words as
  sent, in the language sent? Each group below ends in "-terms". The app writes
  to a person in their language only once the emails' greeting is translated into it, so as long as these questions are open a round of translating leaves the
  emails out, and every email, message, notification and calendar entry stays English as
  a whole (no email that is half translated).
- 63. Emails about bookings (piece 5b), group `booking-email-terms` (31 sentences,
  `src/lib/booking/email-words.ts`, lines 148 to 214): what is held and not charged, the
  cut-off by which a card must be confirmed and what happens after it, the cancelling
  rules as an email states them, a payment that is owed, and the three lines about the ID
  check a host must pass before she can accept. And about kept, proposed and moved times
  (piece 5c), group `times-email-terms` (8 sentences,
  `src/lib/booking/times-email-words.ts`, lines 82 to 98): until when a kept or proposed
  time stands, what happens to the request and the card when it ends, and that the hold
  is made again after a move.
- 64. Emails about memberships (piece 5d), group `membership-email-terms` (112 sentences,
  `src/lib/membership/email-sentences.ts`, lines 133 to 334): the receipt of a month, a
  payment that failed and its deadline, a pause and its reason for the member and for
  the host, an ended membership with the note about cancelling within 14 days, what is
  paid back and how, an invitation and its end, a stopped and a restored renewal, a lower
  price, an offer of less or more time and its outcomes, and the reminder before a month
  ends (the notice of the next payment). The reminder is dropped before sending when
  what it says is no longer true; that check compares saved facts (amount, minutes,
  offer, reason), not the words, so it works the same in every language.
- 65. Emails about refunds (piece 5e), group `refund-email-terms` (24 sentences,
  `src/lib/refunds/email-sentences.ts`, lines 76 to 127): the host's deadline to answer
  in each of its forms and the reminder, the answer and where member money goes, the
  app's own answer, a request that was closed or answered with no, a refund on its way,
  and member time given back. The emails also carry sentences of `refund-terms` (point
  49).
- 66. Emails about bank disputes (piece 5f), group `dispute-email-terms` (27 sentences,
  `src/lib/disputes/email-words.ts`, lines 107 to 168): for the host, the deadline to
  choose and what happens without a choice, what is held, what the bank decides, and the
  take-back after a message and 14 days; for the customer, what they cannot start while
  the dispute is open, that a membership ends, and what each ending means. And about
  money owed and taken back (piece 5g), group `takeback-email-terms` (54 sentences,
  `src/lib/disputes/takeback-email-words.ts`, lines 88 to 203): what is owed or taken,
  how the amount is worked out, from when it is taken (14 days, 3 days), her way to
  object and that an email alone stops nothing, what is no longer owed, what is settled,
  money that is hers again ("That money is yours."), and a lowered amount. These are the notices the 14 days run from: question (a) matters most here.
- 67. Emails about money to a host (piece 5h), group `payout-email-terms` (37 sentences,
  `src/lib/payments/payout-email-words.ts`, lines 81 to 163): why the app sent her
  earnings by itself (after 90 days, a reminder at 75), what was sent and what was not,
  the collection charge, when the app tries again, what Stripe pays and in which money,
  what she must put right at Stripe, and the new top price with the requests it applies
  to.
- 68. Emails about contributions and tips (piece 5i, website only), group
  `contribution-email-terms` (52 sentences,
  `src/lib/contributions/contribution-email-words.ts`, lines 140 to 225): a monthly
  contribution agreed, the hold, a failed payment, nothing charged, a refund, a pause, an
  end. The email that confirms a monthly contribution quotes the box the person ticked.
  The record keeps the box's version, not the language it was shown in. So the email
  quotes today's version in the receiver's language at the moment the email is written,
  and an older version in English, as recorded. Is that the right text to quote, or
  must the language shown at the tick be recorded too?
- 69. Emails about safety, pauses, profile decisions and deleting (piece 5j), groups
  `safety-email-terms` (51 sentences, `src/lib/safety/email-words.ts`, lines 45 to 141)
  and `profile-email-terms` (23 sentences, `src/lib/profiles/email-words.ts`, lines 58 to
  81, with the two deleting emails in `src/lib/profiles/delete-words.ts`, lines 281 to
  308): the outcome of a report, a reminder of the rules, a paused account and what the
  pause stops, the warning about low ratings, the face check before a host's calls, an
  ID used for another account, a host who is not taking calls after missed calls, a page
  approved, declined or suspended, an account taken off, closed or deleted, and what was
  removed. A reason the founder typed is written as typed; a rule's title is written in
  the receiver's language beside English rules (as point 61). One gap, left as it is: a
  person whose deleting takes more than one round has their language removed first, so
  the last email ("Your details have been removed from …") can be English for someone who read
  everything else in their language. Is that acceptable?
- 70. The emails that are switched off (piece 5k): to followers, "Notify me" and a quiet
  host. They stay off until there is a postal address. Their wording that United States
  advertising-email law asks for can be translated like the rest: "Advertisement. To stop
  emails like this: {url}" (`quiet-host-email-terms`,
  `src/lib/profiles/quiet-host-email-words.ts`, line 33), "Stop telling me about {host}:"
  (`wait-email-terms`, `src/lib/waits/email-words.ts`, line 45), and the four lines under
  a follower email (why the person gets it, how to stop it; group `email-frame`,
  `src/lib/email-frame-words.ts`). The postal address line itself is written unchanged in
  every language. May the word "Advertisement" and the how-to-stop line be translated for
  a receiver in the United States who reads another language?
- 71. The phone's own questions (part 7, piece 7b). When the app first needs the camera or
  the microphone, an iPhone asks in its own box and shows our sentence that says what it is
  for: "Creator Blvd uses the camera during a one-on-one video call, so the person you are
  talking to can see you, and for a connection check that you start yourself, and to take
  your profile photo if you choose to." and "Creator Blvd uses the microphone during a
  one-on-one video call, so the person you are talking to can hear you."
  (`src/lib/home/phone-question-words.ts`; the same two sentences stand in `mobile/app.json`).
  A later version of the app can show a translation of them to a person whose phone is set to
  one of the app's languages (group `phone-questions`; nothing is translated yet, and no build
  names a language yet). They say what the Privacy Policy says about the camera and the
  microphone, and the Privacy Policy itself stays English. May these two sentences be shown
  in our own translation, or must a translated one be read by you first, like the wording a
  person agrees to?

## 117. The screens say "thank-you", the terms say "tip" (new, 23 December 2026; decided by the founder; built on the website)

The founder: "people have a lot of negative feeling with tip", and he likes "Send {host name} a
thank-you" more. So the screens that invite a customer after a call no longer say "tip":

- The box under the stars is headed "Send Hana a thank-you" (before: "Thank Hana with a tip"),
  and its button reads "Continue" (before: "Give a tip").
- The small link for somebody who has not rated reads "Send a thank-you" (before: "Give a tip").
- The next page is headed "A thank-you for Hana" (before: "A tip for Hana").
- The box before $100 or more reads "You are sending Hana Host a thank-you of $150.00."
  (before: "a gratitude of").
- A refused amount reads "The largest amount is $500." or "The smallest amount is $2."
  (before: "The largest tip", "The smallest tip").

Everything else still says "tip": the Payment Terms (section 11.5) and the Host Agreement
(section 6.3); the sentences on the next page, which the customer reads before the card step
and whose version is saved with the payment ("You pay $5.00, once: a tip for your call with
Hana on December 20." and "A tip is a thank-you for a call that has taken place. It does not buy
another call or any promised reward, and it is not a donation to a charity."); the line on the
call's page afterwards ("Your tip for Hana: $5.00"); the list on the customer's account page
("Tips you gave"); the emails; and a host's earnings and statement. Nothing about the money
has changed: the amounts, the fee that comes out of it (section 70), the three days it is only
held, and who may give it back.

Questions:

1. The invitation says "thank-you"; the sentences he reads before paying, and the terms, say
   "tip", and one of those sentences joins the two words ("A tip is a thank-you for a call that
   has taken place"). Is that enough for the terms' rules about a tip to bind a customer who
   pressed "Send a thank-you"? Or should the Payment Terms name the word the screens use?
2. Does calling it a "thank-you" change what the payment is in law? It is still more money
   for a call that took place, and the host's income. Could the word make it look like a gift
   (for tax, for consumer law, or for the app stores' rules: Apple's guideline 3.2.1(vii)
   says a gift connected to a service must be paid through the store; tips are not in the
   phone apps today)?
3. With the amounts in sight nobody can take the box for a message. The small link "Send a
   thank-you" has no amount beside it; pressing it only opens the box with the amounts, and
   nothing is paid before the next page and the card step. Is that clear enough under the
   rules against misleading a customer?

## 118. Points raised by the review of 23 December 2026 (new, 23 December 2026)

At the founder's request every section of this file was researched a second time, at the source
(the laws, the regulators, the courts, and how comparable companies word the same things), and
seven documents got a new version (2026-12-23; the Privacy Policy 2026-12-25). The answers, the
wording and the links are in `docs/legal/lawyer-review-2026-12-23/`; its `README.md` is the way
in. None of it comes from a licensed lawyer. These are the questions that review itself raised
and could not settle:

1. **Hosts in the European Union and the app's own pauses.** Directive 2024/2831, Article
   10(5), says a decision to restrict or suspend an account "shall be taken by a human being".
   Is Connect a "digital labour platform" under the law of each EU country that has adopted it?
   If so, the pauses the app makes by itself (after reports, a low star average, two missed
   calls, 14 days away) may not run for hosts there. (g1, section 62; g7a, section 15; g7b,
   section 26.)
2. **The button that books a paid call, for customers in the United Kingdom and Europe.** The
   Consumer Rights Directive, Article 8(2), and UK regulation 14 bind a consumer only if the
   button itself names the payment. "Choose this time", "Request to book", "Book this call" and
   "Call now" do not. Does this reach a request that a host must still accept, and a call now?
   (g3, sections 79 and 95.)
3. **"Business or private person" folded under "Full details".** Is that enough under Article
   6a of the same directive, and is "do not apply" the right statement of what a customer of a
   private host loses? (g1, section 74.)
4. **A card kept with no tick box, and the 14-day sentence with no tick,** for customers in the
   United Kingdom and Europe. (g2, sections 76 and 94.)
5. **The introduction video and the count of a post's "views"** under Article 5(3) of Directive
   2002/58 and UK regulation 6: both use the visitor's device without a yes. (g5, section 85;
   g4, section 110; g7b, section 39, for visit counting.)
6. **Advertising email.** Must one link stop all three kinds (15 U.S.C. 7704(a)(3))? Is a
   post office box in the founder's own name a valid address before the company exists? Is a
   host's invitation email "commercial"? (g6, sections 93 and 115; g3, section 100.)
7. **YouTube's API terms and Developer Policies** for a player shown without a key: the "made
   for kids" look-up, the 30-day rule for stored names and pictures, no box over the player,
   and "agree to a privacy policy" (met by one confirming sentence in the Terms, 4.5, while the
   Privacy Policy stays shown and not accepted). (g5, sections 56 to 58; g4, section 78.)
8. **Stripe's terms for the identity check** against sending the selfie to Amazon for the face
   check before a call. (g4, section 49.)
9. **AI readers on host pages.** A host's account name reached Connect through her sign-in at
   Google, Meta or TikTok. Is her express agreement in the Host Agreement (13.8) enough to hand
   her page to readers that only collect training text? (g5, section 112.)
10. **Money that cannot be paid.** A refund that cannot reach a card, a payout that comes back:
    which state's unclaimed-property law reaches it, who reports it (Connect or Stripe), and is
    notice by email enough? When may the founder press "Nothing is owed"? (g2, sections 80 and
    81; g7b, sections 30 to 32a.)
11. **A higher monthly amount accepted late in a month,** against the notice periods of
    California (Business and Professions Code 17602) and New York (General Business Law 527-a).
    (g2, section 83.)
12. **A block that costs the late-cancellation charge:** the box a host sees says "cancelled at
    no charge" when she is also the customer of a booked call; and a call booked before the
    rule was accepted. (g2, section 88.)
13. **The arbitration section as changed:** the way out to court for many claims at once, 45
    days to pay a fee, the offer-to-settle rule, the state exceptions to the one-year limit,
    and whether the chosen provider will run the stages as written. (g8, C3.)
14. **The narrower carve-out for injury caused by negligence** (Terms 17.3): it now applies
    only where the law requires it. Safer or riskier before a judge than the old wording? (g8,
    C4.)
15. **Tax from the first host abroad:** the yearly report of EU hosts' earnings (DAC7), VAT on
    Connect's fee to a private host in the EU or the UK, and whether a tax office could treat
    Connect as the seller of the calls. (g7a, section 6.)
16. **Tips worded as an extra payment for the call** (Payment Terms 11.5 and 12.4), so that
    "agent of the payee" covers them: does that bring a tip into a host's VAT or sales tax?
    And contributions, which buy nothing: are they covered at all? (g7a, section 11.)
17. **The app in other languages over English-only agreements,** in Germany, France and Quebec
    above all. (g3, section 116.)
18. **The picture on the page for creators:** a release from both people, or, if a tool made
    it, New York's rule that an advertisement must say so. (g5, section 72.)
19. **Age.** The phone stores' age-group signal under the laws of Texas, Utah, Louisiana and
    (from 1 January 2027) California; and the United Kingdom, where a tick is not an age check.
    (g7a, section 1; g3, section 46.)
20. **A request with words that cannot be reported in the app,** against Apple's guideline 1.2
    and Google Play's rules. (g3, section 86.)

**Raised by the second round of the same review** (the hunt for edge cases, 24 December 2026;
the cases are in the `edge-` files and what went into each document in the `applied2-` files of
the same folder):

21. **A visitor with no account** (Terms 1.4a). The Terms now say they bind a person who only
    looks at the website, and a company that copies it while signed out. United States courts
    hold a visitor to terms only when the notice was in plain view; the link stands at the foot
    of the page. How far does the clause reach?
22. **Money that waits for hosts** (Host Agreement 5.4a): not held in trust, not kept apart,
    any interest is ours, and paid only when and as far as Stripe or a bank releases it. Does
    that fit "agent of the payee" and the money-transmitter laws?
23. **One running account between a host and Connect** (Host Agreement 9.4a, 9.4b), written so
    that what she owes is taken off what she earns also in her bankruptcy (recoupment); interest
    of 1% a month on a debt, and a collection agency's charge (9.4). Which of these holds in
    each host country, and under the consumer law of a host who is a private person?
24. **A fee on payment taken outside Connect** (Host Agreement 14.4). A fee, or a penalty a
    court will not enforce?
25. **A customer still owes after his bank decided a dispute for him,** with the bank's dispute
    fee on top (Payment Terms 9.7, 4.4a). The card companies' rules, the state debt-collection
    laws (Connect "takes it for the host"), and consumers in the United Kingdom and Europe.
26. **A card charged later without a new yes,** within 3 days for a charge that went wrong and
    within 120 days for money paid by mistake (Payment Terms 14.1, 9.6a), against the card
    companies' rules.
27. **The ban on threatening a bank dispute to get a refund** (Terms 8.2). A customer with a
    real complaint may say so honestly; does the ban reach too far?
28. **A user dies or loses capacity** (Terms 24.4; Host Agreement 17.3a; Payment Terms 14.5).
    Nobody inherits an account or its messages. The states' laws on a dead person's online
    accounts were read only in part.
29. **A person under 18 who lied** (Terms 9.5, 18.1). The adult whose card or device was used
    answers for it; the child is still not bound.
30. **One limit of liability for everyone together,** which also covers the founder, investors,
    staff, the companies Connect uses and the next owner (Terms 17.8, with 19.2, 20.3, 25.6).
31. **The day a company takes over, and a sale** (Terms 25.4; Host Agreement 19.3): every
    agreement, acceptance, debt and consent passes without asking again, and the founder drops
    out. And the people who used the trial (Terms 1.7; Host Agreement 1.4).
32. **The arbitration section after the second round:** what a court decides (20.3), the fees
    and the offer to settle (20.7), many claims at once and what happens when a part fails
    (20.8, 20.11), court orders (17.7, 20.4), and a host's fresh 30 days to opt out when she
    first accepts the Host Agreement (19.1).
33. **Money that is owed is outside the one-year time limit, both ways** (Terms 21.3).
34. **Advertising with a host's name and picture,** now her written consent, with her right to
    opt out of new advertising (Host Agreement 13.2), against New York's and California's laws
    on the use of a person's name and likeness.
35. **Private things a customer chooses to write** in a request or a message, for example about
    his health (Terms 10.4a; Privacy Policy 2.4 and 10). Is wording inside the Privacy Policy
    enough?
36. **The mark of an ID of an account Connect closed** is kept with no end date (Identity Check
    Notice 5; Privacy Policy 7). Which period is lawful?
37. **A user pays what it costs Connect to answer a subpoena in his own dispute** (Terms 19.4),
    against the states' rules on what a witness may charge.
38. **A plain mistake on a screen** (Terms 25.16; Host Agreement 6.1a, 18.8): the customer pays
    the true price only if he knew or must have seen the mistake; otherwise the host bears the
    difference.
39. **New terms and a call already booked** (Terms 23.2, 23.3; Payment Terms 15): the call keeps
    its price, cancelling rule and refund rules only, and a person who does not accept the new
    version cannot enter it.
40. **The Copyright Policy now promises nothing** to a person without an account beyond what a
    law sets (sections 5, 6, 8), and a person who finds a security flaw is told "we do not
    intend to take legal action" (Terms 8.3).
41. **The Face Check Notice says "Your account is not paused because of it"**, while a booked
    call a host could not enter because of the face check can count as a missed call (Host
    Agreement 17.2a), and two in a row stop her hosting. The notice is in use and was not
    changed.

**Raised by Astra's own check of the finished versions** (24 December 2026;
`docs/legal/lawyer-review-2026-12-23/astra-check.md` holds its answer whole and what was done
with each point). These are the points that were not taken, or taken only in part, and that a
licensed lawyer should weigh:

42. **Many claims at once** (Terms 20.8, 20.11). If the arbitration provider will not run the
    staged process, the claims go to court. Astra would keep them in single arbitrations
    instead; the builder kept the way out to court, because a fee for each of thousands of
    arbitrations is the larger danger. Which is right for Connect?
43. **Public injunctions** (Terms 20.6): that one remedy goes to court after the arbitration of
    everything else. Is the wait a risk under California's McGill decision?
44. **"WE MAY KNOW THINGS ABOUT ANOTHER USER THAT YOU DO NOT ... WE HAVE NO DUTY TO TELL YOU"**
    (Terms 16.4; Host Agreement 18.5), the founder's own clause. Astra warns that a claimant
    would quote it in a case about an injury, and that the protection for what users post does
    not cover a failure to warn (Doe v. Internet Brands). Keep it, or reword it?
45. **The whole of the loss from an interruption or a fault is excluded** (Terms 17.1), beside
    the limit of US $100. Too wide to stand together?
46. **A person who does not accept new terms cannot enter a call booked before** (Terms 23.2).
    The text now says he can cancel in time or write to us. Is that enough against the charge
    that the acceptance was forced?
47. **A separate page on consumer health data for Washington.** The founder decided on
    4 December 2026 that there is none. Astra would reopen that: the Privacy Policy itself says
    that what people write about their health may count.
48. **The offer to settle in an arbitration** (Terms 20.7) no longer moves any fee onto a
    customer (California Code of Civil Procedure 1284.3). Could a narrower rule that still
    deters be kept?
49. **The Identity Check Notice no longer names a project; it points to the Host Agreement**
    (the founder, 24 December 2026). The draft of 23 December said in section 1 that a host
    who has not passed the check cannot "accept a request for a call, switch on "available
    now", offer a membership, start a project, or keep or propose a time for someone." The
    phone apps show this notice whole, above the button that starts the check, and the apps
    may say nothing of a project (the app stores' fee rules). The website and
    the apps must show the very same text, because a person's agreement is kept as the
    notice's version. So the sentence now ends: "... offer a membership, keep or propose a
    time for someone, or do the other things section 2.1 of the Host Agreement names." The
    Host Agreement, section 2.1, still names "start a project", and the website still refuses
    a host who tries before the check. The draft was corrected in place: it had never been on
    the live site, so nobody had agreed to it. Is a pointer to another document enough in a
    notice that is also our written policy on face data and the text a person agrees to before
    the check, or must the notice itself list everything that waits for the check? And does
    it matter that a person reading it in a phone app has to open the Host Agreement on the
    website to see the rest?

## 119. No email about a coming version of an agreement (new, 24 December 2026; decided by the founder; built)

**What changed.** Until now, everyone a coming version concerned was emailed once, at least 30
days ahead for a published version ("Our Terms of Service will change on ..."). The founder
decided there is to be no such email at all: "next time the user logs on, he will have to
agree on the app the new agreements, just like Uber. we do not bother them with an email".
What is left: a notice on the document's own page at least 30 days before the day, with a
link to the new version and a short summary (one for every version that is coming, not only
the next), and one screen with one button the next time the person opens the Service on or
after the day (section 51). Nobody can go on using the Service without pressing it. **That
screen comes only for the documents a person accepts:** the Terms of Service, the Payment
Terms, the Community Rules and, for a host, the Host Agreement. A new Privacy Policy or
Copyright Policy brings no screen: its only announcement is now the notice on its own page.

**The words that changed** (newest drafts; none of them had been online):

- Terms 23.2: "we show a notice on that document's page on the Service at least 30 days before
  it takes effect ... We do not send an email about it." The 30 days count from the day the
  notice is first shown. The fallback "using the Service after the day the new version took
  effect counts as accepting it" stays, without "having been told of it by email".
- Terms 20.10: a change to the arbitration section can be rejected "within 30 days after the
  day you accept the version that contains it; this section as you had accepted it before
  then keeps applying to you". It was "within 30 days of our notice", and the notice was the
  email. Counted from the acceptance, the 30 days cannot run out before the person has seen
  the change (my choice; Astra's point).
- Terms 15.1: agreements and notices are given "by email or on the Service" (it said "and").
- Terms 25.8: notices go to the account's email address, "except the notice of a new version
  of these documents, which we show on the Service (section 23.2) and which counts as given
  when it is first shown there".
- Host Agreement 6.7 and 19.2: the same for a change of the agreement and of our fees.
- Privacy Policy 13: "we tell you before it takes effect, by a notice on the Service."

**Questions.**

1. Is a notice on the document's page, which a person only sees if they open that page, enough
   notice of a change, given that every person must then accept the new version on a screen
   before they can use the Service again? Does the answer differ for the arbitration section?
2. **Hosts in the European Union and the United Kingdom.** The rules for online platforms and
   their business users (Regulation (EU) 2019/1150, article 3, and the United Kingdom's kept
   version) ask that a business user is told of a change to the terms "on a durable medium",
   at least 15 days ahead. A page on the Service may not count; an email does. Must hosts
   there still be emailed? The same for a change of our fees (Host Agreement 6.7).
3. The fallback sentence (use after the day counts as accepting): without an email, does it
   still help, or should it go?
4. Someone who joins less than 30 days before a version's day is told nothing ahead; they
   accept the new version on its day. Is the sentence about "the shorter notice" still right?
5. A customer with a membership or a monthly contribution that renews: does the law of any
   place we serve ask for a direct message before a change to it (Payment Terms)?
6. **The Copyright Policy and the Privacy Policy.** The Copyright Policy is part of the Terms
   (Terms 1.3), but a new version of it alone asks nobody to accept anything, and nobody is
   emailed any more: someone who never opens its page learns nothing of the change. Should a
   new Copyright Policy bring the accept screen too? And for the Privacy Policy: where personal
   information is to be used for a new purpose, must the person be told directly before that
   use begins (GDPR articles 13(3) and 14(4)), also someone who does not open the Service?
7. **People in the European Union generally** (Digital Services Act, article 14(2)): is a
   significant change to the terms "informed" to them by a notice on the document's page and
   the accept screen, also for a change that brings no screen?
8. **The arbitration section's new clock (Terms 20.10).** The 30 days to reject a change run
   from the day the person accepts the version that contains it. Is it clear enough which
   version of section 20 holds for something that happens between that acceptance and the
   rejection? (The first opt-out, Terms 20.9 and Host Agreement 19.1, is not touched.)
9. **When the 30 days begin.** The app refuses a published version added to its code less than
   30 days before its day, but the notice is seen only once that code is online. The founder
   puts new code online by hand; a version must go online the day it is added.


## 120. Headings and buttons say "My" and "I" (new, 24 December 2026; asked for by the founder; built on the website and in the phone apps)

**What is built.** The founder wants the app to say "I" and "my" wherever the person is the
one speaking. Headings, menu names, buttons and small labels changed: "Your account" is now
"My account", "Your cards" is "My cards", "Hosts you follow" is "Hosts I follow", "Projects
you support" is "Projects I support", "Share your link" is "Share my link", and so on.
Sentences in which the app tells or asks the person something, emails, notifications and the
legal documents themselves still say "you".

**Where this touches agreed words.** Some sentences a person agrees to name one of these
pages. Only the name inside them changed, nothing about what is agreed:

- The Payment Terms (draft of 23 December 2026, sections 2.2a, 11.4 and 12) and the Privacy
  Policy (draft of 25 December 2026) now say "My account", "My cards", "Projects I support"
  and "Hosts I follow"; the Terms of Service (draft of 23 December 2026) say "Share my link".
  These three drafts had never been online, so they were corrected in place. Earlier versions
  are untouched.
- The card terms of a paid request and of a call now ("You can remove the card at any time
  under "My cards" in your account") have new version names ("2026-12-i",
  "2026-12-pay-after-e"). Cards saved under the versions before are treated as before.
- The sentences beside the membership box and beside the monthly-contribution box name "My
  account" and "Projects I support", and have the new version "2026-12-24". The boxes
  themselves did not change by a word.

**Question.**

1. A legal text written in "you" that names a page called "My account" ("You can cancel at
   any time on "My account""): is that clear enough, or should the documents say "your
   account page" without quoting the page's name?

## 121. During a call on the website the page around the picture is not shown (new, plan 174, 24 December 2026; asked for by the founder; built on the website)

**What is built.** On the website a call now fills the whole browser window, as it already does
in the phone apps: the other person's picture edge to edge, one's own picture small in a
corner, and the buttons only after a mouse move or a tap. For as long as a person is in the
call, three things that stood above the picture are not on the screen: the line with the
call's time and price ("Dec 25, 11:00 AM – 11:30 AM EST (30 minutes) · up to $40.00"), the
link "The rules", and the links "My calls" and "Results". Before the person presses "Join
call" the page shows the time-and-price line, and a link to the rules (in the page's foot
before the call's start, above the picture once it has started). When the call is over the
person is taken to the page that follows a call, as before.

**What still comes by itself during the call.** Nothing about money changed. In the last 2
minutes the countdown comes without a press, and with it, for the customer, the choices to add
time with the price of each ("+10 min $13.33") and the sentence "The price is held on your
card when you ask, and let go if the host says no." The host sees the request with its price
before accepting. In a call that is paid for afterwards, the line that says why the call is
ending comes by itself as before (section 68).

**The question.** Is it enough that the price of the call is shown before joining and after
the call, and not during it? If the price or "The rules" should be reachable during the call,
they can be shown together with the buttons.

## 122. One email when Stripe approves a host's payout account (new, plan 175, 24 December 2026; asked for by the founder; built)

**What is built.** A host sets up her payout account on Stripe's own form. Stripe then checks
her, usually within minutes, sometimes longer. Our helper now asks Stripe by itself whether
her account is ready, and from that moment her page takes calls. When the helper is the first
to learn it, she gets one email, once for an account: "You can now receive payments. Your
available hours are now live.", with the web address of her page. When her hours are not
live (she has set none, or her page is not public), the email says only "You can now receive
payments." and leads to her Hosting page. A host who reads "Your payout account is ready." on
a screen of hers first gets no email.

*Changed on 25 December 2026 (plan 176, section 124):* people can now ask a host before Stripe
has approved her, so the sentence "Your available hours are now live." is gone. The email is
"You can now receive payments." alone, with one link: to her requests when one waits for her,
to her Hosting page otherwise. The question below about that sentence no longer arises; the
first half of the question stays.

**How we treat it.** As an email about her own account, like the emails about a booked call
or a payment: it goes to hosts in every country, it carries no postal address, no word
"Advertisement" and no way to stop it, and it is sent whether or not she has stopped
advertising emails (section 115).

**The questions.** Is this email a message about her account in every country we take hosts
from, or could the sentence "Your available hours are now live" with the link to her page
make it advertising somewhere? If so, should that email be left to the United States, or
carry the lines an advertising email carries?

## 123. A notice on a host's home page for an automatic refund (new, plan 177, 25 December 2026; asked for by the founder; built on the website and in the phone apps)

**What we do.** When the app answers a refund request by itself (section 42), the host already gets one email and a
notice on her phone. Now her home page also shows a row: "Sam Park requested and got an automatic refund · Dec 24
call". It opens the call's page at the notice, which is unchanged (section 42, point 25). She can put the row away
with an "×"; it also leaves once the notice itself has been on her screen, or after she has looked at her home page
twice with the row on it. The customer is told nothing new.

**What we keep for it.** On the refund request, three facts about the host: on how many looks at her home page the
row was shown (0, 1 or 2), when the last of them began, and when she put it away. Nothing else about what she looks
at is recorded, and nobody but our own app reads them.

**The questions.** Do the three facts need a line in the privacy notice (they say that, and roughly when, a host
looked at her home page)? Is "got an automatic refund" a fair short form when nothing was charged in the first place
(the hold on the card was let go, so no money came back)?

## 124. Two steps to start: one line of consent before the ID check, no tick, and requests before Stripe has approved a host (new, plan 176, 25 December 2026; asked for by the founder; built on the website and in the phone apps)

**What is built.** A new host now reads two steps in place of six: "Set up your page" and
"Confirm who you are and set up payouts". Three things changed with it.

*The consent before the ID check.* Until now our page "Confirm who I am" showed the Identity
Check Notice in full in a box, then a box to tick ("I am doing this check myself, with my own
ID. If I host calls, I am the person customers will see on them. If someone else manages my
page, they must hand this step to me."), then the button "I agree, continue to Stripe". Now
there is one button, "Confirm my ID and set up payouts" (or "Verify who I am" where only the
check is left), and one small line under it: "By continuing you agree to the Identity Check
Notice." The notice's name is a link that opens the notice. Nothing is ticked. The same line
stands under every button that starts an ID check: on the Hosting page, on a host's requests,
on the page "Confirm who I am" (which a customer also uses), and in the phone apps. What is
recorded is unchanged: the version of the notice, the person and the moment, written down
before Stripe is asked for anything. Stripe then shows its own consent screen, as before.

The sentence over the button on "Confirm who I am" now reads (the founder, 25 December 2026):
"To confirm who you are and that you are 18 or older, follow Stripe's identity confirmation
steps." (It no longer names the photo ID and the selfie; Stripe's own
screens and the Identity Check Notice do.) The word "Stripe" is a link to
Stripe's own page for people who are asked to confirm their ID
(https://support.stripe.com/questions/stripe-identity-faq). Before, the sentence was "Stripe
checks your photo ID and a selfie to confirm that you are 18 or older." (section 107, point 11).
The count of tries ("2 of 3 tries left") is shown only once a try is used, here and on the
page of the face check before a call.

Since 26 December 2026 the page itself and every button that leads to it are named "Verify
who I am" (the founder; before: "Confirm who I am"). Older sections of this file name the
page by its old name. The sentences that ask for the check ("Confirm who you are to accept
this request." and the like) are unchanged.

*The promise that the check is her own.* The sentence of the old tick stands word for word in
section 6 of the Identity Check Notice, which now says: "By pressing the button you also
promise: ...". So she still agrees to it, with the notice; she no longer ticks it by itself.

*Requests before Stripe has approved her.* Until now nobody could ask a host for a call before
Stripe had approved her payout account. Now a customer (Sam) can ask a host (Maya) as soon as
her page is live and she has hours. Maya cannot accept until she has passed the ID check and
Stripe has approved her payout account; the server refuses it, and the button for both stands
where "Accept" would be. Sam's card is saved when he asks, as for every request, and nothing
is held or charged before she accepts. If she does not accept within 24 hours, the request
ends by itself, as every unanswered request does, and Sam is told so in the usual words. Sam
is not told that this host could not accept yet. "Call now", a time she sets aside for one
person, a time she proposes, and calls with member time still need the approved account.

**What we changed in the agreements.** Three drafts that had never been online were corrected
in place (so nobody is asked to accept anything again): the Identity Check Notice of
23 December 2026 (the opening, section 1 and section 6: the notice is "linked beside every
button that starts an identity check", and pressing the button is the agreement and the
promise), the Host Agreement of 23 December 2026 (section 2.1: "People can ask you for a call
once your calendar is set up. To accept a request for a paid call you also need a payout
account that Stripe has approved."), and the Privacy Policy of 25 December 2026 (the table
row on the selfie no longer quotes the old button's name).

**The questions.**

1. Is "By continuing you agree to the Identity Check Notice." with a link, beside the button,
   a valid written release for face data in Illinois, Texas and Washington, and a valid
   explicit consent in the European Union and the United Kingdom, now that the notice is not
   shown in full and nothing is ticked? If not, what is the least that must be on the screen?
2. The promise "I am doing this check myself, with my own ID" is no longer ticked by itself.
   Is agreeing to the notice that holds it enough against a manager who does the check for a
   creator?
3. Sam can now ask a host whom Stripe has not approved yet, and may get no call because of it
   (his request then ends after 24 hours, and nothing was charged). Does anything have to be
   said to him before he asks? His card is saved at that moment under the same words as for
   every request.

## 125. Support staff in the admin site (new, plan 178, 25 December 2026; asked for by the founder; all four parts are built, nobody but the founder has been added)

**What we plan.** Today one person, the founder, can open the admin site. The plan lets him add
support staff, with two levels: "master" (the founder, everything) and "support" (nearly
everything; not the site-wide switches, not adding staff, not the largest money steps). Anna, a
support person, could then search for any person by name, email address or handle and open one
page with that person's calls, payments, memberships, reports, the list of emails we wrote to
them (subject and time, not the text), and what staff did to their account. She could pause or
close an account, refund a call up to a limit, and read the messages kept with a report (each
such look is written down, as today).

**What we would keep for it.** For each admin, the level. A new list of private notes that staff
write about a person ("Sam wrote on Dec 24 about a double charge; refunded"), each with who
wrote it and when; the person never sees them, and staff cannot change or remove one. The
record of staff actions, which exists today, becomes readable in full.

**What is built (25 December 2026).** The two levels exist, and the founder can add a support
person on a page "Team" by the email address of their account, and remove one, which logs them
out everywhere at once. Nobody has been added: the founder is the only admin. A support person
cannot change a site-wide switch, add staff, refund more than $100 of one payment or anything
the host has collected, touch a bank dispute or money a host owes back, move an ID to another
account, or download the yearly list of hosts' earnings. No member of staff can act on their
own account, on a call they were in, or on a report they made or are named in. Every step staff
take is written down with who took it, and the whole record can be read by staff member and by
the person it was done to.

**The private notes are built too (part 4, 25 December 2026).** On a person's page staff can write a
note of up to 2,000 characters; each is kept with who wrote it and when. No step of the app
changes or removes one, and no screen shows a note to the person it is about. A member of staff
does not see the notes about their own account. When a person deletes their account, the notes
about them are removed in the step that replaces their name and email address, which is 29 days
after the deletion at the earliest and later while a payment, a dispute or a report about them
is still open. An account that staff closed keeps its notes. Nothing in the Privacy Policy
mentions the notes yet.

**Help with logging in (part 4).** Staff can send a person, to the address of their account
only, the same two emails the person can ask for themselves: "confirm your email address" and
"reset your password". Staff see neither the link nor a password, and each sending is written
down with who pressed.

**The questions.**

1. Does the Privacy Policy have to say that support staff, and not only the founder, can see a
   person's account, calls, payments and reports? If support staff are contractors, or work
   from another country, what has to be in place (a contract, a mention in the policy)?
2. The private notes are about a person. If Sam asks for a copy of his data, are the notes part
   of it, and may he ask for a wrong one to be corrected (staff cannot change or remove a note
   today)? How long may they be kept? As built, they go when he deletes his account, together
   with his name, and stay as long as the account exists otherwise. Does the Privacy Policy
   have to say that staff keep notes?
3. Should every look at a person's page be written down (who looked, at whom, when), or is the
   record of actions, and of each reading of kept messages, enough?
4. A photo that staff "remove and report" (a suspected picture of child abuse) is locked and
   shown to nobody afterwards. Before that press, a support person sees it in the list of
   photos, as the founder does today. Is that acceptable for staff, and does a staff member
   need instruction or an agreement about it?
5. May a support person open a host's identity check at Stripe when a customer reports that
   someone else took the call (section on stand-in hosts), under the Identity Check Notice the
   host agreed to, or must that stay with the founder?

## 126. "Someone else took my call", decided by the app and not by staff (new, plan 179, 25 December 2026; asked for by the founder; all three parts are built: the money, the one face check, and the second report with a hold)

**What we plan.** Today, when a customer reports that someone other than the host took his call,
staff decide whether he is charged, staff close the report, and a second such report from
another customer pauses the host's account, which cancels her coming calls and pauses her
memberships (section 34). The plan lets the app decide instead:

- **The money.** If the two were in the call together for 3 minutes or less, the customer is
  not charged (a hold is let go, money already taken is refunded, a member's minutes come
  back) and the host earns nothing for that call. If they were together longer, the call is
  charged as usual. Nobody looks. The report can be made for 24 hours after the call.
- **The face check.** The host does it once, before her next call. A pass closes the report.
  If Stripe no longer has her ID picture, she must pass a new ID check before her next call.
- **The second report.** If another customer reports the same within her next 10 calls or 90
  days, she is put "on hold": she can take no new requests, bookings or members. Her booked
  calls stay and her memberships and monthly contributions keep running. The hold ends by
  itself when she passes a face check, which she can start at once from her own pages. After
  that she does one more face check, before her next call.
- A host in the EU or the UK who says no to the face check is still compared by eye by staff.

**The questions.**

1. The app now decides by itself, with no person looking, (a) whether a customer pays for a
   call and (b) that a host can take nothing new until she passes a face check. In the EU and
   the UK, and in the US states that matter, is that allowed as planned, and must each of
   them be able to ask for a person to look? What must the Terms, the Payment Terms and the
   Host Agreement say about it?
2. The rule "3 minutes or less together" would stand on the report form and in the Payment
   Terms. A customer who notices after more than 3 minutes pays in full, although he may be
   right. Is that a fair term for a consumer, and do we need a way to write in about it?
3. A host who really was in the call loses the money of a call of up to 3 minutes whenever a
   customer says it was not her, with nobody looking. Can the Host Agreement say so?
4. While a host is on hold her members keep paying, and can book her only after she passes the
   face check. Is that acceptable, or must members be told, or their month paused, when a hold
   lasts more than a few days?
5. The Face Check Notice says today that a host is checked before each call while a report is
   open. The plan changes when it is asked for: once after a report, once before her next call
   after a hold, and at any moment she chooses to end a hold. Does that need a new version of
   the notice and a new tick from every host, or is the consent she gave enough?
6. Asking a host to pass Stripe's ID check a second time, because Stripe no longer has her ID
   picture: is the Identity Check Notice she agreed to enough for that, and may we keep her out
   of her calls until she has done it?
7. A report is possible for only 24 hours after the call. Is that limit acceptable for a
   consumer, given that he can still write to support later?

**What is built so far (part 1, the money; 25 December 2026).** The app now decides the money as
described above. New drafts of the Payment Terms (section 8.6) and of the Host Agreement
(sections 7.4 and 8.3), both of 25 December 2026, say so; before, both said that a person at
Connect decides. (When this part was built, a second customer's report still paused the host's
account as section 34 describes; part 3 below changed that.) Staff can still close such a
report after comparing the pictures by eye. More questions from the build:

8. Both drafts say: "write to [SUPPORT EMAIL] within 60 days of the call and a person will look
   at it". Is that the right promise for a decision made with no person, for a customer and for
   a host, and is 60 days the right time?
9. If the record of the call is still not complete 3 days after the call (or a day before the
   bank's hold would run out), money that waits is let go and not charged, and money that had
   already been taken stays taken. The customer and the host can write in. Is that fair to both?
10. A customer can report from the call's room before the booked start (the room opens five
    minutes early). His report blocks the host, and the block cancels that call, which then
    costs what a cancellation at that moment costs (section 6 of the Payment Terms), not the
    3-minute rule. Section 8.6 does not say this in so many words. Must it?
11. The host gets no email about such a report or its money. Once the app has let the money go
    or given it back, the call's own page shows her and the customer one sentence: "The
    customer reported that someone else took this call, and the two were in it together for 3
    minutes or less." The customer is told the outcome in one sentence, on the screen or by
    email. For a decision made with no person that costs a host her pay for a call, is that
    enough, or must she be told each time by email, and with what reasons? And may the page
    tell her that the customer reported it?
12. When the app cannot finish the money by itself (a refund the bank rejects, or a step with no
    answer a week after the call), it stops and emails staff, who finish it by hand. The
    customer hears nothing from the app in that week beyond "We will email you whether this
    call is charged." Is a week acceptable?

**What is built so far (part 2, the one face check; 25 December 2026).** The host is asked for
one face check, before the next call she enters. A pass closes the report by itself, and the
reason is written on it ("Maya Lee passed a face check before the call on 26 December 2026.").
If Stripe no longer has the picture of her face, she is asked to do the identity check again
before her next call. New drafts of the Face Check Notice and of the Identity Check Notice
(section 3a), both named for 26 December 2026, say so, and the Host Agreement's draft of 25
December says it in sections 2.7 and 17.2a. The Privacy Policy and the Terms of Service are
changed with the last part. More questions from the build:

13. A pass closes the customer's report with no person looking, and the customer is not told
    that it closed (his one message is the one about the charge). The pass does not change the
    charge of the call he reported, and his report still counts if a second customer reports
    the same. Is it right to tell him nothing, or must he be told how his report ended?
14. Until she passes, the host cannot enter her calls. A call she cannot enter costs the
    customer nothing. A booked call that is cancelled after her third failed try now counts as
    a missed call, and two missed booked calls in a row stop her hosting, which cancels her
    coming calls (Host Agreement, section 17.2a). A face check can fail for poor light. The
    Face Check Notice says all of this in section 6. Is that enough, and is it fair to a host
    who is who she says she is?
15. When Stripe no longer has her picture, "Stripe has none" is taken only from Stripe's clear
    answer (the check is marked as redacted, it has no picture of a face, or Stripe says the
    check or the file does not exist). She must then pass Stripe's identity check again, with
    three tries, before she can enter a call. A host who cannot (a lost passport) writes to
    support. May we keep her out of her calls until then (question 6 above)?
16. If the new identity check shows another ID than her first (a renewed passport), the app
    cannot tell her from another person with their own ID. A person at Connect then compares
    the pictures by eye, and until that person has, she cannot enter her calls. Must we promise
    a time for that look, and must the notices name it?
17. The new draft of the Face Check Notice is a new version, so a host who ticked the earlier
    draft is asked to tick again. No host has ticked a version in force yet. Is that the right
    way to carry the change (question 5 above)?
18. The scrambled mark of her ID document (Identity Check Notice, section 3) is now used for a
    second thing: to tell whether a new identity check shows the same document as her earlier
    one. The notice's new draft says so. A check she began before she was asked does not count
    as new proof. And any later identity check of a host that passes with another ID waits for
    a person's look before its picture is used for a face check. Is the second use of the mark
    covered by what she agreed to at her first check, for hosts who did that check under the
    earlier notice?

**What is built now (part 3, the second report and the hold; 25 December 2026).** A second
customer's report no longer pauses the host's account. The app puts her on hold by itself:
nobody can book her, send her a request, ask her for a call now or become her member, and
"Available now" is off. Her booked calls, her members and their months, monthly contributions
and her earnings are not touched, and her account is not paused. The hold ends by itself when
she passes a face check, which she starts from her Home or Hosting page (three tries in 24 hours).
That pass closes no report: she is asked once more at the door of her next call, and that
pass closes the reports. She gets one email, in general words (never who reported, never how
many), and each member of staff gets one that says there is nothing to decide. The second
customer counts when his report comes within 90 days of the first and the later of the two
reported calls is one of her next 10 calls after the earlier one. New drafts of 26 December 2026 of the Terms of Service
(section 9.3a) and of the Privacy Policy say so, and the drafts of the Face Check Notice, the
Identity Check Notice and the Host Agreement (section 2.7) were corrected. More questions from
the build:

19. The hold stops a host's new business with no person deciding, and her email gives the
    reason only in general words: "Customers told Connect that someone other than you took
    their calls." It does not say who, which calls or how many. For hosts in the EU and the UK
    (the rules on platforms and their business users, and on decisions made by software): is
    that enough of a reason, and is "write to us and a person looks at it" enough of a way to
    complain? Must we name the calls?
20. A host whose face check fails wrongly (poor light, a changed look, a disability) has
    three tries in 24 hours and can try again after that, as often as she likes. She can also
    write to us, and a person looks at it. Until a check passes or that person has looked she
    stays on hold, and we promise no time for the person's answer. Should the Host Agreement
    promise one, and does question 4 (her members keep paying meanwhile) change with it?
21. A person who began to join as her member before the hold and whose card step ends after
    it becomes a member, and cannot book her until the hold ends. Members are not told about a
    hold: they find no time to book. Is that acceptable for the days a hold usually lasts, or
    must such a joining be stopped and the money let go?
22. Reports of this kind no longer count for the general pause after several reports (Terms,
    section 9.3a, second point), because they have their own consequence. That sentence of the
    Terms is general ("several different people ... have reported it"). Should it say that
    reports of this kind are counted apart?
23. While our staff have the face check switched off (for example because Amazon's service is
    down), no hold is placed and an existing one is not in effect, because the host would have
    no way to end it. A host with two such reports from that time is put on hold only when
    another report comes. Is there any duty toward customers that this gap breaks?
24. The Privacy Policy's new draft says that we keep, with the host's account, whether she is
    on hold and when a hold last ended, and one line for each face check, also one that is
    not tied to a call. Is the period we propose for those lines (3 years after the account is
    closed) right for these too?

## 127. The Privacy Policy is named in the sign-up paragraph (new, 26 December 2026; asked for by the founder; built on the website and in the phone apps)

Before, a line of its own under the button said "Our Privacy Policy explains what we do with
your information." That line is gone. The paragraph right above the button now reads: 'By
pressing "Create account" you agree to the Terms of Service, the Payment Terms and the Community
Rules. See our Privacy Policy.' The last step of signing up, and the screen for a new version of
the terms, end the same way. The policy's name is a link. As before it is shown and not agreed
to, and no acceptance of it is recorded.

1. Is "See our Privacy Policy." enough to tell people about the policy at the moment they give
   us their information, in the United States, the EU and the UK?
2. Does its place, right after the documents a person agrees to, blur that it is not one of them?

## 128. A new host fills in her profile on small screens, with less text (new, plan 181, part 1, 26 December 2026; asked for by the founder; built on the website)

Until now someone who wanted to host filled in one long form on the Hosting page. Now she is
led through small screens at the address `/start`, one after the other: "Set up my profile"
(name, her page's address, "About me", "Languages I speak"), "My price" (price, country,
"business or private person", and for now still the tick box for the Host Agreement),
"Connect one account", "My available hours", and "Verify who I am and set up payouts". The link
in her confirmation email leads there. What she agrees to, and what is recorded, has not
changed in this part. (The tick box goes in part 2, with a new version of the Host Agreement;
that gets a point of its own.)

The founder's rule is that screens carry no explaining text. So these lines of the old form
are **not** on the new screens:

- under the price: the example of the fee in its two parts for a price of $20;
- under the country: "We guessed your country from your device's time zone or your network.
  Please check that the country shown is the one you live in.", and the paragraph that says
  hosts can only be paid in the listed countries, that her payout account is opened for this
  country, when she can still change it, and that outside the United States her price and
  earnings are in US dollars and Stripe pays her in her own money at its exchange rate;
- under "business or private person": "People can see this where they ask you for a call. In
  some countries a customer has more rights when buying from a business.";
- at the top: "Fill this in to become a host. Your page goes live by itself once you have
  proven one Instagram, TikTok or YouTube account. …";
- under the buttons that connect an account: the sentences about what connecting does.

**Since 28 December 2026 (the founder, who found it "oddly placed"):** the one line that had stayed
under the Instagram button, "Instagram needs a Creator or Business account. Switching is free.",
is not on this screen either. She still reads it on "Become a host", which she comes from, and at
more length beside her accounts on the Hosting page; the Host Agreement names it; and a sign-in in
which Meta shared no account brings her back to this screen with "Meta did not share an Instagram
account with us. Nothing was changed. It must be a Creator or Business account."

**The phone apps follow since 27 December 2026 (asked for by the founder, who saw the old long
form in the app):** the app's form for a new host no longer shows the top paragraph, the line
under her handle ("3 to 30 letters, numbers and underscores. Choose carefully: only support can
change it later."), "You have not chosen your languages yet. …", the fee example under the
price, or the two country paragraphs. Before the app sends the form it still asks once more,
and that question says her handle cannot be changed later and when her country can.

What stays: the country field still starts with the guessed country, and a country that has
a fee of its own still shows that fee as soon as it is picked. Someone who connected accounts
as a customer still reads "The accounts you have connected and your photo will be shown on
your page." before her profile is made. The sentence a sign-in itself answers with (for
example that her new YouTube videos will now appear on her page) is still shown, on the next
screen. The fees are on the page "Become a host", which she comes from, and in the Host
Agreement, which is linked beside the tick.

Her page's address is now filled in for her, made from her display name ("Maya Lopez" becomes
"maya_lopez", or "maya_lopez2" if someone has that). She can type another. The Terms of Service
(4.5) and the Host Agreement (2.4b) say she chooses it; she still does, by leaving or changing
what the field holds.

1. Must a host be shown the fee, worked out in numbers, on the same screen where she sets her
   price, or is it enough that it is on "Become a host" and in the Host Agreement she accepts
   on that screen?
2. The country field starts with a guess and no longer says that it is a guess. Is that a
   problem anywhere, given that the country decides where her payout account is opened?
3. Is anything in the paragraph about US dollars and Stripe's exchange rate something a host
   outside the United States must be told before she sets a price, and not only in the Host
   Agreement and the Payment Terms?
4. Is the line about a customer's stronger rights when buying from a business needed where she
   chooses "business or private person"?
5. Does an address that is filled in for her, and that she can change before she continues,
   still count as an address she chose?

## 129. No tick box for the Host Agreement: the button accepts it (new, plan 181, part 2, 26 December 2026; the founder's decision; built on the website, the phone apps follow)

The founder decided that agreements are accepted by the button, with one line beside it, and
that no box is ticked ("we should avoid these check box things if possible and have everything
in the implicit agreement"). Sign-up already works this way. Now applying to host does too.

**What a new host sees.** On the screen "My price", right above the button "Continue", stands
one line: 'By pressing "Continue" you agree to the Host Agreement.' The words "Host Agreement"
are a link, drawn as a link, that opens exactly the version in effect. There is no box. Before
this there was a box with "I have read and accept the Host Agreement." that had to be ticked.

**The box on the Hosting page** (for a host who has not yet said "business or private person",
or who owes the Identity Check Notice in effect) has no tick either. Above its button "Save"
stands 'By pressing "Save" you agree to the Host Agreement.', or '... to the Host Agreement and
the Identity Check Notice.' when she owes both. Its text no longer says "Please answer both
below." and "The one tick below accepts both."; it now ends "You accept both together below."

**What is recorded** is the same as before: who, which document, which version, when, and on
which occasion ("host_application" or "host_new_version"). The form still carries the version
it showed, and the app still refuses a form that showed a version that is no longer the one in
effect. Nothing records that a box was ticked, and nothing did before: the record was always
the line written when the form was sent.

**The Host Agreement has a new draft, of 26 December 2026.** Only section 1.3 changed. Before:
"You accept this agreement by ticking its box when you apply to host." Now: "You accept this
agreement when you apply to host: by pressing the button on the form, beside the line that
names and links this agreement. Where our phone app shows a box for it, you accept by ticking
that box." The rest of 1.3 says, as before, that a new version is accepted by pressing the
button on a screen that names and links it, and now "Pressing such a button is your agreement
and your signature." The draft of 25 December had been online, so this is a new version and
not a correction. Nobody is emailed about it (the founder's standing rule). A host who accepted
an earlier draft meets the new one the next time she opens the site, on the screen "We have
updated the Host Agreement", and accepts it there with the button "Accept the new version".

**The phone apps** (built right after the website). The app's form has no tick either. Under
the link "Read the Host Agreement" stands 'By pressing "Create my host profile" you agree to
the Host Agreement.', right above the button with those words. The names in the line are not
links in the app; the link stands on the line above it. After the press the app asks once more
"Create your host profile?", with a button that has the same words, before anything is sent.
The app's box on the Hosting screen says 'By pressing "Save" you agree to the Host Agreement.'
(or with "and the Identity Check Notice"). **Changed on 27 December 2026, asked for by the founder:**
in the app the name "Host Agreement" inside the line is now the link that opens the exact version,
as on the website, and the separate link "Read the Host Agreement" above the line is gone (it
stays only where an app still shows the box with its tick). Copies of the app that people have not updated keep
showing the box with its tick, and the server keeps refusing their form when it is not ticked.
That is why 1.3 keeps the sentence about the app's box.

1. Is pressing "Continue" beside that one line, with the agreement linked and no box, a valid
   acceptance of the Host Agreement in every country a host can be based in (the United
   States, the United Kingdom, the European Union and the others on the list)? Does any of
   them ask for a separate, unticked box for an agreement of this kind, or for any single
   clause in it (for example the arbitration clause or the limits of liability)?
2. The button's word is "Continue", which does not itself say "I agree". Is the line right
   above it enough, or should the button say so?
3. On the Hosting page's box the button's word is "Save". Is that good enough for accepting
   the Host Agreement and the Identity Check Notice there?
4. Is the new wording of 1.3 right, including the sentence for phone apps that still show a
   box?
5. Until now "I have read and accept" was said by the host. Now nothing says that she has read
   it. Does that matter anywhere?
6. (No longer open: since 27 December 2026 the name inside the app's line is the link, as on the
   website.)

## 130. A host's own currency (new, plan 182, 27 December 2026; asked for by the founder; a plan only, nothing is built)

The plan is `plans/182-a-hosts-own-currency.md`. Today every price is in US dollars. The plan lets a host
outside the United States choose between US dollars and the currency of her own country, starting with
Australia. Tom in Australia sets "A$80.00 for 30 minutes". Everyone who books him is charged in Australian
dollars: Mia in Australia with no exchange, and Sam in the United States through the company behind his card.
Sam sees a rough figure beside the price before he books, "(about US$52)", which is only shown. Stripe's 2% for
the exchange is no longer taken from Tom; our fee for hosting stays 2%; the customer pays the listed price.
Nothing changes until the plan is built, and the agreements stay as they are until then.

**Changed on 28 December 2026:** the host no longer chooses. Her prices are in the currency of her country
where the plan has reached it, and in US dollars otherwise (section 137).

1. Payment Terms, section 1.3 says "Prices are in US dollars, and so is every hold, charge and refund". What
   should it say when a price can be in the host's currency: that each price is in the currency shown when the
   customer agrees, that the hold, the charge and every refund are in it, and that the customer's card company
   sets what that comes to in his own money and may charge for it?
2. The rough figure in the customer's own currency is worked out from one published rate a day and is not what
   the card is charged. Is "about" beside it enough, or must the page say more, in any of the countries we
   serve? Is there any duty about where the rate comes from?
3. A refund gives back the amount in the currency of the charge. Sam can get a little more or less back in US
   dollars than he was charged. Is the present sentence about this in 1.3 enough once the charge is not in US
   dollars?
4. Memberships and tips (Payment Terms, sections 10 and 11): a monthly charge in the host's currency, and a
   member asked to agree again before a month is charged in another currency (when her host moves to another
   country). Is asking again required, and is it enough? Section 10.8 promises that a member's price does not
   change during a paid month, and the Host Agreement (10.5) has its own promise about a member's price: what
   do these mean when the new price is in another currency?
5. The Host Agreement, sections 6, 7 and 21: the price rule, the fees and fixed amounts in the host's own
   currency, the charge for a collection of earnings in her currency, the sentences about the exchange, and
   money a host owes us. What must change?
6. Does showing a consumer in Australia a price in Australian dollars, for a service sold in the host's name,
   bring duties of its own (for example how tax is shown in a price)? The same question for each later country.
7. In the first version a host cannot change her currency once she has a request, a member or another money
   promise. Does that need to be said in the Host Agreement?
8. Payment Terms, section 4 names the smallest charge a card payment allows as "US $0.50". In Australian
   dollars Stripe's smallest charge is A$0.50. How should the sentence read for a price in another currency?
9. Every tip, in US dollars too (the founder's decision of 27 December 2026): the payment processing fee is
   Stripe's price for the card that pays the tip, so what the host receives is shown at the card step, once the
   card is known, and not on the summary before it. Payment Terms, section 11 says the page shows what the host
   receives before the customer pays: is an amount first shown at the card step, before the last press, good
   for that sentence, and is that step the right moment of agreement? For hosts: a host in the United States
   then receives a little less of a tip paid with a card from abroad (of $10.00, $9.26 and not $9.41), where
   today we pay that difference; and the Host Agreement (21.4) calls the fee of a tip "Stripe's price in the
   host's country for a card from another country", which would no longer be the rule. What must the Host
   Agreement say, and do hosts who agreed to today's wording need to be told? The card step would also say
   "Creator Blvd takes no fee: the $0.59 is the payment processing fee." Is that sentence safe to say of every
   tip, given that the fee is worked out from Stripe's price list and not read from Stripe's own bill?
10. The collection charge in another currency (the founder's decision of 27 December 2026: "we can not lose that
    money"). The Host Agreement (the summary at its top, 6.4 and 7.1; see also 7.7 and 21.5) says each collection costs 25 cents. For a
    host whose price is in Australian dollars the app will take what Stripe's Australian price list says a
    payment to a bank costs, 0.25% of the amount and 25 Australian cents (44 cents on A$75.30), and tells her so
    before she earns anything: among her fee lines ("Each collection costs 0.25% plus 25 cents, which is
    Stripe's charge.") and under her country when she starts. Nobody can choose Australian dollars yet (the
    founder's switch is closed). Before it opens: how must the Host Agreement state a charge that differs by
    currency, and may the sentence call it "Stripe's charge" when it is worked out from Stripe's price list and
    rounded up to a whole cent?
11. A card whose country is not known (plan 182, part 6; my choice, the founder has not been asked). The Host
    Agreement's fee lines give one rate for a card from the host's country and a higher one for any other card.
    For a payment in the host's own currency the app counts a card whose country Stripe does not tell as "any
    other card", so that Connect's 2% is never used up by Stripe's higher price; for a payment in US dollars
    such a card still counts as a card from the host's country. It is rare (Stripe names the country of nearly
    every card). Must the fee lines say which rate applies when the card's country is not known?
12. Memberships as built (plan 182, part 7; see point 4). A month is charged in the currency the member agreed
    to, and never in another: if the host's membership is in another currency when a month ends, nothing is
    charged, the membership is paused, and the member can join the membership as it then is. Is a pause with a
    fresh joining the right way to "ask again", and must the Payment Terms (section 10) say so?
13. Tips as built (plan 182, part 8; see point 9). For a tip in a host's own currency the summary page names no
    amount for the host. It says: "The payment processing fee of your card comes out of it. The card step shows
    the fee and what Tom receives before you confirm. Creator Blvd takes no fee." At the card step a first press
    ("Continue") reads the card and holds nothing; the page then says "Tom receives A$9.53. Creator Blvd takes
    no fee: the A$0.47 is the payment processing fee.", and a second press ("Hold A$10.00") holds the money.
    What the customer agreed to is recorded with the wording of the summary page; the amount for the host is
    not part of that record, and is written down when the hold is placed. Is the second press, after that
    line, a good moment of agreement, and should the record of what was agreed also keep the line that was
    shown? For a tip in US dollars nothing has changed yet: the same rule is built behind a switch that stays
    closed until the Payment Terms (section 11) and the Host Agreement (21.4) say it.
14. Collecting as built (plan 182, part 9; see point 10). A host whose price is in her own currency collects
    in that currency, from her own Stripe account. The charge is Stripe's price there: for Australian
    dollars 0.25% of what is collected, rounded up to a whole cent, plus 25 cents, and Creator Blvd keeps
    none of it. She reads the exact amounts before she confirms: "A$264.00, less the A$0.91 collection
    charge: A$263.09 will be paid to your bank from your own Stripe account." Among her rules she reads:
    "The customer pays in your own money, and it is kept in your own Stripe account until you collect.
    Stripe does not keep money there for more than 90 days: once earnings have waited there for 75 days,
    we have what is ready paid to your bank ourselves, less the usual collection charge." When what is
    ready is not more than the charge, nothing can be collected until more is ready. Must the Host
    Agreement name the percentage for each currency, or is "Stripe's charge for a payment to your bank,
    shown before you confirm" enough? And is a charge that can be a cent more than Stripe's bill (the
    rounding up) fine when it is said this way?
15. Refunds, disputes and money owed as built (plan 182, part 10). Every amount is in the currency of its
    payment. Four things are my own choices and not the founder's words, for the lawyer to look at:
    (a) A refund Creator Blvd gives AFTER a host collected is paid by Creator Blvd alone, and the host
    gets the usual notice and 14 days before the amount is taken back from her Stripe account, also when
    her price is in her own currency (Stripe could take it at once, with no notice; not chosen). (b) The
    support staff may give back up to 100.00 of one payment in that payment's own currency (100.00
    Australian dollars, not the worth of 100 US dollars). (c) A dispute about a card network's own rules
    is never fought by the app when it is not in US dollars, whatever its amount; the Host Agreement's
    words about which disputes are fought should not promise more. (d) When a bank's figure for a lost
    dispute is in another currency than the charge, the app takes nothing from the host by itself and a
    person settles it by hand, with Stripe's figures; does the Host Agreement's take-back clause cover
    an amount worked out by hand in that case?
16. A host whose price is in her own currency moves to a country that can only be paid in US dollars
    (plan 182, part 11, as built). She types a price in US dollars with the move. Four things are my
    own choices and not the founder's words, for the lawyer to look at: (a) The app switches her
    membership off in the step that changes her country. A member keeps the month already paid for,
    is charged no next month, and is told by the existing email "... has switched the membership off"
    (without its sentence about keeping the membership). The member comes back only by pressing
    "Resume membership" and agreeing to the new price in US dollars. Do the membership terms let the
    app end the renewals for this reason, and is that email enough notice to the member? Should the
    host be told before she moves? (Today she is not; her Hosting page says it afterwards.) (b) A
    request that waited for her answer in Australian dollars is still accepted, charged in Australian
    dollars and paid into the Australian Stripe account she keeps, although she no longer lives
    there (as an already booked call always was, section 47). (c) A host who never set up payouts has
    no such account: her waiting requests in Australian dollars are ended with the change, and the
    customer reads that the host is no longer available. (d) The top price the founder gave her
    alone, an amount in her old currency, is taken away with the move.

17. Totals in two currencies (plan 182, part 12, as built). A host who moved has earnings in two
    currencies; every total is now written as two amounts ("$300.00 + A$120.00") and never added
    across. Three things for the lawyer to look at, all my own wording: (a) The year's summary for
    such a host is one table and one part of the file for each currency. Its box still says "This is
    a summary for your own records. It is not a tax form.", and in place of "All amounts are in US
    dollars." it says "Each amount is in the currency shown with it." Nothing is converted. Is a
    summary in two currencies, with no converted total, enough for a host's own records? (b) The
    page and the email before an account is deleted say, for a host whose price is in another
    currency or who was ever paid in one, "less the usual collection charge for each send. An amount
    no larger than the charge is sent whole." in place of "25 cents". The figure is in the Host
    Agreement and on her fee lines; is a sentence without the figure enough here? (c) The founder's
    final collection for a closed account sends one currency for each press, a day apart.

18. The rough figure as built (plan 182, part 13; see question 2 above). Beside a price in another
    currency than the reader's own, the page says, for example, "A$80.00 for 30 minutes (about
    US$52)". Three things for the lawyer, all my own choices: (a) The rates are the European Central
    Bank's euro reference rates, fetched once a day and used for up to seven days (they are not
    published on weekends and holidays). The bank publishes them for information only, says they are
    not meant for transactions, and asks that it be named as the source when they are passed on, and
    that any change to them be stated. Our figure is worked out from two of its rates and rounded to
    a whole unit. No screen names the bank today. Must we name it, and where (the Terms)? (b) The
    figure is what the price would be at a middle rate; the customer's own card company uses its own
    rate and may add a fee, so what he pays in his currency is usually a little more. The page says
    only "about". Is that enough, in each country we show it? (c) The reader's country is taken from
    the time zone he saved, then from the country his connection comes from. Nothing is stored about
    it, and no location permission is asked.
19. The two agreements, new versions of 28 December 2026 (plan 182, part 14, as built; drafts like
    every version, written by an AI and not read by a lawyer). They go online with this change, while
    the feature itself stays switched off, and everybody is asked once to accept them. Each changed
    sentence was written to be true both today and after the opening. Payment Terms: new sections
    1.3a ("A price in the host's own currency") and 10.13 ("If the host's prices are later in another
    currency"), and changes in 1.3, 4.3, 4a.5, 10.8 and 11.5. Host Agreement: new sections 21.8b
    ("Where your prices are in your own currency") and 10.8 ("If your prices are later in another
    currency"), and one pointer or sentence each in the short version, 6.1, 6.3, 7.2, 7.5, 10.5, 21.2
    to 21.5, 21.8a and 21.9. Please read all of it. The points we know are open:
    (a) The tip fee now reads "2.9% plus 30 cents, and no more than 1.5% of the tip on top of that
    when your card was issued outside the United States". Nothing is added today; the founder decided
    it will be, once he opens a switch. Is "no more than" enough, or must the agreement change again
    on that day? (b) The texts keep "apart from that fee we keep nothing of a tip". For a fee that
    goes by the card we did not write "the whole fee goes to Stripe": Connect receives the fee and
    pays Stripe's bill, and we could not show that the two are equal to the cent. (c) Section 21.8b
    says the collection charge "is set at what Stripe charges for paying your bank" (0.25% plus 25
    Australian cents) and gives 3.5% for a card from abroad. Both are from Stripe's price list;
    Stripe's written answer is still asked for, and Stripe announced a new price for cards from
    abroad from 1 April 2027. (d) Section 21.8b says a dispute's fee is "the amount Stripe charges us
    for it, in the currency and at the rate Stripe uses". The app does not read or book that fee
    today in any currency: the sentence is a right, not a description. (e) A dispute whose amount the
    bank gives in another currency than the payment's is settled by a person, not by the app. The
    agreement says nothing about it, and section 21.8 still describes the app's usual way. Does it
    need a sentence? (f) Section 21.1 limits section 21 to a host who is now in one of the six
    countries. After a move out of Australia, 21.8b still has to cover her earlier Australian-dollar
    payments; we lean on 21.9 and on the new pointer in 7.5. Is that enough? (g) Sections 10.13 and
    10.8 say a host's prices can be in another currency later "only when" the host moves. True of
    the app today; a later change would need a new version. (h) Section 7.2 now reads "more than US
    $1,000 in 30 days, or more than the same number in another currency, or money in two
    currencies". The app also counts money that is only held, and a wait once set is not shortened;
    the older wording "has given you" does not say so. (i) Sections 6.4, 7.1, 7.7 and 21.7 still
    name the 25 cents; 21.8b says "not the 25 cents of section 6.4" for earnings in her own
    currency. Should each of them point to 21.8b? (j) Section 2.2 says a move needs a new payout
    account first; a host who never set up payouts can move at once, and a request waiting for her
    then ends (21.8b says the second half). (k) The Payment Terms, section 4a.5, now say that a call
    charged in another currency does not make a card known; a call that staff decided after a review
    does not count either, which no version says. (l) The European Central Bank is not named as the
    source of the rough figure (point 18). (m) Nothing in the agreements says what happens to a host
    with a price in Australian dollars when the founder closes the choice again: she keeps it, and
    only new choices end. (n) A host is told by the agreement, not by the screen, that a move
    switches her membership off.

## 131. "Business or private" is one short line now, and what a check of the law found (new, 27 December 2026; the founder's decision; built on the website and in the phone apps)

**What the founder asked.** Looking at the box "Two things we need from you", the founder wanted a new
host to have less to do, and asked four things one after the other: whether the Host Agreement could
simply cover "both" a private person and a business, so that she does not choose; whether the box could
at least stay away outside the European Union; whether the agreement could say that all hosts are
"individuals and not businesses"; and whether "(most common)" could stand beside the private choice.
The builder had proposed a fifth: every host counts as a business. The founder had the idea and the law
checked by a second AI model (GPT-6.3 Astra, with web search) before anything was built. None of the
five was built. Neither model is a lawyer.

**What was built.** Only the words. The question was "Do you offer calls as a business, or as a private
person?", with the choices "As a private person" and "As a business (it is part of your work or trade,
or you do it regularly to earn money)" and, on the Hosting page and in the apps, the sentence "People
can see this where they ask you for a call. In some countries a customer has more rights when buying
from a business." Now it is "How do you offer paid calls?" with the two choices "Privately" and "As a
business", beside each other, and no sentence under them. She still has to pick one herself; nothing is
chosen for her and neither is marked as the usual one. What a customer is told (section 74) and the
agreements (Host Agreement 2.4a, Terms 22.7, Payment Terms 12) have not changed.

**The law that was read** (the texts themselves, on 27 December 2026, by Astra; the quotes marked * were
read again by the builder on eur-lex.europa.eu and legislation.govt.nz):

- Directive 2011/83/EU, Article 6a(1)(b) and (c), and Directive 2005/29/EC, Article 7(4)(f): as in
  section 74. Both rest on "the declaration of that third party".
- Directive (EU) 2019/2161, recital 28*: "providers of online marketplaces should not be required to
  verify the legal status of third-party suppliers. Instead, providers of online marketplaces should
  require third-party suppliers on the online marketplace to indicate their status as traders or
  non-traders for the purposes of consumer protection law".
- The Commission's guidance on Directive 2011/83/EU (2021/C 525/01), section 3.4*: the marketplace "may
  rely primarily on the declaration"; the declaration "does not replace the definition of a 'trader'";
  and the information that European Union consumer rights do not apply "must accompany, in a concise
  and as prominent manner as possible, the information that the third party supplier has declared its
  status as non-trader".
- Directive 2005/29/EC, Annex I, point 22: falsely creating the impression that a trader is not acting
  for purposes of his trade is always unfair. United Kingdom: Digital Markets, Competition and Consumers
  Act 2024, Schedule 20, paragraph 25, the same. Case C-105/17 (Kamenova): who is a trader is decided
  by what the person really does; wanting a profit is "not sufficient, by itself".
- Norway (Withdrawal Act, section 9a) and Liechtenstein (FAGG, Article 5a) have the European rule in
  their own law. New Zealand, Fair Trading Act 1986, section 28B* ("Disclosure of trader status on
  Internet"): a seller in trade who offers services online must say so. New Zealand is one of the six
  further host countries of plan 78.

**Why none of the five ideas was built** (Astra's reasons, which the builder shares):

- "Both": an agreement about which rules apply gives us no answer to pass on to the customer.
- Asked in the European Union only, and nowhere else: the rule protects the customer where he lives. A
  host in the United States can be booked by a customer in Germany.
- Every host a private person: a host who takes paid calls regularly is likely to be a trader in Europe
  whatever an agreement calls her (it is decided case by case, by what she really does: Kamenova), and
  showing a trader as private is the practice Annex I, point 22 forbids.
- Every host a business: a real hobbyist would be shown as a business, and the customer would be told
  of rights he does not have. (A marketplace that truly admits only businesses could do it; this one
  does not want to turn private people away.)
- "(most common)" beside "Privately": it steers hosts to the answer that is forbidden when it is wrong,
  and we do not know that it is the most common. (Built after all on 28 December 2026: see below.)

**Changed on 28 December 2026 (the founder's decision, against the builder's advice).** The first choice
now reads "As an individual (most common)" in place of "Privately"; the second is still "As a business".
The founder had asked for "(most common)" twice on 27 December and asked again on the 28th. The builder
said again that it steers a host towards the first answer and that nothing is known yet about which
answer is the most common (the app has no hosts yet). On the same day the line behind the small "i"
became a sentence about what a business owes (section 132). Together the two push a host towards
"As an individual". Question 11 below.

**To decide:**

1. Are "How do you offer paid calls?", "Privately" and "As a business" clear enough to be her
   "declaration"? The words in brackets that said what a business is ("part of your work or trade, or
   you do it regularly to earn money") are gone from the form and stand only in the Host Agreement,
   2.4a. Must a short form of them stand on the form?
2. Astra proposed that the two answers be the two buttons that go on ("Continue privately", "Continue
   as a business"), so that one press is both her declaration and her acceptance of the Host Agreement.
   Would that be allowed? (Not built.)
3. Section 74, question 1, again, now with the guidance's words "as prominent manner as possible": is
   the line under the closed "Full details" enough, or must the private-seller warning stand in plain
   view beside the price? Astra would move it into view, and would replace "may then not apply" by a
   firmer sentence.
4. Payment Terms 12.2 promise that where the leisure exception does not apply, a customer who cancels
   within the 14 days and before the call starts "is not charged, whatever section 6 says". The app's
   cancelling rules (`cancellationOutcome` in `src/lib/payments/rules.ts`) know only the cancelling rule
   shown when booking, and nothing in the money rules looks at "business or private". Which calls fall
   under the leisure exception (Article 16(l)): a fan call, a lesson, advice, a "Call now"? Until that
   is known, should the promise be built, or the sentence taken out?
5. A host who is a business owes the customer her identity, her geographical address and her contact
   details (Directive 2011/83/EU, Article 6(1)(b) and (c); in Germany also section 5 DDG, the imprint).
   The app has no place for these and shows only her display name. **The founder will not give a host's
   real name and home address to customers.** What is the least that must be shown, by whom (the host
   or us), and may it be a business or mail address that is not her home? Is our own duty to collect
   and show them (Regulation (EU) 2022/2065, Articles 30 to 32) lifted by Article 29 because we are a
   micro enterprise?
6. Directive 2011/83/EU, Article 11a (from 19 June 2026): an online withdrawal function that is
   "continuously available". Is it needed here, for calls and for memberships, and is our "Cancel"
   enough?
7. Tax reporting by platforms (Directive (EU) 2021/514, "DAC7"; in the United Kingdom the Platform
   Operators Regulations 2023): a paid call looks like a "personal service". What must we collect and
   report, from which host, from when? Nothing is built for it.
8. Regulation (EU) 2019/1150 (for business users): changes to terms are told "on a durable medium"
   with at least 15 days' notice. Host Agreement 19.2 says we show a notice on the page 30 days ahead
   and "do not send an email about it" (the founder's rule: no email about a changed agreement). Is
   the screen she must accept on enough, or does a host who is a business need an email?
9. The answer is kept on her profile only: nothing records what she had declared, and what the
   customer was shown, at the moment of each booking. Is that needed?
10. Host Agreement, section 3 ("You are self-employed … in a business of your own") beside a host who
    answers "Privately" (since 28 December 2026 "As an individual"): do the two fit together, and does
    19.1 (different courts for a host who is a business) need the answer to be right?
11. (28 December 2026.) May the first choice say "(most common)"? May we still "rely primarily on the
    declaration" (the Commission's guidance, section 3.4) of a host whom our own form pointed to that
    answer, and could it make us answerable for a trader shown as private (Directive 2005/29/EC, Annex I,
    point 22)? Is "As an individual" a clear enough word for "not as a business", when a person who
    works alone can be both?


## 132. A small "i" beside "How do you offer paid calls?" (new, 27 December 2026; its line changed on 28 December 2026; the founder's decisions; built on the website and in the phone apps)

**As it stands since 28 December 2026.** The "i" opens ONE line, the founder's: "EU rules require a
business to give customers its real name and a contact address." (He wrote: "EU rules require operating
as a business to disclose your real name and contact address", "something like that"; the builder only
put the sentence in order.) The two lines below are gone. The first choice beside it now says "(most
common)" (section 131). The app still has no place where a host who answers "As a business" gives a
name or an address, and shows customers none: the founder will not show a host's real name and home
address. Questions 5 to 7 at the end of this section. What follows is the state of 27 December.

**What the founder asked.** A new host does not know why she is asked "How do you offer paid calls?"
("Privately" / "As a business", section 131). The founder wanted a small "i" beside the question that
says so briefly, and he chose the short version of the builder's wording.

**What was built.** A small "i" beside the question, on the screen "My price" of `/start`, in the box
on the Hosting page, and in the phone apps. Pressed, it opens two lines in place:

- "EU rules require us to tell customers how you offer paid calls."
- "You can be a business even if you work alone."

Nothing else changed: the question, the two choices, where the answer is kept and what a customer is
shown are as in section 131. It is shown to every new host, also outside the European Union, as the
question is.

**What was not built, and why.** A longer text that would also say what a host who answers "As a
business" owes her customers (her identity, a geographical address, contact details; question 5 of
section 131). The founder will not give a host's real name and home address to customers, and the app
has no place for them, so the "i" says nothing about it until a lawyer has answered that question.
"(most common)" beside "Privately" was not built either (section 131).

**Questions.**

1. Is "EU rules require us to tell customers how you offer paid calls" right as a one-line reason
   (Directive 2011/83/EU, Article 6a(1)(b)), also for a host and a customer who are both outside the
   European Union?
2. "You can be a business even if you work alone" is meant to stop a creator who earns her living
   alone from answering "Privately" only because she has no company. Is it right, and is it enough?
   Does a host need to be told more before she answers (for example that it is about whether the
   calls are part of her work or trade, as the old wording said)?
3. Does leaving out what a business owes her customers (question 5 of section 131) make the line
   misleading for a host who answers "As a business"?
4. The second AI model (GPT-6.3 Astra), checking the build, found the first line too wide (it reads as
   a duty towards every host and every customer, also where no EU rule applies) and the second too
   thin (it does not say what makes someone a business). It proposed: "Where EU rules apply, we tell
   customers whether you offer calls as a business." and "Calls can be part of your work even if you
   work alone." The founder's wording was kept until a lawyer has read both. Which is right, or what
   should stand there?
5. (28 December 2026.) Is the new line right? Directive 2011/83/EU, Article 6(1)(b) and (c), asks for
   the trader's "identity, such as his trading name" and "the geographical address at which the trader
   is established", with a phone number and an email address. The line says "real name" (more than
   "such as his trading name") and "a contact address" (less than the address where she is established).
   What should it say?
6. The line tells a host what answering "As a business" would cost her, and says nothing else: not why
   she is asked, and no longer that a person who works alone can be a business. With "(most common)"
   beside the other answer, does the form lead a host who is a trader to answer "As an individual"?
7. A host who reads the line and answers "As a business" is asked for no name and no address, and
   customers are shown none (question 5 of section 131). Until that is settled, must the line go, or
   must the app collect and show them?

## 133. A host's photo taken from her account by itself when she connects it (new, 27 December 2026; asked for by the founder; built but SWITCHED OFF)

**What the founder asked for.** A new host should not have to upload a photo. "Take the picture from the
Instagram, YouTube or TikTok account she connects", and show it "after the host links a social".

**What is live in the build.** After she connects an account, the screen "Connect and verify my accounts" shows her
letter beside a button "Use my Instagram photo" (or YouTube, TikTok). One press takes that account's public
profile picture, as the same button on her Hosting page has done since plan 29: our copy is sent to the checking
services (as the privacy page names them) before anyone sees it, and it is shown only if it passes. Nothing new
happens without a press.

**What is built but switched off.** The same step with no press: when a host connects her Instagram account or
her YouTube channel by signing in, and has no photo yet, Connect would copy the account's public profile picture
and make it her photo. It is off because the second AI model (GPT-6.3 Astra), checking the build, found that it
contradicts two things we tell people today:

- the line under the sign-in buttons: "we read which channel is yours, its number and its @name, and nothing
  else" (YouTube; Instagram's line says the same of the account's number and name);
- the Privacy Policy (version of 26 December 2026): "When you choose to use the account's profile picture as
  your photo, we fetch that public picture", and, on YouTube, "its public picture when you use that as your
  photo".

It also found that the phone apps ask "I agree" once before a first photo is sent to the checking companies,
which a picture taken on the website with no press would pass by.

**What was not built.** TikTok (its picture can only be had at a second sign-in, which she starts herself).
People with no host profile. Any sentence or question before the picture is taken.

**Questions, before the switch may be turned on.**

1. Until now a person pressed a button ("Use my Instagram photo")**Questions.**

1. Until now a person pressed a button ("Use my Instagram photo") before a picture was taken from her account.
   Now connecting the account is enough. Is connecting the account, on a screen that says nothing about a
   photo, a good enough basis for copying her profile picture and showing it on her public page? Or must the
   screen say so before she connects (one line), or ask?
2. Before a first photo the phone apps ask "I agree" once (section on the photo agreement: our copy is sent to
   the checking companies). The website asks nothing and points to the privacy page. With this change a picture
   is sent to those companies with no press at all. Is the privacy page enough for that?
3. Do Meta's and Google's rules for the sign-ins we use allow copying the profile picture this way, without a
   separate request by the person each time? (Instagram: the public profile picture read with Connect's own
   key. YouTube: the channel's picture from the YouTube Data API.)
4. A profile picture can show another person, or be a picture someone else owns. With the button, the host
   chose to use it. Now she has not chosen. Does that change who answers for it (the Host Agreement's promise
   that her pictures are hers to use)?
5. Which words would have to change, and how, for the step to be allowed: the line under the sign-in buttons,
   the Privacy Policy's two sentences quoted above, and the Host Agreement's part on her pictures (Astra named
   its section on the photo)? Astra's own proposal was a second button, "Connect my Instagram and use my photo",
   beside "Connect without a photo". Is a plain sentence under the button enough instead?

## 134. A call that is running when a new version starts (new, plan 184, 28 December 2026; found by two reviews; built on the website and in the phone apps)

How it is built: a new version of a document starts at midnight UTC, and from that moment each person it concerns
is asked to accept it before they do anything else (points 17 and 51). A call can be running at that midnight.
The person in it is now left in the call: their screen goes on reading the call, they can end it, and in the app
they can report and block right after it. The step that asks comes at the next thing they open. Joining a call,
coming back into one after a lost connection, and asking for more time still wait for the new version.

Questions:

1. Which version covers the rest of such a call: the one the person held when it began, or the new one? The
   documents say a new version applies from its day.
2. Is it all right that the person is not asked at the stroke of midnight, but some minutes later, when the call
   is over?
3. If the new version changes a money rule (a fee, a cancelling rule), which one applies to a call that began
   before midnight and ends after it?

## 135. A host collects as often as something is ready, with the charge on every collection (new, plan 185, 28 December 2026; the founder's decision; built on the website and in the phone apps)

How it is built: until now a host could press "Collect earnings" once in any 24 hours. That limit is gone (the
founder: "remove the 24 hours and keep 25 cents every collection"). She can collect whenever more than the
collection charge is ready, and each collection carries the charge: 25 cents in US dollars, Stripe's own price
for a host who is paid in her own money. The Host Agreement's section 7.1 says so in the draft of 28 December
2026, which had never been online and was corrected in place. The older points in this file that say "once
every 24 hours" (sections 20, 100, 112 and 130 among them) describe the rule as it was.

Questions:

1. For a host in the United States, Stripe pays her bank once a day on its own schedule. Two collections on one
   day can reach her bank as one payment: she then paid 25 cents twice, and Stripe charged for one bank payment.
   Section 6.4 says the 25 cents "covers what sending the money costs", and her screen says "Each collection costs
   25 cents, which is Stripe's charge." Are those two sentences still fair, or should they call it our charge for
   a collection? (Stripe also takes 0.25% of each bank payment and $2 for each month a host is paid, which the
   app pays itself.)
2. There is no limit on how many times a day she can collect. Does any rule (consumer or platform-to-business
   law, in the United States, the United Kingdom or the European Union) ask for one, or for a notice that
   collecting often costs more?
3. The draft of the Host Agreement was changed in place, without a new version, because it had never been
   online. Is that sound, also for the few test accounts that accepted it on a developer's computer?


## 136. The 25 cents of a collection is called the "payout fee" (new, 28 December 2026; the founder's decision; built on the website and in the phone apps)

Until now the app called the 25 cents it keeps each time a host collects her earnings the "collection
charge". The founder: that "sounds... not so good", like collecting a debt. He first thought of "payment
processing fee" and "payout processing fee". The first already names another fee (the 2.9% plus 30 cents of
a card payment), and the second differs from it by one word, so he chose "payout fee".

What changed: the name only, wherever a person reads it. The earnings screen ("$94.55 to your Stripe account
after the $0.25 payout fee."), the emails, the phone apps, the pages for staff, and the newest draft of the
Host Agreement (28 December 2026): its short version, sections 6.4 ("The payout fee."), 7.7, 21.5, 21.7,
21.8b and 21.9, and its summary of changes. That draft had never been online, so it was corrected in place.
The drafts before it keep "collection charge". The amount, when it is taken and who keeps it are what they
were. One sentence of that draft was also corrected, found while reading it for this change: section 21.9
(a host who changed her country) said each collection takes "the payout fee of section 6.4"; it now adds
"or of section 21.8b for earnings in your own currency", as section 21.8b itself says.

**The fee line a host reads (the founder's sentence, 28 December 2026).** Under "Fees and how I am paid", under
a country when she starts, and on the apps' earnings screen, "Each collection costs 25 cents, which is Stripe's
charge." now reads: "In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to
send money to your bank." (For earnings in Australian dollars: "a payout fee of 0.25% plus 25¢".) It no longer
says the 25 cents is Stripe's charge for a collection. What Stripe charges, by its price list of that day: "0.25%
+ 25¢ per payout sent", a payout being one payment to her bank, and $2 for each month in which an account is
paid. A host in the United States is paid by Stripe once a business day however often she collects; the app pays
the 0.25% and the $2 itself. I proposed "to help cover", because 25 cents is not always what Stripe charges; the
founder kept "to cover", as section 6.4 says "covers".

**Shortened on 1 January 2027 (the founder's wording).** He found the ending too long. The sentence now reads:
"In addition, a 25¢ payout fee is taken each time you collect, to cover Stripe's transfer to your bank." (In
other money: "a payout fee of 0.25% plus 25¢ is taken each time you collect, to cover Stripe's transfer to
your bank.") It stands where the longer one stood: her fee list, under a country on the sign-up form, and in
the answer under "What does it cost?" on the page for creators (section 61). What it claims is what the longer
one claimed: what the fee is for, and not that the 25 cents is Stripe's price. Two wordings of his own were set
aside on my advice: "for Stripe's transfer fee" and "Stripe's transfer fee to your bank", because each names
the 25 cents as one fee of Stripe's, which it is not for a host who collects twice in a day. He asked whether
the $2 that Stripe charges for each month in which an account is paid should be named in the sentence. My
answer, which he took: no, because the host does not pay it; the app does. The newest Host Agreement (31
December 2026), section 6.4, already says the payout fee is "a fixed fee of ours for each collection, not
Stripe's bill for your collection passed on", and that what Stripe charges us "can be more or less than the
fee". It does not name the $2 a month or the 0.25%. Nothing in the agreement was changed on this day.

Questions:

0. Is "to cover Stripe's charges" fair where a host collects twice in one day (50 cents, one bank payment), and
   where 0.25% of a large bank payment is more than her 25 cents? The page for creators (section 61) says the
   same sentence since that day, in its answer under "What does it cost?".
1. Section 6.4 says "we keep 25 cents, which covers what sending the money costs". Is "payout fee" a fair
   name for a fee that Connect keeps, and not Stripe? (The page for creators said Stripe "has ... a 25-cent
   fee each time you collect your money", section 61, until the sentence of question 0 took its place.)
2. Sections 6.4 and 21.8b now say "the payout fee" where they said "the charge" for short. Does any other
   sentence of the agreement still read as if "fee" there meant only our fee for hosting and payment
   processing (section 6.1), for example "No other fees" in section 6.6?
3. (1 January 2027) Is "to cover Stripe's transfer to your bank" on the screens fine beside section 6.4, which
   says the fee is ours and not Stripe's bill passed on? And should section 6.4 name what Stripe charges us
   beyond the payment itself (today 0.25% of each payment to a bank, and $2 for each month in which an
   account is paid), so that "covers what sending the money costs" is seen to include them, or is it better
   left as it is, so that the agreement does not repeat a price list Stripe can change?

## 137. A host is not asked which currency: it is her country's (new, 28 December 2026; the founder's decision; built on the website and in the phone apps; the switch was off until section 138)

Plan 182 (section 130) let a host in Australia choose between Australian dollars and US dollars, with a small
"A$ | US$" bar at her price, until her first request. The founder took the choice away: "do native currency
only", "No switch at all", "do "no button anywhere"". Tom signs up, picks "Australia", and his price field
says "Price per 15 minutes, in Australian dollars (at least A$1)" with "A$" in it. He is not asked, and he
cannot change the currency later, except by changing his country (those rules, in section 130, are unchanged).
A host in the United States, or in a country the plan has not reached, has her prices in US dollars. The
founder's switch is "off" or "on for everyone"; it is off, so today every price is in US dollars. No host has
signed up yet: the app is still in development.

1. **The Host Agreement's section 21.8b has new words** (the founder, 28 December 2026: "Reword it now";
   a new draft of 29 December 2026, because the draft of 28 December was online; only this paragraph
   differs). Before, it said: "We may let you set your prices in the currency of your own country … You have
   the choice only while nothing that carries an amount stands with you on Connect … Everything you sell
   follows that one choice". Now: "Your prices are in US dollars, unless they are in the currency of your own
   country. They are in the currency of your own country where we had opened that currency for your country
   when you made your host profile. Today that currency can only be the Australian dollar, for a host in
   Australia; we are not obliged to open it, and we may close it again for hosts who start later. You do not
   choose the currency of your prices, and you cannot change it: it stays as it is, unless you change your
   country (below). The form shows you the currency before you set your first price. Everything you sell is
   in that one currency". The words are the builder's, not the founder's. Are they right? In particular: (a)
   "where we had opened that currency for your country when you made your host profile" ties the currency to
   one moment; is that clear enough for a host who made her profile a day before we opened it and stays in US
   dollars? (b) "we may close it again for hosts who start later": a host whose prices are already in
   Australian dollars keeps them (the app does that); should the section say so in as many words? (c) The
   Payment Terms, section 1.3a, still say "We may let a host set their prices in the currency of the host's
   own country". They were left as they are, because they promise a customer nothing about a host's choice.
   Should they follow?
2. Does any rule require that a host can choose the currency she sells in, or can keep US dollars? An
   Australian creator whose fans are mostly in the United States can no longer list her calls in US dollars.
   (Astra, the second reviewer, raised this as a business point when the founder had it asked.)
3. The builder's own choice, not the founder's words: from the phone apps, a form that names no currency, or
   US dollars, is saved in US dollars also for a host in Australia with the switch on. That is an app from
   before the plan, or a screen that was open while the founder switched it on: the host saw "$" when she
   typed her number. The other way round is refused: a number is never read in a currency the form did not
   show. On the website a form whose currency is not her country's makes no profile: she is back on the form
   in her country's currency and types her price again. Is that the right side to err on?

## 138. A host's own currency is on from the start (new, 28 December 2026; the founder's decision; built)

Until this day the switch for a host's own currency (sections 130 and 137) was off, and the plan was to open it
only after three things: Stripe's written answers, a lawyer's reading of the new Payment Terms and Host
Agreement, and the phone apps that know about it in the stores. The founder decided otherwise: "it shouldn't be
off, it should be on by default". There is no real host and no real customer yet; the app is in development.

What is true now: Tom signs up as a host and picks "Australia". His price is in Australian dollars, and Sam, who
books him, is charged in Australian dollars by Sam's own bank's exchange. Everyone else's price is in US
dollars. A reader abroad sees a rough "about" figure in their own currency beside a price.

1. The Payment Terms (version of 28 December 2026, section 1.3a) and the Host Agreement (version of 29 December
   2026, section 21.8b) that describe this are drafts no lawyer has read, and they are what a person accepts
   today. Must a lawyer read them before the first real host or customer, and is anything in them unsafe to
   show even to test accounts on a public address?
2. Stripe's written answers (plans/182-a-hosts-own-currency.md, "What to ask Stripe") are not in: among them
   whether Connect may charge in Australian dollars from a US account for a host in Australia the way the app
   does, and who carries an exchange. Is there a legal risk in a first real payment before those answers?
3. The rough "about" figure: it is marked as rough and the charge is always in the host's currency. Is that
   marking enough where a consumer law asks for the price a person will pay (the EU, the UK, Australia)?

## 139. A host's page can be "Unlisted" (new, plan 188, 28 December 2026; the founder's decision; built on the website and in the phone apps)

A host's page stood one of two ways, public or hidden. The founder added a third, in his word "Unlisted":
Jordan's page opens for anyone who has its address (they can book her and follow her), but she is in no search
and no suggestion of ours, her page is not in the list we give to search engines, and it tells a search engine
not to list it. No host has signed up yet: the app is still in development.

1. The Host Agreement (the part on being found by search engines and AI services) says "**You can stop it** by
   hiding your page." Choosing "Unlisted" stops the same handing over, and her page keeps working for the people
   she sends its address to. The agreement was not changed. Should it name "Unlisted" beside hiding?
2. An unlisted page still gives a chat app the small card it draws from a link (her name, her photo, one line),
   when someone pastes her address into a message. That is the builder's choice: she sends the link herself. Is
   that covered by what the agreement says about "the other channels", or should it be said?
3. We do not ask a search engine to drop a page that was public and is now unlisted. The page says "do not list"
   from then on, and the agreement already says "it can take some time until that shows everywhere". Enough?

## 140. The box on the Hosting page no longer says what the Identity Check Notice changed (new, 28 December 2026; the founder's decision; built)

**What it is.** A host who passed the identity check under an earlier Identity Check Notice accepts the notice in
effect with one button on her Hosting page (point 62, decision 19). When she owed something else as well (the Host
Agreement, or the answer to "How do you offer paid calls?"), the box said: "The Identity Check Notice has a new
version too. It says that our team may look at your ID picture at Stripe when a customer reports that someone else
took one of your calls. You accept both together below." The founder had that sentence removed on 28 December 2026,
as he had the other sentences of this box removed the day before. The box now has its title ("Three things we need
from you" where it counts them), the question, and the line by the button: "By pressing "Save" you agree to the
Host Agreement and the Identity Check Notice.", with each name a link to the version in effect.

**What stays.** A host who owes the notice alone still reads the sentence about her ID picture in the box. The
notice itself says it.

**Questions.**

1. Staff looking at a host's ID picture is a new use of it. Is a link to the notice beside the button enough for
   her agreement to that, or must the screen itself say it in a sentence, as it did?
2. If it must be said: is one short line enough ("New: our team may look at your ID picture after a report."), so
   that the box stays short?

## 141. Every host outside the United States is paid in her own name and in her own currency (new, plan 189, 28 December 2026; the founder's decision; built on the website and in the phone apps)

The founder, looking at the "My price" form with Belgium picked and a price still in US dollars: "the logical
simple thing to do is when I change "country" here, the currency also changes with my country selection", then
"build it for all the countries."

What is true now: Marie signs up as a host and picks "Belgium". Her price is in euros. Sam books her and his card
is charged in euros, **in Marie's own name**: on his statement the short name of her page stands after the app's
name, the money is in Marie's own Stripe account from the moment it is taken, and it waits there until she
collects. This is how the six countries of sections 78 onward already worked; it now holds for **every country
but the United States and Hungary** (the United Kingdom, the other countries of the European Economic Area,
Switzerland, Canada and the six). It was chosen because only a charge in the host's name can be in her currency at
Stripe. Two countries' hosts still have US-dollar prices: Japan (paid in her own name; the yen is not built) and
Hungary (the forint is not built, so a host there stays exactly as before: Connect charges the card in its own
name, in US dollars, and sends her share, which Stripe exchanges into forints).

Before this day a host in the United Kingdom, Europe, Switzerland or Canada was paid "Connect's way": Connect
charged the card in its own name and sent her share. There has been no real host, so nobody is moved from one
way to the other.

The new drafts are the Host Agreement of 30 December 2026 (section 21, now "Hosts outside the United States",
which says in its first sentence that it is for every country other than the United States and Hungary;
21.3, 21.5, 21.8b, 21.9; 3.8 and 10.8 follow) and the Payment Terms of 30 December 2026 (1.1a, 1.3a, 11.5).

1. **Who the seller is, in Europe and the United Kingdom.** The host is now the named seller on the card
   statement and at Stripe ("merchant of record") in the EU, the EEA, Switzerland, the UK and Canada, not only in
   the six. Does that change what Connect must tell a consumer there about who they contract with and who is
   liable (the EU's rules for online marketplaces, the UK's Digital Markets, Competition and Consumers Act)? The
   Terms of Service already say the call is the host's service; is that enough, or must the booking page name the
   host as seller in so many words?
2. **VAT.** With the host as seller of record in the EU and the UK, who must account for VAT on the call (a
   digital or a live service; a private host under the threshold; a host who is a business), and who on Connect's
   2% fee to the host (a service from a US company to a host abroad: reverse charge for a business, and for a
   private person)? Does being "merchant of record" at Stripe change the answer compared with Connect charging in
   its own name?
3. **The host's details shown by Stripe.** Section 21.2 of the Host Agreement says Stripe may show the customer
   the name, the address and the phone number of the host's Stripe account, "as its rules for your country
   require". For a private host in the EU or the UK that can be her home address. Connect itself never shows a
   private host's name or address (sections 74 and 131). Is the warning in 21.2 enough, and must it stand on the form before she sets up payouts, not
   only in the agreement?
4. **Money waiting in her own account.** Her earnings wait in her own Stripe account with automatic payouts
   switched off, until she presses "Collect" or 75 days have passed. Does holding back a payout she is entitled
   to at Stripe raise a point under the EU's or the UK's payment rules (PSD2, the UK's Payment Services
   Regulations), given that Stripe, not Connect, holds the money? Is the 75-day automatic send a sound answer?
5. **The fee list by country and card** (21.3 and 21.8b). The fee depends on where the customer's card is from:
   for Marie 1.5% plus €0.25 with a card from the European Economic Area, 2.5% with a UK card, 3.15% with any
   other, each with Connect's 2% on top. Under the EU's Platform-to-Business Regulation and the Digital Services
   Act, is a list like this clear enough, and is "a change of these rates is a change of our fees" (30 days'
   notice, section 6.7) the right rule when Stripe changes its price?
6. **Premium cards.** Stripe charges Connect 2.8%, not 1.5%, for a "premium" European or UK card, and the app
   cannot know that before it charges. The host's fee stays the written one and Connect carries the difference;
   21.8b says so. May Connect later change to charging the host the real cost, and what notice would that need?
7. **Amounts "in round numbers".** The limits (the lowest and highest price, a tip from 2 to 500, the 1,000 of
   the 30-day rule) are not exchanged from US dollars: they are the same number in euros,
   pounds and francs, 5 times as large in zloty and lei, 10 times in kronor and Hong Kong dollars and 25 times in
   koruna. Both drafts say "round numbers we chose, not an exchange rate". (The smallest amount a card is
   charged, and the fixed part of a payout's fee, are not under that rule: each is Stripe's own figure for the
   currency, for example 30 pence, 15 koruna, 55 centimes.) Is it a
   problem that hosts in different countries have limits of different real worth?
8. **One country left out.** A host in Hungary is the only one in the European Economic Area who is still paid
   Connect's way and in US dollars, with the exchange into forints at Stripe's rate, while her neighbours are paid
   in their own name and currency. The reason is technical (the forint's very small unit). Is treating hosts of
   one member state differently for that reason a problem under the EU's rules against discrimination by place
   of residence (the Geo-blocking Regulation, the Services Directive), and does the Host Agreement need to say
   more than that section 21 is not for Hungary?
9. **A move changes her currency.** Marie moves from Belgium to Sweden: she types a new price in kronor, her
   membership is switched off, and calls booked before keep their euros (21.8b, "If you change your country";
   10.8). A host with a US-dollar price keeps US dollars wherever she moves. Is ending a membership because of
   the host's move fair to the member as worded (10.8), in the EU and the UK?
10. **Projects closed abroad.** A host who is paid in her own name (every country but the United States and
    Hungary) cannot run a project or take contributions (21.4, 21.9), because those are built for Connect
    charging in its own name. A host in Hungary is still paid Connect's way, so she can. Is "for now" in the agreement
    enough, and is treating hosts differently by country a point under the EU's rules against unjustified
    geo-blocking or the Platform-to-Business Regulation?
11. **Japan.** A host in Japan still has a US-dollar price and is charged in her own name with an exchange.
    Section 21.10 (her duty to give her details) is unchanged.
12. **Stripe's own rules.** Charging "on behalf of" a host in each of these countries from a US platform, in her
    currency, worked for all 37 countries in Stripe's test mode on 28 December 2026. Stripe's written answer
    that it is allowed for real payments in each country is not in (plans/182, "What to ask Stripe").
13. **What she reads about the fee before she applies is one line, for the price she typed** (the founder, 29
    December 2026, looking at the paragraph that stood under the country: "this text, way to long … no human
    should go through the torture to read through all that text", "I don't understand why people need to know
    all that information"; then "just a bit of our cut, the Stripe's cut, so the host knows"; then "we use 20
    because that was what the person typed. so this whole description shouldn't even appear if nothing was in
    the money amount box", each cut with its amount, and 'should it be "plus €0.25 per call"?'). The form now
    asks "Which country are you in?" first and her price second. While the price field is empty nothing is said
    about a fee. Once Marie types 20 she reads under it: "If a 15-minute call costs €20.00, you get €19.05:
    Creator Blvd's fee for hosting is 2% (€0.40) and Stripe's payment processing fee is 1.5% plus €0.25 per call
    (€0.55). A card from another country can cost up to 1.65% more." The amounts follow the field as she types;
    they are worked out on her device with the same arithmetic the server charges by (a test holds the two
    together). Nothing else stands there any more: not the amount for each kind of card (a UK card adds 1%, a
    card from outside the European Economic Area 1.65%; the line says only "up to 1.65% more"), not the payout
    fee (0.25% plus €0.10 each time she collects), not her short name on the customer's card statement, and not
    that her earnings wait in her own Stripe account. The same line stands on the form where a host changes her
    country, under her price on her Hosting page, and in the phone apps. A host in the United States or Hungary
    reads no such line when she applies, as before. The Host Agreement she accepts with the same button states
    all of it (section 21); the "Become a host" page names the payout fee; and once she is a host the fee's
    lines stand behind "Fees and how I am paid" and the payout fee beside "Collect earnings". Is one line, shown
    only once a price is typed, with the agreement behind the button, enough notice of the fee before she
    applies (the Platform-to-Business Regulation's plain and intelligible terms; consumer law does not apply to
    her as a seller), and is "can cost up to 1.65% more" exact enough?

## 142. "End call now" ends a call for both only while the other person is in it (new, 29 December 2026; the founder's decision; built on the website and in the phone apps)

What was wrong: a customer came in at the start of a booked call and pressed "End call now" a few seconds later,
before the host was in. The room closed, she could not enter, the record showed him there and her not, and the
call counted as one she had missed. Two such calls paused her as a host (section on plan 99), and the money of her
members' running months went back to them.

What is true now (the founder: "the 'End the call for both' button shouldn't even appear if the other person is
not in the room"): the choice is offered, and works, only while the other person is in the call (in its room
right now, or in it at some time since the booked start). A person alone in the room can only step out; the room
stays open for the other person until the booked end. A call now ("End call") is as before. Also new: when a
customer blocks the host of a call under way, that is kept on the call's record (also after he unblocks her), and
a call she then has no time in no longer counts as missed.

1. The Community Rules say: "On a call: press 'End call now'. The call ends for both of you at once, and nobody
   can come back in." The Host Agreement (4.7) says to end a call that breaks the rules with that button. Both
   speak of a call the other person is in, where this is still exactly so. **Do the two texts need "once the other
   person has joined", or do they stand?** (Not changed: a new version of the Host Agreement asks every host to
   accept again.)
2. The booking words tell a customer that ending the call himself costs his whole booked time, and that a press
   before the booked start costs what cancelling at that moment costs. A press before the host has come in now
   does nothing at all, so he pays less than those words say, never more: he pays for the host's time in the room
   if she comes, and nothing if she does not. **Is "less than told" enough, as in section 25?**
3. A host is still paused after two booked calls she did not come to. With these two doors closed, is there
   anything else a host should be told about how "missed" is decided, beyond the Host Agreement's section on it?

## 143. A member's month is not charged when the host's calendar has no room for it (new, 29 December 2026; plan 191, part 1; built on the server, no screen changed)

What was wrong: a host could take every date off on her calendar while her usual week stayed on paper. The app
counted room for members from the usual week only, so each member's month renewed and was charged although nothing
could be booked, and the unused time became the host's money at the month's end.

What is true now: before a month starts (a renewal, a "Resume", a "Join") the app counts the hours that really
stand on her calendar in that month. If the member's time no longer fits, no month is charged. At a renewal the
member is then paused, and told so by email and on their membership page: "Paused because of Maya Chen's
availability." (the founder's words of 29 December 2026; before: "Paused, because the host's hours no longer have
room for it."). The page of a paused membership no longer says "It costs nothing and gives no member time. You can
still book Maya Chen like any customer."; what resuming gives is said there in one short sentence, the founder's words:
"When you resume, you get your membership at the price you had." (before: "…Maya Chen's membership time of that
day, at the price you had (or at Maya Chen's member price of that day, if that is lower): you tick the box, enter
a card, and a new month starts."). The exact time and price, and the lower price where hers is lower, stand on the
page where they resume, before they agree. A member whose pause keeps nothing of theirs reads "When you resume,
you get Maya Chen's membership as it is on that day." The pause email still says that nothing is charged while it
is paused, and still says the longer sentence about the price. The longest-standing members who fit keep their place. At "Resume" the request is
refused and the membership stays paused as it was; at "Join" the request is refused and the invitation stays open.
Neither writes a new pause or sends that email. A member never resumes by itself.

What is still open: a month that has already started is not touched. If the host takes its dates off after it
started, the member's unused time still expires to her at the month's end (time of a booked call she cancels is
paid back, as before). Paying the unused part back in that case is a money rule the founder has not decided.

1. The membership wording tells a member that unused time expires at the month's end. **Does it need a sentence
   for the case that the host herself took the month's dates off after it started, or is that covered until the
   founder decides the pay-back?**
2. A member is paused, not ended, when the hours do not fit, and is told by email. **Is the existing sentence
   enough, or must the member be told which dates were taken off?**

## 144. A host is warned before her dates pause a member, chooses whom, and may write to them; a paused member is told when there is room again (new, 29 December 2026; plan 191, parts 2 and 3; website and phone apps)

What is new on the host's side: when she takes dates off on her calendar and a member's coming month would then
not fit, nothing is saved at first. She reads: "If you cut these hours, you would not have enough hours to keep
all your members. Add 2 more hours between January 10 and February 9 to keep Sam's membership." She can go back
and add hours, or choose for each member "Keep" or "Pause on January 10", and write to each member she pauses a
message of their own, of up to 300 letters. Nobody is written to at that moment. When the member's month ends and the hours are still short, the
member is paused (point 143), and the pause email and the member's own membership page carry her words:
'Maya Chen's message: "…"'.

What is new on the member's side: a member paused because the host's hours had no room gets, when there is room
again, one row on the home page ("Maya Chen has new openings. Resume your membership while they are still
available.", with "Resume" and an "×") and
one email with the same sentence. One email for each pause. Nothing resumes by itself: the member presses
"Resume membership" on the membership's page, with the price and the agreement shown there as before.

1. The host's message is her own free text, sent to a member in an email from us and shown on his page. Like the
   other short notes a host writes with an answer to a request, it does not pass the word filter that messages in
   the app's own messaging pass. **Is that acceptable, or must it be checked like a message?**
2. The "there is room again" email is sent without the member having asked for it. We treat it as a notice about
   the member's own paid membership (like "your membership is paused"), not as advertising. **Is that right for
   the United States and for the other countries we open in, or does it need an unsubscribe line?**
3. The host chooses which member is paused. The longest-standing member is kept unless she chooses otherwise.
   **Does the membership wording need to say that the host may choose who is paused when her hours are short?**

## 145. May the line "By continuing you agree to the Identity Check Notice." leave the host's buttons? (a question, 29 December 2026; BUILT the same day on the founder's word, before your answer)

**What the founder wants.** The small line under every button that starts an ID check (section 124) annoys him. His
wish: the Host Agreement a host accepts when she presses "Start" says that she also agrees to the Identity Check
Notice, and the line leaves every host button. He asked for a reading of the law first. What follows is the
builder's own reading of the texts named, not legal advice.

**What was built (29 December 2026).** The founder read the findings below and the builder's advice to wait for
you, and decided: "take them off". Nobody uses the Service yet, and every text named here is a draft. Please tell
us if any of it has to go back.

- **The Host Agreement** (draft of 30 December, new section 2.1b) names the Identity Check Notice and says: by
  accepting the agreement she confirms she has read the notice, agrees in writing to what its section 6 says
  (the collection, the face measurements, the time they are kept), and promises that every identity check on her
  account is her own. It says that this covers each check she starts as a host, that no line stands beside her
  buttons, and that Stripe asks again on its own page, where she can say no.
- **What is written down.** When she accepts the Host Agreement (at "Start", in the box on her Hosting page, or on
  the screen for a new version), one line is written for the Host Agreement and one for the Identity Check
  Notice in effect, with the same moment. The line of each check still keeps the notice's version.
- **The buttons.** The small line is drawn only for a person who has NOT agreed to the notice in effect. So a
  host's buttons stand alone. A customer reads the line at his first press, as before, and not again for a later
  try under the same version of the notice. If the notice changes, a host who has not passed the check reads
  the line under her button again, and a host who has passed is asked in the box on her Hosting page, as before.
  A button under which no line is drawn sends no word about the notice, so nothing can be written down as agreed
  that the page did not show.
- **The Identity Check Notice** (new draft of 30 December) says how each kind of person agrees, and no longer
  says it is linked beside every button. What is agreed to (section 6's bold sentence) is unchanged, word for
  word. **The Privacy Policy** (new draft of 30 December) says the same in the one line of its table in
  section 3.
- **Not changed:** Stripe's own screen with "Agree and continue" and "Decline" comes right before the photo, as
  before. The face check before a call keeps its own consent (the Face Check Notice).

**What was read (29 December 2026), and what each says.**

- *Stripe's own screen* (read in Stripe's test mode, on the screen a real person gets before the photo and the
  selfie). Its words: "[business name] works with Stripe to verify your identity. You'll take a photo of a valid
  photo ID, then take a selfie to make sure it's yours. [business name] will only have access to this
  verification data. Stripe uses biometric technology on your images to make sure it's you. You can delete your
  data at any time." Two buttons: "Agree and continue" and "Decline". So a separate yes, with a way to say no, is
  asked right before anything is captured, on a screen that names us. Stripe's pages say "Where Stripe collects
  biometric information, Stripe asks for your consent before collecting and using it"
  (docs.stripe.com/identity/explaining-identity), that by consenting there the person is "also granting consent
  for that business to use and access information captured" (support.stripe.com, "Managing your ID verification
  information"), and that "The business will not see the biometric identifiers". But Stripe's terms leave the
  duty with us: "User must obtain all consents from Submitted Individuals that are required for (a) User's use of
  Submitted Data", "User remains solely responsible for ensuring that User meets User's legal obligations", and
  "If Law requires, User must provide each individual with an alternative method of verification"
  (stripe.com/legal/identity, sections 5.6, 4.2(b), 2.3(a)).
- *EU and UK (GDPR).* Face data used to identify a person needs "explicit consent" or another ground of Article
  9(2). Article 7(2): a request for consent inside a declaration that covers other matters must be "clearly
  distinguishable from the other matters". The EU board's Guidelines 05/2020 on consent: "if consent is requested
  by electronic means, the consent request has to be separate and distinct, it cannot simply be a paragraph within
  terms and conditions" (paragraph 71); "consent cannot be obtained through the same motion as agreeing to a
  contract or accepting general terms and conditions of a service" (paragraph 81); "If consent is bundled up as a
  non-negotiable part of terms and conditions it is presumed not to have been freely given" (paragraph 13). The
  UK regulator's pages could not be opened (a robot check); what a search shows of them says the same: consent
  "separate from other terms and conditions", explicit consent "expressly confirmed in words".
- *Washington, My Health My Data Act* (RCW 19.373.010, .030). Face data from which a template can be made is
  "biometric data", which is "consumer health data". Consent "may not be obtained by" a "consumer's acceptance of
  a general or broad terms of use agreement or a similar document". The request for consent must come before the
  collection and "clearly and conspicuously disclose" the kinds of data, the purpose, who receives it and how to
  withdraw. There is no size limit for the business. One way round consent: collecting what is "necessary to
  provide a product or service that the consumer" asked for.
- *Washington, biometric identifiers* (RCW 19.375). Its notice-and-consent rule does not reach a check made for a
  "security purpose", which includes preventing fraud.
- *Illinois* (740 ILCS 14/15(b), as amended in 2024). Before collecting: tell the person "in writing" that
  biometric data is collected, "the specific purpose and length of term", and receive "a written release", which
  now includes an "electronic signature". The text does not ask for a separate paper.
- *Texas* (Business and Commerce Code 503.001(b)). The person must be informed "before capturing the biometric
  identifier" and give consent. No form is named.

**The builder's reading.** Her yes to the face scan cannot rest on the Host Agreement alone: for the EU, the UK
and Washington the texts say in so many words that such a yes may not be a paragraph in a general agreement
accepted with the same press. Illinois and Texas would allow it on paper. But the line may still be able to go,
on another footing: the separate yes is Stripe's own screen ("Agree and continue" / "Decline"), right before the
scan; the Host Agreement then carries the information (our Identity Check Notice, with the purpose and how long)
and her promise that the check is her own.

1. **Is Stripe's own screen a valid consent for us too** (explicit consent in the EU and the UK; consent under
   Washington's My Health My Data Act; a written release in Illinois; consent in Texas), given that it names us
   but says nothing of how long, and that Stripe's terms leave the duty to obtain consents with us?
2. **If it is, may our own line leave the host's buttons**, with the Identity Check Notice accepted as part of the
   Host Agreement at "Start", possibly days or weeks before the check? Or must the notice (purpose, length, who
   receives the data, how to withdraw) stand, or at least be linked, at the button, to count as "informed" and
   "before"?
3. **Washington:** may we rely on "necessary to provide a service the consumer requested" for a host's ID check
   (no host may take a call without it), so that no consent of our own is needed there?
4. **The promise "I am doing this check myself, with my own ID"** (section 124): is it enough inside the Host
   Agreement, accepted at "Start", against a manager who does the check for a creator?
5. **A customer** who verifies his ID never accepts the Host Agreement. His line stays on the page "Verify
   who I am" for his first press; as built, he is not shown it again for a later try under the same version of
   the notice. Is that the right split, or should the Terms of Service carry it for him?
6. **A check that is done again later.** As built, a yes given once (in the Host Agreement, or at a customer's
   first press) covers every later check under the same version of the notice, and the notice's new draft says
   so. Does it cover a new check months later?
7. **No other way than the face scan is offered** to a person who presses "Decline". Stripe's pages say some laws
   (they name the GDPR) may require one. Do we need one, in which countries?
8. Stripe's screen shows the name of our Stripe account. On the test account it reads "connect-app". **Before
   launch the live account must show "Creator Blvd"**, or the yes names a business nobody knows. (A to-do for the
   founder, not a question.)

## 146. A host would type her price per hour, while the agreements speak of a price for each 15 minutes (a plan, 30 December 2026; NOT built)

From `plans/194-price-of-a-real-call-and-an-hourly-price-box.md`. **Built so far:** a host's card says the price of
her shortest call length ("$80.00 for 30 minutes"); and the host's price box asks for a price per hour (questions
1 to 3 are about what is built now: the Host Agreement's draft of 30 December, which was never online, says it in
section 6.1, and names the higher top price per hour, US $10,000.00); and the membership screens are built
(questions 5, 6, 9, 10 and 12 are about what is built now: the same draft says in section 10.1 that the member
price is set per hour); and a call that starts right now shows the customer only the price by the minute
(question 4 is about what is built now); and the page of a booked call and the receipt are built (questions 7,
8 and 11 are about what is built now). The whole plan is built.

**What is planned.** The box where a host sets her price would ask for a **price per hour** ("Price per hour, in
US dollars"), and show her the price per minute under it. The app would go on storing a quarter of that as her
price for each 15 minutes, and every charge would be counted from that stored number exactly as today.
Customers would not be shown an hourly price: a host's card says the price of her shortest call length
("$80.00 for 30 minutes", built), and her page already lists each length with its price.

**Questions.**

1. The Host Agreement, section 6.1, says "You set a price for each 15 minutes." The plan is a new draft that says
   she sets a price per hour and that a call's price is that price in proportion to its length. Is that enough,
   or must the agreement also name the stored price for each 15 minutes, since the Payment Terms tell the
   customer that "The price of a call is the host's price for each 15 minutes"?
2. An hourly price that cannot be divided by four to the cent ($99.99) would be taken as the nearest one that
   can ($100.00), and the page would say "Taken as $100.00 per hour." before she saves. Is a line on the page
   enough, or should the agreement say that a price may be rounded in this way?
3. The sentence under the box that says what she gets ("If a 15-minute call costs $25.00, you get $23.47: …",
   section 6 of the Host Agreement and point 141) would be worked out for a 1-hour call at the price that is taken (the price she typed, rounded as in point 2:
   $100.00 for a typed $99.99).
   The payment company's fixed 30 cents weigh less on a long call, so the share shown is a little higher than
   for her short calls (94.8% against 93.9% in that example). Is an example for one hour fair, or should the
   sentence be worked out for her shortest call?
4. **A call that starts right now** (the founder's decision of 30 December; built 31 December): the screens say
   only the price by the minute ("$1.67 a minute. You pay for the minutes you talk."), on the host's page, in the
   box where the customer asks, on the call's page and in the room. The sentence the customer agrees to beside
   the button, the point under "Full details" in that box ("You pay $25.00 per 15 minutes ($1.67 a minute) for
   the time you and Maya were both in the call") and the Payment Terms keep the price for 15 minutes as well,
   until you answer. The host of such a call reads her price per hour ("no fixed length, $100.00 per hour"). May the screen that
   shows the price before the customer asks name only the price by the minute, which is rounded to the cent, when
   the charge is counted to the second from the price for 15 minutes? And may the agreed sentence then drop the
   price for 15 minutes too?
5. **An invitation to a membership** (the founder's decision of 30 December): the heading would read "$60.00 a
   month for 2 hours of talk time with Maya", and under it only "70% off Maya's regular price and you do not need approval to book calls with Maya." in place of "Your member
   price is $7.50 per 15 minutes. Maya's regular price is $25.00 per 15 minutes, so the same time would cost
   $200.00 the ordinary way." The percentage is the member price against her regular price on that day, rounded
   down. Her regular price can change later, while a member's price stays. Is a percentage alone enough beside
   the sentences a person agrees to, or must the two prices stay somewhere on that page? Are there rules on
   announcing a price reduction that such a line must follow, for a service, in the countries we open in?
6. **The host's member price** would be typed per hour as well, and stored as a quarter of it. The Host Agreement,
   section 10.1, says "a member price for each 15 minutes": the same question as point 1.
7. **A receipt and the page of a booked call** (built 31 December 2026) name the price of the call that was
   booked ("$50.00 for 30 minutes"; for time added during a call "$25.00 for 15 minutes"; for a call that started
   right now "$1.67 a minute") in place of the price for 15 minutes, and a member's own lines would no longer name the member price
   for 15 minutes ("2 hours left this month", "$60.00 for 2 hours is held on your card when this month ends").
   A charge is still counted by the time in the call from the price for 15 minutes. Must a receipt show that
   rate, or is the price of the booked call with the time together and the total enough?
8. **The button that places the hold** (built 31 December 2026) reads "Confirm the call" in place of "Hold
   $80.00 and confirm the call". The amount stands in the line above it ("$80.00 is held on your card now. …"). Is a button without the
   amount enough for the customer's agreement to the hold?
9. **"You do not need approval to book calls with Maya"** (the invitation, the founder's words) is true for a
   call booked from member time. One call does need her answer: when the member's time left is shorter than her
   shortest call, he can ask for it part from his time and part by card at the regular price (plan 169). Must
   the line say so, or is it enough that the request's own screen does?
10. **"My next payment: $60.00 on Jan 30."** names the day the amount is held on the card. It is taken at the
    member's first booking of that month or 72 hours later. Is the day of the hold the right day to name?
11. **"Nothing is charged until after the call"** stands on the booked call's page (before already, and since 31
    December 2026 in the sentence for more than 2 days ahead: "$80.00 will be held on your card 2 days before the
    call starts. Nothing is charged until after the call." The line for a call sooner than that lost its end,
    ", and you are never charged more than that."). A late cancellation is charged at the moment of cancelling, which can be
    before the call's start; the cancelling rule stands beside the sentence. Is that enough?
12. **What a member no longer reads** (built, 31 December 2026). An invitation, the member's own page, a month's
    receipt and the invitation email no longer name the member price per 15 minutes: only what a month costs and
    the time it gives ("$60.00 a month for 2 hours of talk time with Maya", "2 hours of talk time: $60.00."). The
    email that tells a member the host lowered the member price says "has lowered the member price", without the
    amount per 15 minutes, and then what a month will cost. The Payment Terms still describe the member price
    for each 15 minutes, which is how every call from member time is counted, and the sentences a person agrees
    to when joining are unchanged. Must a member be shown the price per unit of time anywhere before joining, or
    is the monthly amount with the included time enough?

## 147. A host can send a few words with an invitation; the invited person answers "Accept" or "Decline" (new, 30 December 2026; plan 195; the founder's decision; built on the website and in the phone apps)

**What changed.** A host who invites someone to her membership is first shown what her members pay and get, and
may add a message of up to 300 characters. The invited person reads, in a box, on Home, on the host's page and in
the email: "Maya Brooks personally invited you to become a member", then what she wrote in quotation marks with her
name under it, then "The membership is $60.00 a month for 2 hours of talk time with Maya Brooks, and your bookings
do not need approval. This invitation is open until ...". The buttons are "Accept" and "Decline".

**Points to check.**

1. **"Accept" does not start the membership.** It opens the invitation's page, with all the terms, the tick "I
   agree to this, and to my card being kept ..." and "Join". Nothing is agreed to and nothing is charged by
   "Accept". Is the word "Accept" a problem when the agreement itself is two steps later?
2. **"Nothing is charged unless you join." is gone** from the box, the host's page, the paragraph of the
   invitation's page and the email (the founder: "remove"). Under "Join" the line "The next page asks for your card.
   Nothing is held before that." stays. Is that enough?
3. **"Your bookings do not need approval"** has the one exception of point 9 in section 146: a member whose time
   left is shorter than the host's shortest call asks for that call, and she answers it (plan 169).
4. **The host's message is user-written text that we store and send by email.** It passes the same word filter as
   a message, and is kept with the invitation as part of its record. It is not in the conversation between the two,
   so it cannot be reported with the "report" of a message; the invited person can report the host's page or
   block her. Does the Privacy Policy's description of what we keep cover it ("messages you send")? Do the
   Community Rules need to name it?
5. **"Personally invited"** is true: only the host herself can invite, one person at a time, after a call with
   that person.
6. **"Decline" tells the host nothing.** She gets no email and no notice; the person is simply no longer shown as
   invited, and she can invite them again (the limit on invitations to one person in 30 days stands).
7. **The invitation's own page no longer lists the host's next open times** (the founder: not needed). The page said
   nowhere that those times were promised; they stand on her page. Nothing in the agreement names them.
8. **The founder finds the six points a person agrees to before "Join" too long.** Which of them must stand on the
   page beside the tick, and which may be reached by one link (for example the two long ones: how the amount is
   first held and then taken, and the 14 days to cancel a first membership)? Nothing of this is changed yet.
9. **"(70% off the regular price)"** now stands in the invitation (the box, the host's page, the phone app) and as
   one line of the invitation's email ("That is 70% off the regular price."). It compares the member price per 15
   minutes with the host's regular price per 15 minutes on the day the invitation is shown, in whole percent,
   rounded down, and is left out when a member's time is not cheaper. Is a "% off" claim in order in this form
   (rules on price comparisons and reference prices)? The host can change her regular price at any time, so the
   percentage can change while an invitation is open; the email keeps the figure of the day it was sent.
10. **The host's words and a deleted account.** When the host or the invited person deletes their account, the
    message kept with an invitation is emptied, also where the invitation's line itself stays as a record of a
    membership that was joined. Is anything in it needed as a record?

## 148. A host can send a few words when she ends a member's membership; nobody is told "the host ended it" (new, 30 December 2026; plan 196; the founder's decision; built on the website and in the phone apps)

**What changed.** A host who presses "End membership" is asked "Are you sure you want to end Sam Carter's
membership?", as before. The question now holds a box, "Add a message to Sam Carter (optional)", for up to 300
characters. The member's email used to say "Your membership with Maya Lopez has ended: the host ended it." It now
says "Your membership with Maya Lopez has ended." and, when she wrote something, her words under it in quotation
marks, signed with her name. The member's own membership page says "Ended." (it said "Ended: the host ended it.")
and shows her words. The host's own email says "Sam Carter's membership with you has ended." The rest of both
emails is unchanged: not charged again, coming member calls cancelled, unused time paid back to the card.

**Points to check.**

1. **The member is no longer told in words that it was the host who ended the membership.** The founder found
   "the host ended it" cold. The email still names the host ("Your membership with Maya Lopez has ended."), says
   that unused time is paid back, and the page says that coming back needs a new invitation from her. Is it enough
   that the reason is not stated, or must a consumer be told who ended a paid, renewing agreement? Our records keep
   it: the membership's line still holds "the host ended it" and who ended it, and the founder's page shows both.
2. **The host's words are user-written text that we store and send by email**, as the few words sent with an
   invitation are (section 147, point 4). They pass the same word filter as a message; one that is refused ends
   nothing. They are not part of the conversation between the two, so the member cannot use a message's "report" on
   them; the member can report the host's page or block her. The founder's page for memberships shows the words, so
   a complaint can be looked at.
3. **A host could write something untrue or unkind about why she ends it.** The filter only stops slurs and crude
   words. Do the Community Rules need to name this text?
4. **A deleted account.** When the host or the member deletes their account, her words are emptied from the
   membership's line; the line itself stays as a record of what was paid.
5. **While the founder's switch "No messages between hosts and customers" is on**, an ending with words is refused
   ("Please end it again without a message"); an ending without words still works.

## 149. The points a person agrees to when joining a membership are shorter (new, 30 December 2026; plan 197; the founder's decision; on the website and in the phone apps)

**What changed.** The card on the page where a person joins or resumes a membership had six points, 271 words.
The founder found it far too long. It has six points and 160 words now, and its version went from "2026-12-24" to
"2026-12-30". The points read:

1. "You pay $160.00 a month, starting today. It renews by itself every month until you cancel."
2. "Each month the amount is first held on your card. It is taken when you make your first booking of that month,
   or after 72 hours at the latest."
3. "Time you have not used when a month ends expires and is not paid back."
4. "You can cancel at any time on "My account". The month that has begun is still paid for, and you keep its time
   until it ends."
5. "You can cancel your first membership with Maya Brooks within 14 days of joining, with "Cancel within 14 days"
   on your membership's page or by writing to us. Your membership then ends. You pay only for time you used, at
   the member price (a call you cancelled late or missed counts as used); the rest is given back. By joining you
   ask for your membership to start today."
6. "The Payment Terms have the full rules."

Above them, on the same card, stands "$160.00 a month for 2 hours of talk time with Maya Brooks". Below them is
the tick "I agree to this, and to my card being kept ..." and the button "Join". plans/197-shorter-membership-terms.md
lists every cut.

**Points to check.**

1. **Is the short version enough before a payment that renews?** It says the amount, that it renews by itself
   until cancelled, when the card is charged, and how to cancel. The rest is left to the Payment Terms, section 10.
2. **The last point is not a link.** Every page of the website has "Payment terms" in its foot; the phone apps
   show the sentence as text. Must the point itself open the Payment Terms?
3. **"Cancel now" is no longer on this page.** A member whose month is only held and who has booked nothing can
   still end it with no charge (Payment Terms, section 10.4; "My account" offers it). The page states only the
   stricter rule, "The month that has begun is still paid for". Is it a problem that the page leaves out a way
   out that is in the member's favour?
4. **The 14 days.** The page no longer says that a request in writing counts from the day it reaches us, nor that
   a late-cancelled or missed call counts only "if it was charged under your booking's terms". Is "a call you
   cancelled late or missed counts as used" right as a flat rule, and from which day must a written request count?
5. **"If the host lowers the member price, you pay less" is no longer on this page.** It stays in the Payment
   Terms, section 10.8.
6. **Payment Terms, section 10.2,** say the join page shows "the monthly amount, the time included, and these
   rules". It now shows the main rules and names the Payment Terms for the rest. Should 10.2 be reworded?
7. **People who joined under the longer points** keep the version "2026-12-24" on their record. Nobody has joined
   yet: there are no real users.

## 150. The wording added on 31 December 2026 for sections 119 to 149 (new, 31 December 2026; asked for by the founder)

**What was done.** The founder: "we added more lawyer things to check since we last did our edits of
agreements". Sections 119 to 149 were read against the newest drafts. Most of them had been written into
the documents by the change that raised them. Five documents got a new draft, named 2026-12-31, with what
was still missing: the Terms of Service, the Payment Terms, the Community Rules, the Host Agreement and the
Privacy Policy. The notices for the identity check and the face check, and the Copyright Policy, were not
changed. Nobody is emailed; everyone is asked once to accept the new drafts. No law was researched again for
this round: the new sentences say what the app does today, or close a gap in our favour. **None of it was
written or read by a licensed lawyer.** Please read each sentence; the section it answers is in brackets.

**Terms of Service.**

1. 7.5: in a booked call a person can end it for both only while the other person is in the room, or has been
   in it since the booked start; otherwise they can only leave, and the room stays open until the booked end
   (142). The Community Rules say the same.
2. 7a.1a, new paragraph: a host's few words with an invitation to a membership, with its pause and with its
   end are the host's own. They are notices about a membership, apart from the conversation, so the rules for
   messages (7a.3 to 7a.6) do not apply; we do not check them as a matter of routine; the words with an
   invitation or an ending pass the word check, those with a pause may not; staff can read them; the Community
   Rules apply (144, 147, 148). **Should the words sent with a pause pass the word check too?** (144, question 1.)
3. 9.3a: a report that someone else took a call is not counted for the general pause (126, question 22); a new
   line for a member's month that is not started when the host's calendar has no room (143).
4. 20.10: if a change to the arbitration section is rejected in time, the earlier section holds "as if you
   had never accepted the change", also for what happened in between; if not, the changed section holds from
   the day of acceptance; 20.10 decides from when a change to section 20 applies, and 23.4 stays (119, question 8).
   **The builder's choice.** Is it the right way round?
5. 23.2: a person in a call when a new version starts is asked when they leave the call and the screens that
   follow it; the call keeps its price, its cancelling rule and its refund rules (23.3); time added after
   accepting follows the new version (134).
6. 23.2: a new Copyright Policy alone brings no screen; its page's notice announces it, and it applies from its
   day "as far as the law allows"; a change in it that needs express agreement takes effect when the person
   next accepts a version of the Terms (119, question 6). **The builder's choice.** Should a new Copyright
   Policy bring the accept screen instead? That would be a change to the app.
7. 4.5: the Service may suggest a handle made from the name (128, question 5). The Host Agreement, 2.4b, too.

**Payment Terms.**

8. 1.3a: a host does not choose the currency; it is the country's where we opened it (137, question 1c).
9. 1.3a: the rough figure is worked out by us from the European Central Bank's euro reference rates, which the
   bank publishes for information only (130, questions 18a and 19l). Is naming the bank here enough?
10. 1.4: one price may be shown per call, by the minute or by the hour; a price by the minute is rounded to be
    shown, so that figure times the minutes can come to another amount ($1.67 times 30 is $50.10, the call costs
    $50.00); the charge counted from the price for each 15 minutes holds (146, questions 1, 4, 7).
11. 4a.5: a call whose charge a person at Connect decided does not make a card known (130, question 19k).
12. 10.1: one booking of a member still needs the host's answer, the call paid partly by card (146, question 9).
13. 10.2: the join page shows "the main rules in a few short points", which "are a summary and leave details
    out"; section 10 and the rest hold the full rules and are agreed to as well (149, questions 1 and 6). For
    the 14 days we give every member, a request in writing counts from the day it reaches us; where the law
    gives a right to cancel, sending it in time is enough (149, question 4). **The app's form for a written
    request goes by the day it arrived: a request sent in time that arrives late must be settled by hand.** A
    call cancelled late or missed counts as used "as far as it was charged under its booking's rules".
    "Accept" on an invitation starts no membership and no payment (147, point 1).
14. 10.8, new paragraph: a figure such as "70% off" compares two prices at the moment the page is shown or the
    email is written, can change, and "promises no saving later on" (146, question 5; 147, point 9).
15. 10.10: the message about an ended membership "need not say who ended the membership or why; we keep a
    record of it, and you can ask us" (148, point 1).
16. 10.11b, new: a month does not start and is not charged when the member's time does not fit the host's
    calendar (counted up to four weeks of her usual hours); a hold already placed is let go; the membership is
    paused; the host may choose who gives way first, and the Service then goes from the longest-standing member
    to the newest and keeps each whose time still fits; nothing resumes by itself (143, 144). Its last
    sentences are **the builder's choice, on a point the founder has not decided**: a month that has begun is
    not changed, a membership "does not promise you a particular day or time", unused time expires as 10.6
    says, and a member who could not use the time because the host took her hours away "writes to support",
    with the rights the law gives against the host untouched. The app still lets that time expire to the host
    (143, question 1). A first wording said so outright; Astra judged that an unfair term beside the Host
    Agreement's 10.2 ("You must offer enough bookable hours"), and it was taken out. What should it say?
17. 12.2: the cancel button works by the cancelling rule shown when booking and cannot tell whether the leisure
    exception applies; a person who believes it does not writes to support, "and what the law of your country
    gives you is paid back" (131, question 4). This keeps the promise without a change to the app. Enough?

**Host Agreement.**

18. 2.4a: "As an individual" on the form means as a private person; a person who works alone can be a
    business; words beside an answer or behind the "i", such as "most common", "are not advice and not an
    assurance"; being self-employed under section 3 is not an answer to the question; a business's own
    details are hers to give, the Service has no field for them, and "this does not remove a duty the law
    places on us directly" (131, questions 5, 10, 11; 132). **This
    does not settle those questions:** the form still points a host to "As an individual", and customers are
    still shown no details of a host who is a business.
19. 6.4: the payout fee is "a fixed fee of ours for each collection, not Stripe's bill for your collection
    passed on"; 7.1: she can collect as often as she likes, with the fee each time, "also when you collect
    several times in one day" (135; 136, questions 0 and 1). 6.6: the fees she pays "are the ones this
    agreement names" (136, question 2). The screen's line still says "to cover Stripe's charges".
20. 7.2: money that is only held counts towards the 1,000 in 30 days, and a wait once set is not shortened
    (130, question 19h). 2.2: a host who never set up payouts can normally change her country at once, unless
    money waits for her or a tip or contribution is under way; if her currency changes, requests waiting at a
    price in her earlier currency end (130, question 19j).
21. 10.7, new paragraph "Your few words": what she writes with an invitation, a pause or an ending is hers,
    the Community Rules apply, we may check it with the word check, refuse, remove or read it, and our message
    to the member need not say that she ended it (144, 147, 148).
22. 13.8: she can also stop being handed to search engines by setting her page to "Unlisted"; whether a search
    engine does as asked is up to it, and a chat program may still draw a small card from her address (139).
    The Privacy Policy, section 4.4, says the same in one sentence.
23. 17.2a: a call in which the customer blocked her while it was under way is not a missed call (142).
24. 21.8: where a bank gives the amount it takes back in another currency than the payment's, the Service
    takes nothing by itself; we may work out what she owes from Stripe's records, tell her the sum in writing
    and give her 14 days to object by email (130, question 19e). **That is done by hand: the app only tells the
    founder.** 21.8b: a host whose prices are already in
    her country's currency keeps it when we close that currency again (137, question 1b).

**Privacy Policy.**

25. 2.2: staff may write notes about an account; only staff see them; a person can ask for a copy, from which
    we leave out only what the law lets us; staff cannot change a note, a correction is recorded as a further
    note (125, question 2). Section 7: kept while the account
    exists, removed with the name after a deletion, kept like reports where we closed the account. **The
    copy and the correction are promises the founder must then keep by hand.**
26. 4.2: "staff" are people who run Connect or work for it, "as employees or under contract", support staff
    among them, with fewer people for the largest steps (125, question 1). The contract with a support person,
    and what applies when one works from another country, are still open.
27. 2.2: for a host, whether and when the notice about an automatic refund was shown on her home page (123).
    Section 3, the list of steps taken without a person: the check whether the host's calendar has room for
    a member's month (143, 144).
28. 2.2: the reader's country is guessed from the saved time zone or the connection, to show the rough figure,
    and is not stored (130, question 18c).
29. 2.3: a host's few words with a membership are kept with the invitation or the membership; those sent with
    an invitation or an ending are emptied when either account is deleted (147, point 10; 148, point 4).

**What no wording settles.** These stay as asked in their sections, and each needs you or a change to the app:
hosts who are businesses in the European Union and the United Kingdom are told of a changed agreement on a
page only, not on a "durable medium" such as an email (119, question 2; 131, question 8); a host's consent to
the face scan rests on Stripe's own screen (145); "(most common)" and the line behind the "i" (131, 132); who
the seller is, VAT and the tax reports of platforms now that a host abroad is paid in her own name (141;
131, question 7); Stripe's written answers (138); the photo taken by itself stays switched off (133).

**Astra's check (31 December 2026).** The second AI model (GPT-6.3 Astra) read the drafts against the code
and against each other: 11 points it called "must fix" and 9 smaller ones. All 11 and 8 of the 9 went into the
drafts before they were merged; the list above is the wording after that. The one not taken: it would have
the Host Agreement say that the 25 cents is limited to the largest share collected and point to other
thresholds by currency (sections 6.4, 7.1, 7.2), which is about sentences this round did not write.

## 151. The identity check: what counts as a try, and a check Stripe will not run because of the person's age (new, 31 December 2026; plan 200; the founder's decisions; all three parts are built: the rules on the server, the website and the phone apps)

**What changed.** plans/200-confirm-id-where-you-book.md. Four rules of the identity check changed:

1. **A try is a check Stripe really ran.** A person has three tries. Until now, opening Stripe's page and
   leaving it, or pressing "I do not agree" on Stripe's first page, used one. Now only a check that Stripe ran
   and answered counts (that is also what Stripe bills). A check that was opened and not sent in is cancelled at
   Stripe when the person starts again.
2. **The reason for a "no" is read from Stripe when the page is shown, and is kept nowhere.** Three reasons are
   told to the person in our own words: the ID has expired, the selfie did not match the photo on the ID, this
   kind of ID cannot be checked. Every other reason stays "The check did not go through. You can try again."
3. **Stripe's answer "under the supported age" pauses nobody by itself.** Stripe checks nobody under the age of
   majority where they live, which is 19 or 21 in some places. For such a check the app reads the birth date
   from the check's report, once, exactly as it reads a passed check's, and does not keep it. Only a whole birth
   date that gives an age under 18 pauses the account (as a passed check with an age under 18 always did). In
   every other case (18 or older, no birth date, part of one) nobody is paused.
4. **Whoever Stripe will not check because of their age gets no more tries,** and reads "Stripe cannot check
   your ID. Please write to us." A host in that place reads the same in the email about a new request.

**What is kept that was not kept before:** one word on the check's own line, "age_refused" (Stripe would not
check this person because of their age), and for a birth date under 18 the same "18 or older: no" that a passed
check already carries. Not the birth date, not Stripe's reason for any other "no".

**Points to check.**

1. **Stripe's terms do not allow its check to be used on a minor** (its list of uses that are not allowed names
   "verifying anyone considered a minor or who is under the age of 16"). Everyone confirms "18 or older" when
   signing up, before any check. Is that enough?
2. **18 in a place where adulthood begins at 19 or 21** (Alabama, Nebraska, Mississippi, several Canadian
   provinces): such a person cannot pass Stripe's check, so cannot host, and cannot book a host who only takes
   people with a confirmed ID. Our documents say "18 or older". Should they say "an adult where you live"? And
   is it a problem that the app tells such a person only "Stripe cannot check your ID. Please write to us."?
3. **A person found to be under 18 from a REFUSED check is paused**, on the birth date Stripe read from the
   document. The Identity Check Notice, section 3, says "We use your date of birth only to check whether you are
   18 or older. We do not keep it." and does not tell a passed check from a refused one. Is that wording enough
   for this use?
4. **The notice says of a check refused for an ID that is linked to another account: "It counts as one of your
   tries."** That stays true. The notice says nowhere how many tries there are or what uses one, so the new
   rule changed no sentence. Should it say so?
5. **Stripe's own page for businesses says, of a person who declines its check: ask your lawyer whether another
   way to verify, without face measurements, must be offered.** We offer none (section 46 asked this already
   for hosts; it now matters for customers of a host who only takes people with a confirmed ID).
6. **The agreement to the Identity Check Notice** is now given by the button in the box where a customer asks a
   host for a call (part 2, built on the website), with the notice linked under it ("By continuing you agree to
   the Identity Check Notice."), and no longer on a page of its own. The line is left out for someone who has
   agreed to the notice in force already. The notice already says "by pressing a button that starts an identity
   check and takes you to Stripe". Is the line under the button enough there too?
7. **What a customer reads before the check is shorter** (the founder's words, 31 December 2026). The box says:
   "Maya only takes calls from people who have confirmed their ID. To confirm who you are and that you are 18 or
   older, follow Stripe's identity confirmation steps." It no longer says, before the press, "a photo of your ID
   and a selfie on Stripe's own pages", "We never keep the photos", "needed once", or "Maya will see only that
   your ID is confirmed, never your ID or the name on it". All of that stands in the linked notice, and Stripe's
   own first page asks for the person's consent to the photos and the face check. Must any of it stand in the box
   itself? (After a pass the form still says: "Maya can see that your ID is confirmed, never your ID or the name
   on it.") The phone apps show the same box with the same sentences, and the same small line about the notice
   under its button (part 3): a press there is the person's agreement to the notice, with its version, as on the
   website.
8. **While Stripe is checking, the person reads "Stripe is verifying…" and "This may take 1 to 2 minutes."**
   Stripe gives no such promise of time. After three minutes the screen says "This is taking longer than usual.
   You can come back later."

## 152. After a bad call: a report's picture is chosen on the report's form, and a host is shown her ID choice after two blocks or reports (new, 1 January 2027; plan 203, part 1; the founder's decisions)

What changed, and the questions it leaves (plans/203-after-a-bad-call.md):

1. **The sentence about a report's picture is no longer shown before a picture is chosen.** Until now the page
   where a picture is added said, above the field: "You can add one picture to this report, for example a
   screenshot. Only Creator Blvd's team sees it. It is deleted 6 months after we close the report, unless it is
   still needed for an open case." The founder took it out, with the line "(JPEG, PNG or WebP, up to 10 MB)". The
   picture is now chosen on the report's own form with a button "Add a picture (optional)". After a picture was
   added the person reads "Your picture was added to this report. Only Creator Blvd's team sees it.", and the
   report's page says from then on "This report has a picture. Only Creator Blvd's team sees it, and it is deleted
   6 months after we close the report, unless it is still needed for an open case." The Privacy Policy is
   unchanged. Is it enough that who sees the picture and when it is deleted is said after it was added, and in the
   Privacy Policy, and not before?
2. **A host is shown her choice "Only people who have confirmed their ID." after she has blocked or reported two
   different customers within her last 5 calls** (only customers who had not confirmed their ID count). It is the
   Hosting page's own row, drawn on the page she is on; nothing is switched on for her. The app keeps, for that
   host, which customer's block or report made it two, and when, to show the box on that one page. No customer is
   told anything, and nothing about a customer changes. Does keeping that one fact need a line in the Privacy
   Policy?
3. **"Report" and "Block" stand right under the stars after a rating of 1 or 2.** The same buttons and the same
   boxes as before, only nearer. Nothing is blocked or reported by the rating itself.

## 153. The box before a block says only what applies to these two people (new, 1 January 2027; plan 203, part 2; the founder's decisions)

Until now the box "Block Sam?" said one fixed paragraph in every case: that Sam can no longer ask for calls or
write, that calls still to come are cancelled (for a customer: "as if you had cancelled them yourself: one you can
no longer cancel for free is charged in full"), that any membership or monthly contribution ends, and "Sam is told
that those have ended, never that you blocked them." The founder shortened it (plans/203-after-a-bad-call.md, D):

1. **The charge is said only when there is one.** A customer who blocks a host reads "A call you can no longer
   cancel for free is charged in full." only when, at the moment the page is drawn, one of his booked calls with
   her has a price and is past its free time. A call that passes its free time while the box stands open is
   charged without that sentence having been shown before the press. What the block did is said right after it
   ("One call was cancelled after its free cancellation time, so it is charged in full."). Is the sentence after
   the block enough for that case, or must the charge always be said before the press?
2. **A membership and a monthly contribution are named only when there is one**, and booked calls only when some
   are booked.
3. **"Sam is told that those have ended" is no longer said.** The last line is always "Sam is not told that you
   blocked them." (Sam is still told that a call was cancelled or a membership ended, by the emails those steps
   send.)
4. A host now reads "Your booked calls with Sam are cancelled." and no longer "at no charge".

## 154. A report's picture can be chosen in the phone apps (new, 1 January 2027; plan 203, part 3)

Until now the phone apps took no picture for a report: the thank-you had a button that opened the website
(plans/62-stand-in-hosts.md, decision 17). The apps' report form now has the website's button "Add a picture
(optional)", which opens the phone's own pictures.

1. The picture is handled exactly as one added on the website: only the team sees it, it is Creator Blvd's own
   clean copy, and it is deleted 6 months after the report is closed (plans/80). Not for "Someone under 18" and
   "Nudity or sexual content".
2. A call's screen is still blacked out for screenshots in the apps. The Terms' sentence "except one still picture
   that you send only to Creator Blvd with a report" now also covers a picture sent from the app.
3. **To check before the apps go to the stores:** the stores' privacy forms must name pictures a person chooses to
   send (the apps already send a profile photo, so "Photos" should be named there already), with the purpose
   "safety reports".

## 155. An AI may one day look at reports and their pictures (an idea only, 1 January 2027; the founder's question; nothing is built)

The founder asked whether reports, with the picture a person may add, could be looked at by an AI that decides
what to do. Nothing of this is built. Today no AI and no checking service sees a report's picture or its text,
and the documents and screens promise exactly that. This section lists what must change **in the same change
that builds it**, so that the documents never describe something the Service does not do.

What the documents and screens say today:

- Privacy Policy, the short version: "one still picture that a person on the call sends us with a report. Only
  our staff see it, unless we must hand it over or need it as evidence (section 4.4)".
- Privacy Policy, section 4.2: "Only staff see that picture, except where section 4.4 applies; the person it
  shows is not shown it, and no machine compares it with a face."
- The report form and the report's page, on the website and in the phone apps: "Only Creator Blvd's team sees
  it."
- Privacy Policy, section 5: the three checking services (OpenAI, Microsoft, Sightengine) are listed for
  "Check pictures before they are shown" and get "Our copy of the picture only". A report's picture is not sent
  to them.

What would have to change:

1. **The "only staff" promise**, in both places of the Privacy Policy and on the screens of the website and the
   apps. The Terms' sentence "one still picture that you send only to Creator Blvd with a report" (section 7.1a)
   would need the same look.
2. **Section 5, the list of companies:** the AI company by name, what it does ("reads reports and their
   pictures for us") and what it gets: the report's text, the picture, and whatever of the profile, the booking
   note and the messages is sent with them.
3. **Section 3, steps taken without a person.** If the AI only sorts reports or proposes a step and a member of
   staff decides, the row "act on reports" needs a line that software reads them first. If the AI itself pauses
   an account, closes a report or gives a refund, that is a new automatic step and must be listed there with
   how a person asks for a human look.

Questions:

1. **Is our legitimate interest in keeping people safe enough** to send a report's picture to an AI company?
   The picture shows the *other* person on the call, who did not choose to send it and is never shown it, and
   it can show a face, a room, a child or something sexual.
2. **Does an AI that reads a picture of a face count as handling biometric information** (for example under the
   Illinois law on biometric information, or as special-category information in the UK and the EU), even when
   it only describes what it sees and compares no face? Must "no machine compares it with a face" stay true?
3. **If the AI itself decides** (a pause, a closed report, a refused or given refund): is that a decision
   "based solely on automated processing" with a significant effect (GDPR Article 22 and the UK rule)? Is the
   Service's existing promise "you can always ask a person to look" enough, or must the person be told about
   the AI at the moment of the decision?
4. **What must the contract with the AI company say?** We would want: it keeps nothing after it has answered,
   it does not train on what we send, and it acts only on our instructions. Is anything more needed for
   information sent from the UK or the EU to a company in the United States?
5. **A picture that shows something illegal.** Section 34 already asks what staff must do with such a picture.
   If an AI sees it first: does what the AI reports count as our knowing, and from which moment?
6. **People who reported before the change** were told that only staff see their picture. May an AI look at
   those older pictures, or only at pictures sent after the documents changed?
7. **Must the change be announced** as a new version that people accept when they open the Service (plan 91),
   or is a changed Privacy Policy with a new date enough?

## 156. The agreements brought up to sections 151 to 154 (1 January 2027; the founder: "Yes, do it")

The agreements were last brought up to this file on 31 December 2026, up to section 149 (section 150 is that
round's record). Sections 151 to 154 were read against the newest drafts. Section 155 is an idea that is not
built, so nothing of it went into a document. This section lists every sentence that was added, the point it
answers, which choices were the builder's, and what no wording settles.

**A. The Identity Check Notice: a new draft, 2027-01-01.** The draft of 30 December had been online
(creatorblvd.com/identity-notice?version=2026-12-30 answered on 1 January 2027), so it was not edited. Sections 2,
3a to 6a and the consent itself are unchanged by a word (a test holds that).

1. Section 1, new: "**You have three tries.** A try is a check that Stripe ran and answered. Opening Stripe's page
   and leaving it, or saying no on Stripe's first page, uses none; a check you opened and did not send in is
   cancelled at Stripe when you start again. A check whose ID number we could not read, or one our staff set
   aside, does not count either. After three tries that did not pass, the Service starts no further check for you
   (section 7 says what to do)." (Section 151, rule 1 and point 4.)
2. Section 1, new: "**Where Stripe will not check a person because of their age.** Stripe checks nobody who is
   younger than the age at which a person becomes an adult where they live. In some places that age is 19 or 21.
   If Stripe will not check you for that reason, the Service starts no further check for you and tells you so
   (section 7)." (Rule 4 and point 2.)
3. Section 3, first paragraph, added: "Where a check did not pass, Stripe also tells Connect its reason." And a
   new point: "**We do not keep Stripe's reason for a check that did not pass,** except the fact that Stripe
   would not check a person because of their age. We read the reason from Stripe when we show you the result.
   While you have tries left, we tell you what to do: that the ID has expired, that the picture of your face did
   not match the photo on the ID, or that this kind of ID cannot be checked. For any other reason you then read
   only that the check did not go through." (Rule 2. With no tries left the screens say only "You have used all
   3 tries. Please write to us.")
4. Section 3, the date of birth, added after "We do not keep it.": "That holds for a check that passed and for one
   that Stripe would not run because of your age: if Stripe gives us a date of birth for such a check, we use it
   for the same age check. An identity check pauses an account only when a full date of birth shows that the
   person is under 18. That Stripe would not check a person pauses nobody." (Rule 3 and point 3. Stripe can
   refuse for age without a report, and then there is no date to read.)
5. Section 3, what is kept, added: "Where Stripe would not check a person because of their age, we keep that
   fact with the check. If the date of birth shows that the person is under 18, we keep that result too." (The
   word "age_refused", and "18 or older: no".)
6. Section 7, new: "**Your three tries are used up, or Stripe will not check your ID because of your age:** write
   to [SUPPORT EMAIL]. A person looks at it. Please do not send us the ID."
7. Section 7, changed after the founder's decision in part E, point 2: "**You cannot or do not want to have your
   face compared:** do not start the check. Connect offers no other way to confirm who you are. Section 6 says
   what you can still use without the check." Until then it said: "write to [PRIVACY EMAIL] before you start,
   and we will tell you whether another way to confirm who you are is available."

**B. The Privacy Policy: the draft of 31 December, corrected in place.** It had never been online
(creatorblvd.com/privacy?version=2026-12-31 answered "not found" on 1 January 2027; the newest one online was the
draft of 30 December). Its summary says what was added and when.

1. Section 2.2, new, for section 152, point 2: "**If you host, when the Service offered you your choice "Only
   people who have confirmed their ID":** when you block or report a customer, the Service looks at the last five
   calls you hosted. It counts the different customers among them whom you have blocked or reported, who still
   have an account and have not confirmed their ID; a report about a post does not count. At two, it offers you
   that choice, once: on the pages of your calls with the second of those people and of your report about them,
   until you switch it on. We keep when the choice was offered and that person's account number. The number is
   removed when you switch the choice on or when that person's account is deleted, and both are removed when you
   delete your own account. Nothing is switched on for you, that person is told nothing, and nothing about their
   account changes." And a line in section 7's table with the same times.
2. Section 2.3, the identity check, added: that Stripe tells us its reason for a check that did not pass, which we
   read and do not keep; that where Stripe will not check a person because of their age "we keep the fact that
   Stripe would not check them"; and that a date of birth Stripe gives us for such a check is used for the same
   age check and not kept, "if it shows that the person is under 18, we keep that result too".
3. Section 3, steps taken without a person: "Under 18" now says that the pause follows a check that passed or one
   Stripe would not run, on a full date of birth, and that Stripe's refusal alone pauses nobody. New: "**No
   further identity check:** after three tries that did not pass, or where Stripe will not check a person because
   of their age, the Service starts no further check for that person by itself. A try is a check that Stripe ran
   and answered; a check whose ID number we could not read, or one our staff set aside, does not count. You are
   told so, and a person looks at it when you write to us (the Identity Check Notice, section 7)."

**C. Read, and no sentence needed.** Section 151, points 6 to 8 (where the notice is agreed to, the shorter box
before the check, "This may take 1 to 2 minutes"): the notice already says "by pressing a button that starts an
identity check", and the rest is words on a screen; the questions stay open. Section 152, points 1 and 3, and
section 153: the Terms (9.2) still say "The other person is told that those have ended, never that you blocked
them", which is still true, and the Payment Terms (6.1a) say what a block's cancellations cost. Section 154: the
Terms' sentence on the one still picture covers a picture sent from an app.

**D. The builder's choices, not the founder's.**

1. The notice now says in plain words that the age of an adult is 19 or 21 in some places. It decides nothing
   about point 1 below.
2. "A person looks at it" for used-up tries and for a check refused for age. **Not built:** staff have no button
   that gives a person new tries; today it is done by hand in the database.
3. "No further identity check" is listed among the steps the Service takes without a person.
4. **A host who passed the check under the notice of 30 December is asked for the new notice once**, in the box on
   her Hosting page: that is the existing rule for a changed notice (plans/62, decision 19). Is a change like
   this one, which takes nothing more from her, a reason to ask her again?

**E. What no wording settles.**

1. **"18 or older", or "an adult where you live"?** (Section 151, point 2.) What the sources say, read on
   1 January 2027: Nebraska's law says "All persons under nineteen years of age are declared to be minors" (Neb.
   Rev. Stat. 43-2101, on nebraskalegislature.gov). Alabama (19) and Mississippi (21) are named in plan 200 and
   were not read again. In Canada the age is 19 in British Columbia, New Brunswick, Newfoundland and Labrador,
   Nova Scotia and the three territories (from a bank's page found by a search, not from the statutes). Cameo's
   terms ask of a person who offers videos that "you are of legal age to form a binding contract", and of a
   buyer of one product "at least 18 years of age (or the legal age of majority under applicable law)"
   (legal.cameo.com). The builder's recommendation was: the Terms, section 2.1,
   say "at least 18 years old, and old enough under the law where you live to make a binding agreement"; the
   screens keep "18 or older". **The founder decided against it on 1 January 2027: "Keep 18 or older".** The
   Terms and the screens stay as they are. Why: an agreement with a person who is not yet an adult where they live can
   usually be cancelled by that person, and the documents would then fit what Stripe's check already does. What
   it costs: an 18-year-old in such a place, who today can pay for calls with hosts that ask for no ID, would be
   outside the Terms. So the question for the lawyer is now: **is "18 or older" enough for a person who is 18 in a
   place where adulthood begins at 19 or 21, whom Stripe will not check and who can therefore not host?** The
   Identity Check Notice says plainly that this happens (section A, point 2).
2. **Must another way to confirm an ID be offered to a person who refuses the face comparison?** (Section 151,
   point 5.) Read on 1 January 2027: Stripe's page for businesses says "Privacy laws might require you to provide
   an alternative verification process that doesn't use biometric technology if the user doesn't consent to use
   of their biometric information ... Consult your legal counsel for regional requirements"
   (docs.stripe.com/identity/explaining-identity), and Stripe tells the person on its own help page to "get in
   touch with the business for an alternative way to confirm your identity". The EU's rule (GDPR, Article 7(4)):
   "utmost account shall be taken of whether ... the provision of a service, is conditional on consent to the
   processing of personal data that is not necessary for the performance of that contract." Colorado's law on
   face data (HB24-1130; its signed text was found by a search and not read in full, and a law firm's summary
   gives 1 July 2025 as its start) does not let a company refuse a service to a person who refuses, unless the
   face data is necessary for that service. Stripe lists a check of the document alone as a check of its own
   (docs.stripe.com/identity/verification-checks). Our notice says today: "write to [PRIVACY EMAIL] before you
   start, and we will tell you whether another way to confirm who you are is available." No other way existed.
   The builder's recommendation was: for a host, keep the face comparison as necessary (the customer pays to
   talk to this one person); for a customer of a host who only takes people with a confirmed ID, offer on
   request a check of the document alone, with no picture of the face. **The founder decided on 1 January 2027:
   "a person who refuses the face check doesn't get another way to confirm their ID."** The notice now says so
   (section A, point 7). A person who refuses can still pay for calls with hosts who ask for no confirmed ID, and
   cannot host. So the questions for the lawyer are now: **is the face comparison "necessary" in the sense of
   those laws, for a host and for a customer of a host who asks for a confirmed ID? Where it is not, is a
   consent given under "no check, no hosting" still freely given in the European Union and the United Kingdom,
   and may the check be refused to nobody in Colorado? If another way must be offered in some places, in
   which?**
3. **The blank "[VERIFIED PERIOD FROM STRIPE]" in the notice's section 5.** Stripe's help page says of the
   measurements of a face: "those identifiers will be removed from our systems within one year", and that a
   person can opt out by writing to Stripe. Is one year the period to write there, and must our notice name the
   way to opt out?

**F. What Astra's read changed** (GPT-6.3 Astra, one read of the first draft of this round; eight points, each
checked against the code, all taken).

1. **The app now removes what the Privacy Policy says it removes** (`src/lib/profiles/wiping.ts`; a change to
   what the app does, made in this round). When a host deletes her account, the time her ID choice was offered
   and the other person's account number are removed with her other settings; until now both stayed on the row
   that holds her payout account. When a person deletes their account, their number is removed from any host's
   row. **Checked by real deletions, the same day** (`scripts/id-offer-check.ts`, new, 13 checks): real blocks,
   a real closing of each account and a real round of the wipe, on a private test database. The check fails
   when these lines are taken out. The larger check of the deletion pages (`scripts/app-delete-check.ts`) was
   not run: it opens the pages and reads nothing about the ID choice.
2. Said more exactly, as quoted above: what is kept after a check refused for age (also "under 18", where a
   date of birth shows it); which checks are not tries (an ID number that could not be read, a check staff set
   aside); that a date of birth is used only where Stripe gives one; that the three reasons are told only while
   tries are left; that "pauses an account only when" is said of an identity check, since an account can be
   paused for other reasons; and how the host's ID choice is offered (at the block or report, counted over the
   calls she hosted, shown on the pages about that person until she switches it on).
3. Astra found nothing wrong in part C, in who is asked to agree again, or in the tests and check scripts.
4. **CodeRabbit's one point, taken in a simpler way.** A host's block or report made in the very moment the other
   person's account is erased could have written that person's number back after it was removed. A person now
   stops counting for the host's ID choice from the moment they delete their account, not only from the erasing
   29 days later, so no number of a leaving person is newly kept.

## 157. One display name for every person, and the name they signed up with is kept (new, 1 January 2027; plan 204; the founder's decisions)

**What changed.** Until now a person could have two names: the name on their account (typed at sign-up, or given
by Google or Facebook), which hosts saw when that person booked a call, and a host's "display name" on her page.
The founder: "There shouldn't be any stage names. There should just be one name", and then: step 2 of becoming a
host keeps its field "Display name" for every host; "that display name is the one that will be used in the app.
However, in our database, we keep the 'real name' that the user originally entered during sign up or via
Google/Facebook."

**What the Service does now.**

1. Every person has one display name. It is what the app shows for them everywhere: on a host's page, in search,
   in emails, in messages, and to a host when the person books a call. It starts as the name given at sign-up. A
   host sees it in step 2 and can change it there; afterwards anyone changes it on "My account".
2. The first time a person changes their display name, the name they signed up with is kept beside it in our
   database. It is never shown to another person and never sent to the phone apps. Staff see it on the person's
   admin page ("Signed up as …") and can search by it.
3. The name they signed up with is what is given to records outside the app (the founder's decision): the
   customer's name at Stripe, a host's payout account at Stripe when it is opened, the customer's name in the proof
   sent to a bank in a dispute, and the name on a host's yearly statement.
4. When an account is deleted, the name they signed up with is removed at the same moment as the account's name:
   when nothing is open any more (an open bank dispute or case keeps both until then, as before).

**Points for the lawyer.**

1. **The Privacy Policy does not say this yet.** It should say that we keep the name a person gave at sign-up (or
   that Google or Facebook gave us) after they change their display name, for what purposes (support, fraud and
   bank disputes, records at the payment company), and for how long. No wording was added to any document in this
   change; the next round that brings the agreements up to this file starts at this section.
2. **The name they signed up with is not a checked identity.** It is whatever was typed, or what Google or Facebook
   passed on. Is it right to give it to a bank as "customer name" in a dispute, and to print it on a yearly
   statement? The alternative is the display name in those places too. A checked name exists only for a person
   who passed the identity check: the Service keeps the name on their ID and shows it to staff only (sections on
   the identity check). The records named above do not use that name; they use the name the person signed up with.
   Should they use the name on the ID where there is one?
3. **A person cannot correct the name they signed up with.** They can change their display name as often as they
   like; the kept name stays as it was. A person who asks to have it corrected (a right under the GDPR and similar
   laws) has to write to support; staff have no button for it yet. To be built before launch if the lawyer says
   it is needed.
4. **The Community Rules say "Your name, your face and your accounts must be yours"** (rule 3, no pretending to be
   someone else). A display name may be a creator's working name. Should the rule say so, so that a host with a
   working name is not breaking it?
5. **A customer who signs up with Google or Facebook is shown to hosts by the name that account carries** until
   they change it on "My account". Nothing asks them to look at it first (a host is shown hers in step 2).
\n
## 158. A person's newest videos are shown to the hosts they book from the moment the channel is linked (new, 1 January 2027; plan 205; the founder's decision; built, website and phone apps)

This changes section 113. The founder, looking at the two switches beside a linked YouTube channel: "I want to
remove 'Show my newest videos to hosts I book'. instead one button 'Show my Youtube videos' that does both of
them. and it is by default on."

**What is built** (`plans/205-one-videos-slide.md`):

- Beside a linked YouTube channel there is one switch, "Show my YouTube videos". For a host it moves two things:
  her new videos as posts (section 13.5 of the Host Agreement, on from connecting since 8 December 2026), and her
  newest public videos for the hosts she books. For someone who does not host it moves the second only.
- **It is on from the moment the channel is linked.** Until now the second was off until the person switched it
  on. What a host sees, who sees it, and what is stored are as in section 113: three public videos at most, only
  a host he has booked or had a call with, nothing of the videos written to the database. What is stored is that
  it is on, for which channel, and since when.
- A person who does not host is shown no sentence about it after linking. He finds the switch "Show my YouTube
  videos" on, under the account he just linked, and nothing under it. (A first build had a grey line there,
  "Hosts you book see your newest YouTube videos."; the founder had it removed the same day, knowing that only
  the Privacy Policy then says who sees the videos.) A host is told in the sentence after linking.
- Accounts linked before this change are not switched on. (Nobody real has linked one.)

**What was changed in the Privacy Policy** (the draft of 31 December 2026, never online, corrected in place; the
wording is the builder's):

- Section 2.1: "If you connected a YouTube channel, its newest public videos are shown to the hosts you book
  unless you switch that off (section 4.1); we keep whether it is on, and since when."
- Section 2.3: "... and your own newest public videos for the hosts you book, unless you switched that off
  (section 4.1)."
- Section 3, the table of grounds. Before: "Your consent, given by switching it on." Now: "Our legitimate
  interest, and the host's, in a host knowing who they are about to talk to. These are videos anyone can see on
  YouTube. You can switch it off at any time beside the account, and you can object (section 9)".
- Section 4.1: "**Your newest videos, unless you switch this off.** Beside a connected YouTube channel there is
  one switch, "Show my YouTube videos". It is on from the moment you connect the channel. While it is on, a host
  you have a booked call with ... You can switch it off at any time. ... If you host, the same switch also shows
  your new videos as posts (section 2.1)."

**Questions for the lawyer.**

1. **The ground.** The answer to section 113 rested on the switch: "Switching the slide on is a clear yes to a
   clearly named use." A switch that is already on is no such yes. Is our legitimate interest, and the host's, a
   ground that holds in the UK and the EU for showing three public videos of a channel the person linked
   themself, to the hosts they book, with a switch to stop it and the right to object? Or must it be off until
   the person switches it on for people there?
2. **Telling a person who does not host.** Nothing on his screen says that the hosts he books see the videos;
   the switch is named "Show my YouTube videos", and the Privacy Policy says to whom. Is that enough notice? Or
   must a sentence say it before or at the moment of linking, or under the switch?
3. **Google and YouTube.** The answer to section 113 said Google expects the use to match what it was told when
   it approved the sign-in. Does it matter to Google or to YouTube's terms that this use now starts by itself?
4. **One switch for two uses.** A host cannot have her posts without her videos for the hosts she books, or the
   other way round. Is that a problem where a person must be able to object to one use alone?

## 159. "My social media accounts" moved to My account, and the texts under the "Connect" buttons are gone but one (new, 1 January 2027; plan 206; the founder's decisions; built, website and phone apps)

**What changed** (`plans/206-accounts-in-my-account.md`):

- A person's linked accounts, the buttons that link one, "Unlink" and the switch "Show my YouTube videos" are now
  in one part of the Account page, for a host and for everyone else. The Hosting page has nothing about accounts
  any more. Nothing about what is read, stored or shown changed.
- **The texts under the three buttons.** Until now each button had a paragraph under it. Under "Connect my
  YouTube": "You sign in at Google and allow Creator Blvd to see your YouTube account, and your channel is
  confirmed at once. Google's screen says we can 'view your YouTube account'; we read which channel is yours, its
  number and its @name, and nothing else. We cannot post, change or delete anything, and we never see your
  password." Under TikTok: "You sign in at TikTok, and your account is confirmed at once. We never see your
  TikTok password." Under Instagram: a paragraph about Meta's screens ending "we read the account's number and
  name and nothing else. We never see your password.", and a second one about Creator accounts.
- **The founder's decision** (1 January 2027: "do you see how long and unnecessary these descriptions are?", then
  "I think that we can do only Instagram's"): only the Creator paragraph stays, reworded by him: "Instagram
  requires a Creator or Business account. You can switch for free in about a minute: in Instagram's settings,
  choose 'Account type and tools', then 'Switch to professional account', then 'Creator'. You keep your
  followers, posts and name." Nothing stands under TikTok or YouTube.
- He was told before deciding: Google's API Services User Data Policy asks for a privacy policy and says that
  notices in the product "should" be considered and shown in context "where possible"; it does not require one
  beside the button. The AI legal read of 23 December 2026 (section 57 of that read) had said of the YouTube
  sentence: "The sentence beside the button is right and should stay." The removed YouTube text was also not
  whole: it said we read "nothing else", while a linked channel's public videos are read from YouTube's public
  feed and shown (sections 113 and 158).
- **Who sees a connected account.** Someone who does not host was told, where the "Connect" buttons stood (inside
  the photo's choices): "Hosts you ask for a call see your photo and your connected accounts beside your name,
  and so do hosts you follow." The buttons moved; the sentence stays with the photo and names the accounts only
  once one is connected. Nothing beside the buttons says it before connecting. The Privacy Policy says it
  (section 4.1).

- **One line for a host, under the part's name** ("My socials"): "Link my socials so followers can find me by my
  handles." (the founder's wording, 1 January 2027). It is true of hosts: search finds a host by the name of a
  linked account that is shown on her page. Someone who does not host is not shown the line.

**Questions for the lawyer:**

1. **No sentence beside "Connect my YouTube".** Is the Privacy Policy (sections 2.3 and 4.1) enough for Google's
   user-data policy and its review of the sign-in, with Google's own consent screen in between, or should one
   short sentence come back beside the button?
2. **No sentence beside the buttons for a customer** about hosts seeing the connected account's name, before they
   connect. Enough in the Privacy Policy alone?
3. **Meta and TikTok.** Do their platform terms ask for anything beside the button that the removed paragraphs
   gave?

## 160. The screens say "guest" where the agreements say "customer" (new, 1 January 2027; plan 208; the founder's decision; built, website and phone apps)

**What changed** (`plans/208-guest-in-place-of-customer.md`):

- The founder, 1 January 2027: the word "customer" "doesn't sound good or comfortable to people", and "I generally
  don't like the word 'customer'". He chose "guest". Every sentence a host or a guest reads on a screen, in an
  email or in a phone notification now says "guest" where it said "customer": the two ratings on the Account page
  ("As a host:", "As a guest:"), what a host reads about money ("The guest's card could not be charged"), the
  emails about a bank dispute, a refund, a tip, a pause, a face check, and the yearly summary ("Paid by guests").
  About 140 words in 50 files. Nothing about what the app does changed: only the word.
- **The agreements were not changed.** All the legal documents (`src/legal/documents/`) and the notes about their
  versions still say "customer". So do the texts sent to a bank as evidence in a dispute, and a few sentences that
  are saved in the database and read back later (see the plan for the list).
- The agreements do not define the word "customer": they use it as an ordinary word (first in section 2 of the
  Terms, "A customer books calls to take them personally").

**Questions for the lawyer:**

1. **One line in the agreements.** Should the Terms, the Payment Terms and the Host Agreement each say once that
   "guest" on the screens and in emails means the person the agreements call the "customer", so that nobody can
   argue a rule for customers does not apply to a "guest"? (The founder asked this himself, and was told: yes, as
   a point for the lawyer; the agreements are not changed without his word.)
2. **Or the other way round:** should the agreements themselves say "guest" throughout, in their next version? A
   "guest" in ordinary speech does not pay; here the guest is the paying person. Does the word weaken anything
   (that a call is a paid service, the cancelling rules, the refusal of a chargeback)?
3. **Sentences a host agrees to beside a button** now say "guest" (the fee line: "whatever card the guest pays
   with"; "The guest pays after the call. If their card fails, the call ends and you are not paid for up to about
   an hour and a quarter of it."), while the Host Agreement's sections on the same points say "customer". Is that
   a problem before question 1 is settled?
4. **Evidence for a bank** keeps "customer" on purpose (a bank and Stripe use that word). It quotes what the app
   showed the person. Where a quoted sentence now says "guest", is one explaining line in the evidence needed?
5. **The pause for low ratings.** The email and the paused page now say "your average rating as a guest". The
   agreements' sections on the automatic pause say "as a customer". Same question as 3.
6. **The founder plans to rename "host" to "creator" on the screens later** (said 1 January 2027, not built). The
   same questions will come up for that word.

## 161. Hosts are paid automatically every week (a plan, 1 January 2027; plan 209; built so far: part A, the sentences about the bank; part A2, a call with a refund request; part B, the weekly payment itself, which is not switched on)

The founder wants hosts paid by themselves once a week, as Uber, Lyft, DoorDash and Instacart do. The plan
(`plans/209-paid-automatically-every-week.md`): every Tuesday at 4:00 AM in the host's own time zone, the app
sends what is ready to her payout account, without a press and with no fee (the founder, 1 January 2027: "like
the others: the weekly payment is free, and the 25 cents stay on the 'Collect earnings' button"). "Collect
earnings" stays for a host who wants her money sooner, with its payout fee. Two limits: less than $1.00 (or
Stripe's own smallest payment in her country, where that is higher) is not sent until it is 28 days old; the
Tuesday after that sends it, so it waits five weeks at most; and a host with money in two places (after a move to another country) is paid one place a week. The send after 90 days of silence and its two reminder emails
(sections 32 and 32a) would go; the send after 75 days in a host's own Stripe account stays. This changes what
sections 32, 32a, 135 and 136 describe.

**Questions for the lawyer:**

1. **A payment without a press.** Is the Host Agreement enough permission to send a host's money every week by
   ourselves, also for a host who never comes back and for a small amount? Must a host be able to switch it
   off? (No fee is taken for it, so the first version's question about a fee without a press is gone.)
2. **Hosts who joined under the old text.** Must a host accept the new text before the first weekly payment?
   The fee does not rise for anyone (the weekly payment is free), so is the 30 days' notice for a changed fee
   (sections 6.7 and 19.2) still in play at all? What holds for earnings that already wait?
3. **The host's own refund ends sooner.** A host can give a refund of her own free will until her share of that
   call is sent; after that only Creator Blvd can (Host Agreement 8.2). The weekly payment brings that moment
   by itself, about a week after the call. The founder wants hosts to stay the ones who give refunds, so the
   plan asks for a way for a host to refund after she was paid (decision 8; plan 210 and section 162: for
   hosts in the United States and Hungary only); 8.2 would then change. Until that exists: does she need to be told more than the agreement says, and does the
   customer?
4. **When have we paid?** Is our duty met when the money is sent to her Stripe payout account, also when it
   never reaches her bank? Is one message enough when a weekly payment cannot be sent, and the message that
   exists when a bank sends a payout back?
5. **Times we repeat from Stripe.** The screens would say "typically in 1 to 4 business days" and "Your very
   first payment typically takes 7 to 14 days". Both are Stripe's words for what Stripe and her bank do. Are we
   promising something we do not control?
6. **Unclaimed money (section 32).** With a weekly payment, money waits when it cannot be sent, when it is
   under $1.00 (until the first Tuesday after it is 28 days old: five weeks at most), when it is under Stripe's own smallest payment (then for as long as it stays
   under it), and a second place waits a week. Can the two reminders go? What duties stay for the money that still waits, and is keeping the date she last used
   her account still justified (Privacy Policy 2.2 and 3)?
7. **The weekly send waits while she owes us money.** May we hold back a payment that would otherwise go out by
   itself against a debt (already asked for the 90-day send in section 32a)?

**Built on 1 January 2027 (part A): the sentences about how long the bank takes.** Nothing about when or how a
host is paid changed with this part; only what her screens say of Stripe and her bank (question 5 above is now
about sentences that are live). Each host reads one of two sentences. The first, until the first payment to her
payout account that went through is 14 days old (a host who was never paid reads it too); the second after that.

- A host in the United States, behind "Fees and how I am paid": "Stripe then pays your bank. Your very first
  payment typically takes 7 to 14 days. After that, 1 to 4 business days.", then "Stripe then pays your bank,
  typically in 1 to 4 business days." (Before: "Stripe then pays your bank. A first payout typically takes 7 to
  14 days.", every time.)
- A host paid from her own Stripe account, under her earnings: "Stripe pays your bank from your own Stripe
  account, in your own money. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business
  days.", then "Stripe pays your bank from your own Stripe account, in your own money, typically in 1 to 4
  business days." (Before: "A payment usually arrives within a few working days; your first one can take
  longer.")
- A host in Hungary (paid through our account, in US dollars), under her earnings: "The amounts here are in US
  dollars, as we send them. Stripe turns them into your own money and pays your bank. Your very first payment
  typically takes 7 to 14 days. After that, 1 to 4 business days. Your Stripe dashboard shows what arrived and
  when it is paid.", then "... and pays your bank, typically in 1 to 4 business days; your Stripe dashboard shows
  what arrived and when it is paid." (Before: "pays your bank on its own schedule". The plan gave her "the same
  two endings" without writing the sentences out; these are the builder's, and the founder is told.)
- On /creators, "When do I get the money?" now ends, for every country: "... typically in 1 to 4 business days;
  your very first payment typically takes 7 to 14 days." Before, the 7 to 14 days were said of hosts in the
  United States only, and other countries read "on its own schedule" or "within a few working days".

So the two times, which are Stripe's published ones for the United States, are now said to hosts in every
country. **For the lawyer:** is "typically" enough in each of the 39 countries a host can be based in (the 33,
and the six where the guest's card is charged in the host's own name, plan 78, also for the hosts who stay there
when new applications from those six are closed), and should the sentence name Stripe as the source of the times?

**Built on 2 January 2027 (part A2, decision 9): a call with a refund request is ready once the host has
answered.** Until now the host's share of such a call was ready 2 days after the call ended and not before she
had answered, also when she had answered after an hour. Now it is ready 24 hours after the call ended, or when
she has answered, whichever is later; the 2 days are gone. Nothing else changed: while a request is open, and
while her answer is still being carried out, no money of that call can be collected, by her or by the app.
Shares of single calls already waiting under the old rule were given the new date. A membership month paid
in the host's own name that was already written keeps its date, a day later at most.

- **The Host Agreement still says the 2 days.** Section 7.2 of the version in force (31 December 2026) reads
  "2 days after the call ends and not before you have answered the request". The app now pays her sooner than
  that sentence says. The new version ("not before you have answered the request") comes with part C of the
  plan, with the other changes to the agreements. There are no real hosts yet. **For the lawyer:** is paying a
  host earlier than the agreement in force names a problem in the meantime, and does the shorter wait need
  anything said to guests, who can ask only once and only within 24 hours of the call's start?
- **Two screen sentences changed**, because "or asks for a refund" was no longer exact. Behind "Fees and how I
  am paid": "The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or
  until you have answered a refund request." On /creators: "... later if the follower has not paid yet or his
  bank disputes the payment, or until you have answered a refund request."

**Built on 2 January 2027 (part B): the weekly payment itself. It is not switched on, and no host is paid
by it.** The app has no start day for it, and while it has none the helper's look every ten minutes does
nothing. No screen and no agreement mentions a Tuesday yet; both come with part C, which waits for plan 210.
What is now in the code, so that the lawyer reads what will run:

- Every host with an open account, paused or not, whose Tuesday 4:00 AM (her account's time zone; New York
  time when she has none) has come, is sent what her own press would send at that moment, with no payout fee.
- Less than the lowest price a call can have in her money ($1.00 in US dollars) is not sent by itself. It
  waits for the next payment, and once its oldest part has been ready for 28 days it is sent anyway.
- One weekly payment for one Tuesday. A Tuesday on which nothing of hers could be sent stays empty, also when
  a hold ends on Wednesday. A payment that could not go because her payout account was not ready, or because
  a bank's message about a dispute waited, is tried again once a day until her next Tuesday.
- Nothing of what Creator Blvd holds for her is sent this way while she owes Creator Blvd money that is not
  yet taken, called off or settled. Her own press is not stopped by that, as today.
- Nothing is written to her when a weekly payment goes. When it cannot go because her payout account is not
  ready she gets one message, with its email, and no second one until a payment has gone through: "We could
  not send your weekly payment of $94.50: your payout account at Stripe is not ready. Nothing was taken.
  Please check your payout details under Earnings. We try again once a day." Its subject, which the plan did
  not give, is the builder's: "We could not send your weekly payment".
- A press on "Collect earnings" now also says which of her places it showed (a host who moved can have money
  in two). If another place would be paid than the one she read, nothing is collected and she reads the new
  amounts first. This part is in use at once, also before the weekly payment is switched on. It holds for a
  press that names its place: a page or a phone app from before this change names none, and its press is
  taken as it was before (in US dollars, what is ready in the first place that can be paid).
- **For the lawyer:** nothing new beyond the questions of this section. The one email above is new, and is
  about her own money; no email goes out while the weekly payment is not switched on.

## 162. A host gives a refund after she was paid, out of earnings not yet sent (a plan, 1 January 2027; plan 210; built so far: piece 1, the books and the refund's step, which no screen can reach yet)

Today a host can refund a call of her own free will only until her share of it was sent to her; after that
only Creator Blvd can (Host Agreement 8.2, Payment Terms 9.4 to 9.6). The founder wants hosts to stay the
ones who give refunds. The plan: a host whose payment was made through Creator Blvd's account (the United
States, Hungary) can refund a call she was already paid for, when earnings of hers that are ready and not
yet sent cover what her share of that call loses. That amount is set aside at her press and taken out of
her next payment. Hosts paid from their own Stripe account (every other country) do not get this.

1. **Her press as the authority.** Host Agreement 9.4 already lets uncollected earnings be used against
   money owed, and 9.4a speaks of one running account, but both belong to the take-back with its written
   notice and 14 days. Here there is no notice and no wait: she asks for it herself and confirms two
   amounts ("$40.00 will come from your earnings. Your current earnings will have $55.00 left."). Is that confirmation enough, in the United
   States and in Hungary, and must 9.2 to 9.4a say that this is not a take-back?
2. **8.2 changes** ("After you have collected it, only Connect can refund the customer"), and the same
   statement in Payment Terms 9.4 to 9.6. Hosts who accepted the older text: is this a change in their
   favour that needs no 30 days' notice (6.7, 19.2)?
3. **The amount.** The whole loss of her share, also when the earlier payment to her carried the payout fee,
   so a little more than was sent to her for that call. A take-back is capped at what was sent. Must 6.4,
   6.5 and 8.2 say so in words?
4. **When the bank returns the refund** (8.5: the guest is still owed it). Her earnings stay used while the
   guest is still to be paid. When, if ever, do they go back to her?
5. **A bank dispute on a later call whose earnings covered the refund.** Before her next payment has taken
   the amount, she simply has less ready than is set aside, and her next payments make it up, with no
   notice. After it was taken, what she owes for the lost call follows the take-back with its notice and
   14 days. Is the first of the two covered by her own confirmation?
6. **Two kinds of host.** A host in Australia cannot do what a host in the United States can (section 21
   for payments made in her own name). Anything to say to her, or to a guest, about that difference?
7. **The 30 days.** She can give this refund until 30 days after the call ended (the founder, 1 January
   2027); after that the app offers no refund of her own free will. Anything to say to guests about that?
8. **Other questions the plan raises:** earnings made under an earlier version of the agreement, a host
   who closes her account or moves country with an amount set aside, insolvency, tax reporting of an amount
   that was earned and then given back, and the payment-services rules in Hungary and the United States.

**Built on 2 January 2027 (piece 1; nothing a host or guest can see).** The books for an amount set aside,
the refund's own step and collections that take the amount first are in the code, and no screen calls them.
Three things the lawyer may want to know from the building:

- **The tries at Stripe.** In Stripe's test area a refund with no take-back from the host's account was
  accepted for a United States and a Hungarian host, also while Creator Blvd's own balance was too low
  (the balance went below zero). For hosts paid from their own Stripe account (Australia and Belgium were
  tried) a refund that takes the host's part back was accepted with the host's account going below zero,
  in every case tried. So those hosts do not get this refund (point 6).
- **The 30 days (point 7)** are counted from the call's real end: its booked end with any added time, or
  the moment one of the two ended it early.
- **Nothing is taken without her press.** An amount is set aside only in the step that records her
  confirmation of the two amounts, and is let go in the step that records Stripe's no.

**Built on 2 January 2027 (piece 2a; still nothing a host or guest can see).**

- **Point 4 as built.** When the guest's bank sends such a refund back days later, the app changes nothing:
  the refund stands in its record, the guest is put on the founders' list "Owed by hand" for the whole
  amount, and the host's earnings stay used for it. One exception: when Stripe says the refund failed
  because the guest disputed the payment at the bank, the guest is not put on that list, because the bank
  then decides who gets the money. If it turns out that the guest is not owed it after
  all, the founders give the host's amount back to her by hand. Nothing tells the host or the guest by
  itself; the founders get an email. Is that enough under Host Agreement 8.5, and should the host be told?
- **Rule 6 as built.** A host with an amount set aside can be refused a refund of her own free will on a
  later call she was not paid for yet ("You need $40.00 in earnings that are ready. You have $0.00."). Her
  answer to a guest's refund request is never refused. Does the Host Agreement need to say that her own
  refunds can be limited in this way (8.2)?

**Built on 2 January 2027 (piece 2b; still nothing a host or guest can see).**

- **Money a host owes back can come out of her next payments.** When a call's earnings went to a refund
  the host gave (so Stripe transferred little or nothing for that call) and that call's payment is later
  lost in a bank dispute or refunded by Creator Blvd, the host owes back what she had of it, including the
  part that went to her refund. She gets the same notice and the same 14 days as for every take-back. On
  the day, what the call's own transfer cannot give is kept back from her next payments until it is paid.
  Host Agreement 8.5 and 9.2 to 9.4a speak of taking money back from her Stripe balance. Do they need to
  say that it can also be kept back from later earnings, and does the notice need to say which part comes
  from where?
- **If it turns out she did not owe it** (the bank decides for her, or the refund fails), nothing more is
  kept back, and what her payments had already paid is given back to her by hand by
  the founders. Is "by hand" enough here, as it is for every other amount taken that was not owed?

Added to section 161 the same day (plan 209, decision 9): a call with a refund request is ready once the
host has answered, and no longer "2 days after the call ends" (Host Agreement 7.2). Does the shorter wait
need anything said to guests, who can ask only once and only within 24 hours of the call's start?

