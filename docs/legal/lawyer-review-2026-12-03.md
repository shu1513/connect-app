# The legal review of 3 December 2026

The founder asked for one review of the whole app with "the lawyer's hat on": every point of
`docs/for-the-lawyer.md` answered, and the agreements changed where an answer calls for it. This
file holds the answers. The changed agreements are the versions named `2026-12-03` in
`src/legal/documents/`.

**Read this first.**

- **Who wrote it.** Claude (Fable 5.2), acting as the lawyer at the founder's request. Astra
  (GPT 6.2 Astra) did the same review on its own; what was taken from it is in the last section.
  Neither is a licensed lawyer, and this is not a lawyer's advice. It is the most careful answer
  the builder can give, with the law it rests on named, so that a licensed lawyer can check it
  in hours and not weeks.
- **The law was looked up on 3 December 2026.** Recent cases and new statutes were read in
  court opinions where they could be found and in law firms' summaries otherwise. Where a point
  was not checked against the source itself, the answer says "not checked at the source".
- **The documents are still drafts.** The company does not exist yet, so the blanks
  (`[COMPANY NAME]` and the others) stay, and every page still says "Draft. Not in force yet."
- **What "changed" means below.** "ToS" is the Terms of Service, "PT" the Payment Terms, "CR" the
  Community Rules, "HA" the Host Agreement, "PP" the Privacy Policy, "CP" the Copyright and
  Content Complaints Policy, "ICN" the Identity Check Notice. A section number is the one in the
  version of 3 December 2026.

## The ten things that matter most

1. **Form the company before the first real user.** Until then every claim is against the
   founder in person, and no clause in any document changes that.
2. **Get Stripe's written yes** to what Connect is (paid one-to-one video calls with creators),
   to holding hosts' earnings until they press "Collect", and to the fee on tips.
3. **The way people accept the terms is now tied to the button.** United States courts have
   twice in 2025 refused terms accepted "by signing up" where the sentence did not name the
   button or the links did not look like links. The sentence now reads `By pressing "Finish
   sign-up" you agree to the ...`, and the links are blue.
4. **Promises about safety were turned into descriptions.** A platform is protected for what
   its users do, but not for breaking its own promise. Every sentence that could be read as "we
   will check", "we will act" or "this person is who they say" now says what the Service does
   and that it is not a promise.
5. **The documents now say what the app does.** "End call now", messages, the pauses the app
   makes by itself, the refund for a bad connection, memberships paused with an account, the
   phone apps. A document that describes an app that no longer exists protects nobody.
6. **Hosts' money held with no end date is the largest money-law risk.** The agreements make
   Connect the host's agent for taking payment, which is the recognised way to stay outside
   money-transmitter licensing. Holding the money for as long as the host likes weakens that.
   See section 11 and section 32.
7. **The fee added to a tip is a real risk** on debit cards in the United States, in three
   states for every card, and in the United Kingdom and Europe. The agreements now let Connect
   switch tips off by place or carry the fee itself. The founder has to choose. See section 2.
8. **Start with customers and hosts in the United States only,** or do the work the United
   Kingdom and the European Union ask before anyone there is let in (written risk assessments,
   a representative in each, age checks that are more than a tick). See section 6.
9. **Make the code repository private.** It publishes this list of open legal questions and the
   exact numbers of the safety checks.
10. **Register before launch:** a copyright agent with the US Copyright Office, an account with
    the national centre for missing children (NCMEC), and the arbitration clause with the
    chosen arbitration provider.

---

# Answers, section by section

The numbers are the sections of `docs/for-the-lawyer.md`.

## 1. The three documents every user agrees to

- **The drafts.** Read, and all eight have a new version. The Face Check Notice's is small, and
  comes from Astra's review (last section).
- **"I am 18 or older" and the sentence beside the button: is that enough?**
  - *To make a contract in the United States:* yes, if the notice is easy to see and the button
    is tied to it. The test is Berman v. Freedom Financial Network (9th Cir. 2022): a notice
    that is reasonably conspicuous, and an act that clearly shows agreement. In Chabolla v.
    ClassPass (9th Cir. 2025) and Godun v. JustAnswer (9th Cir. 2025) the court refused to
    enforce terms because the sentence did not match the button's words or was easy to miss.
    **Changed in the app:** the sentence now names the button, and the three links are blue and
    underlined (`src/app/welcome/page.tsx`, and the same words in the phone app). **Changed in
    the documents:** ToS 1.4 says that pressing the button is the signature, ToS 15.1 is the
    consent to do business electronically (the federal E-SIGN Act, 15 U.S.C. § 7001).
  - A tick box for the terms would be stronger still. The founder decided against one; the
    present design is defensible, and hosts do tick a box for the Host Agreement.
  - *Age:* in the United States a tick is enough for a service for adults (the children's
    privacy law, COPPA, bites only when a site is aimed at children under 13 or knows that a
    user is one). ToS 2.1 now also says that every use repeats the statement and that we may ask
    anyone for an identity check. *In the United Kingdom* a tick is not enough to treat the
    service as closed to children (Ofcom's guidance on age checks under the Online Safety Act
    2023: a self-declared age is not "highly effective"). See section 6.

## 2. Money

- **Saving a card.** The words the customer ticks, with PT 2.2 and the new PT 1.6 ("You agree
  to be charged without being asked again"), are the standing permission that the card
  companies' rules for a saved card ask for. PT 2.2 now also covers a card typed in later
  (section 36) and has the customer confirm that the card is theirs to use.
- **When money is taken, and refunds.** PT 3, 4, 6 and 9 say it as the app does it. For
  customers outside the United States the host's "no" to a refund cannot take away a right the
  law gives (PT 9.2, 12.6; in the United Kingdom the Consumer Rights Act 2015, sections 49 and
  57: a service must be done with reasonable care, and that cannot be signed away).
- **A late cancellation, a missed call and "End call now" charge time that was not used.** The
  risk is that a court calls such a charge a penalty (California Civil Code § 1671(d); in the
  United Kingdom, Cavendish v. Makdessi and ParkingEye v. Beavis, UK Supreme Court 2015).
  **Changed:** the new PT 1.5 says what a booking buys: the host's time, kept free. The charge
  is then the price of the thing bought, not a penalty for breaking a promise.
- **Hosts' money that nobody collects: how long may Connect hold it?** Two different laws.
  - *Unclaimed property.* Each US state takes over money whose owner has done nothing for a set
    time, usually three to five years (California: three years, Code of Civil Procedure § 1513
    and following). The state of the host's last known address comes first (Texas v. New
    Jersey, US Supreme Court 1965). So Connect must keep, for each host, a date of last
    activity and an address, write to the host before the time is up, and report yearly.
    **Changed:** HA 7.7 says that signing in, taking a call or collecting shows that the host
    knows of the money, which keeps the clock from starting while she is active. **The app
    needs:** a "last active" date for each host and a yearly look (with the accountant).
  - *Licensing.* See section 11.
- **How and when hosts collect:** HA 7.
- **Memberships.**
  - *Renewing by itself.* California's Automatic Renewal Law (Business and Professions Code §
    17600 and following, as changed by AB 2863 for contracts from 1 July 2025) asks for: the
    terms shown clearly before paying, a yes given to those terms on their own, a copy
    afterwards with how to cancel, cancelling online as easily as joining, and a yearly
    reminder. The federal law is ROSCA (15 U.S.C. § 8403). The Federal Trade Commission's
    stricter "click to cancel" rule was struck down in July 2025 (Custom Communications v. FTC,
    8th Cir.) and is being written again. The app has each of these (the tick, the emailed
    copy, the monthly reminder, the cancel buttons). **Changed:** PT 10.2 says that the record
    of the tick is kept. **The app needs:** to keep that record at least three years.
  - *Paid time that expires: is it a gift card?* No, on a fair reading. Gift-card laws
    (California Civil Code § 1749.5; the federal rule at 12 C.F.R. § 1005.20) are about a sum
    of money that can be spent later. Membership time is a month of a service, counted in
    minutes, for one person with one host. **Changed:** PT 10.1 says so in bold.
  - *"Cancel" and "Cancel now"* are worded apart in PT 10.4, and that wording is right.
- **Contributions.** The wording is right and stays. A monthly contribution renews by itself,
  so the same law applies; the yearly reminder is the one thing to check in the app. That the
  email cannot always come three days before the money is taken is said in PT 11.3.
- **Tips.**
  - *The added payment fee.* This is the weakest point in the money rules.
    - United States: the card companies allow an added fee on credit cards only, never on debit
      or prepaid cards, and three states forbid it for every card (Connecticut, Maine and
      Massachusetts). Calling it a "payment fee" does not change what it is.
    - United Kingdom and Europe: a trader may not charge a consumer for paying by card
      (in the UK, the Consumer Rights (Payment Surcharges) Regulations 2012). A fee that
      everyone pays whatever they pay with is not such a charge, but then it is part of the
      price and must be in the first price shown (the UK's ban on "drip pricing", Digital
      Markets, Competition and Consumers Act 2024, in force since April 2025; in California,
      SB 478).
    - The best argument for the fee as built: Connect takes cards only, the fee is the same for
      every card, and the customer chooses the tip and sees the total before paying.
    - **Changed:** PT 11.5 says that the fee is the same for everyone whatever they pay with,
      and that a tip is always free to give or not. HA 6.3 lets Connect switch tips off in a
      place, or carry the fee differently, where the law or the card rules require it.
    - **The founder's choice** (see "Choices for the founder"): the safe design is that the
      customer picks one amount and the fee comes out of it, or that Connect pays the fee.
  - *A tip must reach the worker in full* (the UK's Employment (Allocation of Tips) Act 2023):
    that law binds employers. Hosts are not Connect's workers, and Connect keeps nothing. The
    25 cents on collecting is a charge for sending money, not a cut of a tip. Allowed.
  - *The wording* (a thank-you, buys nothing, not a donation) is right.
  - *Tax:* a tip is the host's income. A tip given freely is, as a rule, outside VAT. For the
    host and the accountant; HA 11.5 says so.
  - *Refunds of a tip are the host's decision:* allowed everywhere, since a tip is a gift made
    after the service. PT 12.4.
- **Money when someone deletes their own account.** The old ToS 24.1 promised "cancelled at no
  charge", which let a customer escape a late cancellation by deleting the account ten minutes
  before a call. **Changed:** ToS 24.1 now says that a call cancelled this way inside the
  charged time may be charged as a late cancellation, and that money owed is settled first.
  **The app needs** (before the delete switch goes on): to treat a customer's own deletion as
  their own cancellation.

## 3. Safety and children

- **A report about a child.** The law is 18 U.S.C. § 2258A, widened by the REPORT Act of 2024.
  A provider that learns of apparent child sexual abuse material, or of the enticement or
  sex trafficking of a child, must report to the national centre's CyberTipline as soon as
  reasonably possible, and keep what it reported for one year. The fine for not reporting is up
  to $600,000 for a first failure by a small provider. There is no duty to search (§
  2258A(f)). **To do:** open a reporting account with NCMEC before launch; the founder's steps
  are in `docs/legal/when-a-report-suggests-a-child.md`, which is right as it stands. **Changed:**
  CR rule 2 now names child sexual abuse and exploitation in the words Google Play's child
  safety standard asks for, and the page tells people how to report it and not to send the
  pictures.
- **Diary pictures refused by a machine alone.** Allowed. A platform may refuse content in good
  faith without a person (47 U.S.C. § 230(c)(2)), and ToS 9.3a and HA 11.4 now say that this is
  how it works and that it can be wrong. A picture shown after the nudity check and before the
  full check: an accepted, small risk; nothing in the documents promises otherwise. A refused
  file kept unseen until the child-safety tool has looked: right, and where that tool flags it
  the file must be kept and reported, not deleted.
- **Pictures sent to checking companies:** named in PP 4.3. Enough.
- **Intimate pictures shared without consent (Take It Down Act).** It applies to Connect as a
  whole: the diary and photos are content from users shown to the public. Platforms had to
  have the process in place by 19 May 2026; the Federal Trade Commission enforces it. A valid
  request must be acted on within 48 hours, copies included. **Changed:** CP 5 names this as
  the process under that Act and lets someone send the request for the person. **The app
  needs:** the link to that page to stay in the footer of every page (it is).
- **Someone under 13 or under 18.** When a report says a user is a child: pause the account,
  ask for the identity check (ToS 2.1 and ICN 1 now allow asking anyone), and delete what need
  not be kept if it is true (COPPA, 16 C.F.R. Part 312, for under 13). Age checks for every
  customer are not required in the United States for a service for adults. Two things to
  watch: the app stores' new age signals (Texas and Utah passed laws that make apps use them;
  the Texas law's status in court was not checked at the source), and the United Kingdom
  (section 6).
- **How long reports and ID results are kept, and the police.** PP 7 (three years after the
  account is closed is a sound proposal). **Changed:** CP 7 now says what legal paper the
  authorities need for what (the Stored Communications Act, 18 U.S.C. §§ 2702 and 2703: a
  search warrant for the contents of messages), how emergencies work (§ 2702(b)(8)) and that
  records are kept for 90 days on request (§ 2703(f)).
- **What the site may promise about urgent reports.** Only what is done. This is the line
  between being protected and being sued: Barnes v. Yahoo (9th Cir. 2009) and Calise v. Meta
  (9th Cir. 2024) let people sue a platform for breaking its own promise to act, while Doe v.
  Grindr (9th Cir. 2025) threw out a claim built on general words about safety. **Changed:** CR
  no longer says "We read every report" as a promise of action; it says who reads reports and
  that no speed or result is promised. ToS 9.6 is now headed "We are not obliged to watch, and
  what we do is not a promise".

## 4. What Connect keeps about people

- **Connection grades:** PP 2.2, 3 and 7 now say all of it, including the hidden connection
  (section 42).
- **A host's private notes, and notes with a date.** They are covered by a person's right to
  see what is held about them (UK and EU GDPR, Article 15), because Connect stores them. HA
  15.3 already tells hosts what not to write and that a customer may get to see them. No change
  of words. **Worth adding in the app:** one line beside the notes box, "The customer may have
  a right to see what you write here."
- **A copy of a host's profile picture from Instagram or TikTok.** Both networks' terms allow
  using what a user chose to share with an app for the purpose the user agreed to, and ask
  that it be deleted when the user asks. HA 13.3 has the host's promise that using the account
  here breaks no rule. **The app needs:** to delete the copy when the host takes the account
  off (to be checked).
- **Suggested hosts.** Allowed. In the UK and the EU the ground is "legitimate interests"
  (GDPR Article 6(1)(f)), as PP 3 says, and a person may object (Article 21). The law does not
  ask for a switch, but an objection must be honoured. **The app needs:** a way for staff to
  switch personal suggestions off for one person who asks.
- **What a suggestion could give away.** Three people and three days are reasonable. Nothing
  more has to be said.
- **Deleting your own account, and the list of what is wiped and kept.** The three exceptions
  are right. Money records: seven years is safe (US tax law asks three to seven; the UK six).
  Reports, pauses and blocks: three years, to defend claims and to keep a removed person from
  coming back (GDPR Article 17(3)(e)); PP 7 says why. Thirty days for the rest matches the
  one month the GDPR gives. "No way back" is fine if the screen says so.
- **The phone apps.** **Changed:** PP 2.2, 3, 4.3, 7 and 9.1 now name the phone's notification
  address, the companies that carry notifications (Expo, Apple, Google) and how to switch them
  off. **To do:** the stores' forms about what the app collects must say the same.
- **Messages in the phone apps.** PP names the notification. Is a filter required by law for
  messages between adults? No, not in the United States, and the European Union forbids
  requiring general monitoring (Digital Services Act, Article 8). Apple's own rule asks for
  filtering, reporting and blocking; the word filter of plan 60 answers it.
- **Legal documents in the phone apps.** A link that opens the whole document in the phone's
  browser is enough for both aims. For the contract: a clear link beside the button binds on a
  phone screen too (Meyer v. Uber, 2d Cir. 2017). For the record: the version the person
  accepted is the whole, unshortened text. **Changed:** ToS 4.9, PT 11 and HA 11 now say that
  projects, the diary, contributions and tips are offered only where switched on and not in
  the apps, so the full text is true for an app user as well. The new ToS 13a holds the terms
  Apple requires of every app (Apple's "Instructions for Minimum Terms of Developer's End-User
  License Agreement"), including that Apple may enforce them.
- **Saving a card and the ID check in the apps.** Stripe's own line under the card is covered
  by PT 2.2 and 1.6. Connect's own notice before Stripe's ID page is what the strictest face
  data laws ask (section 12), and it is shown.
- **Accepting the Host Agreement from the app** (a link, a tick, the recorded version): yes,
  that binds. A tick beside a link is the form courts enforce most readily.
- **Photos sent to checking companies from an app.** The sentence is right. **The app
  needs:** to record the yes on the server, so it can be shown later. The website does not need
  the step: in the EU and the UK the ground is the legitimate interest in safety, not consent,
  and PP 3 says so.
- **How long records are kept:** PP 7. The periods still in square brackets are sound
  proposals; nothing deletes those records yet, which the lawyer file already says.

## 5. Emails

- **Emails to followers.** They are advertising under the US CAN-SPAM Act (15 U.S.C. §
  7704(a)(5)): each needs a real postal address and a way to stop. A post-office box or a
  registered agent's address is enough. In the UK and the EU such email needs a yes
  beforehand (PECR 2003, regulation 22); the app asks for one for each host, which is right.
  Keep them off until the company has an address.

## 6. Countries

- **Which countries must not be served.** United States sanctions law (enforced by OFAC)
  forbids doing business with people in Cuba, Iran, North Korea and the occupied regions of
  Ukraine, and with named persons; the list changes (Syria's changed in 2025) and must be
  checked at launch. Liability does not depend on knowing. Relying on Stripe to refuse the
  cards is not enough. **The app needs:** to refuse sign-up from those places. ToS 25.10.
- **The United Kingdom.** The Online Safety Act 2023 covers Connect: users meet users, and UK
  hosts are invited. No exemption for small services. Before UK users are let in: a written
  assessment of illegal-content risk, a children's access assessment, a way to complain, and
  terms that say certain things. **Changed:** ToS 22.11 has the sentence section 72 of the Act
  requires (a user's right to sue for breach of contract if content is taken down or an account
  paused against the terms), and ToS 9.3a with 22.10 meet the new rules on decisions by machine
  (Data (Use and Access) Act 2025). **Not done by any document:** the two assessments, and age
  checks stronger than a tick if Ofcom's test is to be met.
- **The European Union.** A very small company is free of the heavier platform duties of the
  Digital Services Act (Article 19), but not of these: a contact point and a legal
  representative (Articles 11 to 13), clear terms (14), a way to report illegal content (16),
  and reasons in writing when something is taken down (17). CP 6 covers them; the names are
  blanks. The GDPR asks for a representative too (section 12).
- **Consumer rules for memberships and monthly contributions.** The UK's new rules for
  subscriptions (Digital Markets, Competition and Consumers Act 2024) are expected in 2027 and
  are not in force. Connect's 14 days for every member already goes further than they will ask
  on that point. The EU will require a "withdrawal button" for online contracts from 19 June
  2026 (Directive (EU) 2023/2673; not checked at the source); the membership's own button is
  one.
- **Tax** (with the accountant): VAT on Connect's fee where the host is a private person in
  the UK or the EU; yearly reports of what hosts there earned (the EU's "DAC7" and the UK's
  platform reporting rules); the US forms in section 11. HA 16 covers the host's side.
- **My advice: open in the United States first.** Every item above that no document can do is
  work for the UK and the EU only.

## 7. How hosts are ordered and suggested

- **Explaining suggestions to customers (DSA Article 27).** The small-company exemption fits
  Connect. The terms explain it anyway (ToS 22.8), which costs nothing.
- **Explaining the order to hosts (Platform-to-Business Regulation, Article 5).** It applies,
  with no exemption for small companies (only the complaint and mediation articles, 11 and 12,
  exempt them). HA 12.2 is the explanation.
- **Search:** in both.
- **"Hosts to explore".** Yes, it must be described. **Changed:** ToS 22.8 and HA 12.2 now give
  its order (available now first, then a daily draw).

## 8. Messages between hosts and customers

The proposed wording was taken into ToS 7a, CR and PP, with the changes named here.

- **The duty to report:** as section 3. Outside the United States nothing more is owed today
  by a US company of this size.
- **Keeping messages 12 months.** A period Connect may promise, and long enough. A copy kept
  with a report should be kept as long as the report (three years after the account closes),
  and at least one year after anything was reported to NCMEC.
- **Staff reading messages.** The wording is enough. A provider may read what it stores (18
  U.S.C. § 2701(c)(1)) and may hand contents on with the consent of one of the two people, to
  NCMEC, and in an emergency (§ 2702(b)). ToS 7a.4 and 7a.5 are that consent and that notice.
- **Not end-to-end encrypted:** saying so plainly is enough, and it is the safe thing: the
  risk lies in claiming more privacy than there is.
- **Intimate pictures:** the 48-hour law is about pictures. Text is outside it.
- **A host writing first.** In the United States this is not email and not a text message, so
  the advertising rules for those do not reach it. In the UK the rule on "electronic mail"
  (PECR, regulation 22) is read widely and can reach messages inside an app. What makes it
  defensible there: the host writes only to someone who already bought a call from her, about
  the same service, and the customer can switch that host off at any time. **Changed:** CR
  rule 11 and HA 4.11 forbid advertising and pressing in messages. An email from Connect that
  says "a message is waiting" with a "Book a time" link should carry the address and the stop
  link.
- **Customers in the UK and the EU:** messages belong in the UK risk assessment (section 6).
- **A child:** as section 3.
- **"End call and report":** gone from every document.
- **The word filter** (section 33): ToS 7a.6 says it is no promise that a message is harmless.

## 9. The company and the founder

- **No company.** Form one before the first real user. A Delaware corporation if money will be
  raised from investors; otherwise a limited liability company in the founder's own state is
  simpler. Then put every account in its name: Stripe, the web address, the video, email and
  picture-checking services, Meta, TikTok, Google, Apple, Amazon. A company protects the
  founder only if it is kept apart from the founder's own money.
- **Who owns the app.** The founder signs one short paper giving the company everything made
  so far (code, name, look, domain). Code written by AI tools: US copyright protects only what
  a person wrote (Thaler v. Perlmutter, D.C. Cir. 2025; the Copyright Office's report of
  January 2025). The founder's choosing and arranging of it is protected; raw output is not.
  The better protection is secrecy, which a public repository gives away.
- **The name "Connect".** An everyday word for what the service does. It can be used, but
  hardly protected, and others cannot be stopped from using it. Before money is spent on the
  name, add a distinctive word or pick another name.
- **Insurance:** cyber cover (a data leak), and technology errors-and-omissions cover with
  media liability. General liability is cheap. Ask a broker once the company exists.

## 10. What the terms have to do

- **The protections, and how far UK and EU rules cut them back.** In the United States they
  hold if they are fair in form: the cap is "the greater of our fees in 12 months or $100",
  with death, injury, fraud and now gross negligence left out (a court found a bare $100 cap
  unfair on the way back down in Calise v. Meta, N.D. Cal. 2025; not checked at the source).
  In the UK and the EU a consumer cannot be held to arbitration, to a foreign court, or to a
  cap on death, injury or careless service (Consumer Rights Act 2015, sections 57, 62 and 65;
  EU Directive 93/13). ToS 22 already gives all of that up for them, which keeps the rest
  standing.
- **Proof that a person accepted.** Now good: each version's text is kept for good, and one
  line is written for each document accepted, with the moment. The privacy policy is told, not
  accepted, which is right for the EU. **Worth doing:** keep a dated picture of the sign-up
  screen with each version, because courts look at the screen itself.
- **Who the customer's contract is with.** The host sells the call. Connect is the host's
  agent for taking the payment and nothing else (ToS 5.2, PT 1.1, HA 5). That is said in all
  three documents and on the paying page, which is what consumer law asks (in the EU, Wathelet,
  Court of Justice 2016: a go-between that does not say whom it acts for is treated as the
  seller).
- **A separate agreement for hosts:** exists.
- **Pausing and closing a host's account in the EU.** HA 17.4 and 17.5 have the reasons and
  the 30 days. **Changed:** HA 17.6 no longer promises "a person who did not make the first
  decision", which a company of one cannot keep (and small companies are exempt from that
  article). **The app needs:** the email that tells a host her page is suspended must give
  the reason (to be checked against today's code).
- **Advice given on calls.** ToS 14, CR rule 9 and HA 4.5 are right.
- **"Every host's ID is checked."** True, and now boxed in: ToS 4.4, 4.5 and 16.2 and ICN 2
  say it is not a background check and not a promise about the person. **The app needs:** the
  front page to say no more than "Every host passes an ID check" (never "verified" or "safe").
- **Quarrels between a host and a customer.** ToS 19 (the release) and 5 keep Connect out;
  nothing obliges Connect to judge.
- **Recording.** ToS 7.2 is right. **Changed:** it now also holds each person's consent to the
  one still picture the other may send with a report, which answers the laws that require
  everyone's consent (California Penal Code § 632).

## 11. More on money

- **Holding hosts' money, and licences.** The recognised way out of money-transmitter
  licensing is the "agent of the payee": a written agreement makes the platform the seller's
  agent, and the buyer's debt is paid the moment the platform receives the money (California
  Financial Code § 2010(l); the same exemption is in the model law many states have adopted).
  ToS 5.2, PT 1.1 and HA 5.1 and 5.2 are written to that test. **Changed:** HA 5.1 adds that
  the host tells the public that Connect accepts payment for her, the last element of the
  test. Two things weaken it: not every state has the exemption, and money that waits for
  years looks less like payment and more like keeping money. The money sits at Stripe, a
  licensed company, which helps. **The safer design** is to send each share to the host's
  Stripe account by itself once it is ready. That is the founder's choice (section 32).
- **US tax forms** (with the accountant). A host fills in a W-9 (a W-8BEN abroad) before she
  is paid. The yearly form is the 1099-K; the federal line is again $20,000 and 200 payments
  (restored in 2025), but several states start at $600. Stripe can do this; it has to be
  switched on. HA 16.2.
- **The 14-day right (UK and EU).** PT 12 is right: a booked call is a leisure service for a
  set date, which the rule leaves out, and there is a fallback if a court disagrees. **The app
  needs,** before customers there are let in: a tick for a call inside 14 days ("start now; I
  lose the right to cancel once it has taken place").
- **Prices shown in full:** section 2.
- **Stripe's own yes:** not given by any document. First on the founder's list.

## 12. More on what Connect keeps about people

- **The face match.** Connect's own notice and consent before Stripe's page is the safe
  design, and it is built. The laws: Illinois (BIPA, 740 ILCS 14/15: a published policy and a
  written yes; since August 2024 one recovery for each person), Texas (Business and Commerce
  Code § 503.001: destroyed within a year after the purpose ends) and Washington. **Changed:**
  ICN 5 names the Texas time. ICN 6a is new: Washington's My Health My Data Act (no size
  limit, private lawsuits) may count face measurements as "consumer health data" and asks for
  a policy of its own; this section is that policy. **The app needs:** a footer link named
  "Consumer Health Data" that leads to it.
- **The outside companies.** Yes, a written data agreement with each (GDPR Article 28); each
  offers a standard one online. For details leaving the EU and the UK: the standard clauses
  with the UK addendum, as PP 5 says.
- **A representative in the EU and in the UK:** yes, both, before people there are served
  (GDPR Article 27).
- **Things kept that the privacy page did not mention:** now in PP 2.2 and 7.
- **Cookies:** no banner is needed while only needed cookies are set (PECR, regulation 6).
- **A data leak.** A one-page plan before launch: who decides, whom to tell, and by when (72
  hours to the authority in the UK and the EU; in California, 30 days to the people).
- **The code is public.** Make it private. Publishing the open legal questions and the exact
  numbers of the safety checks helps only someone who wants to sue or to cheat.

## 13. Things other people own

- **Copyright.** CP 1 to 4 are the takedown process US law asks for (17 U.S.C. § 512). **To
  do:** register the agent with the Copyright Office (a few dollars; without it the protection
  does not exist). Someone without an account can write to the address on that page, which is
  enough. For the EU, CP 6.
- **The right to use what hosts post:** ToS 10 and HA 13.

## 14. Other points

- **Customers "can be anywhere":** section 6.
- **Showing that the rule against sexual content is enforced.** Keep the record of every
  report and what was done (the app does), for at least three years. US law reaches a site
  that knowingly helps (Does v. Reddit, 9th Cir. 2022), and the record is the proof that
  Connect does the opposite.
- **Ratings.** The federal rule on reviews (16 C.F.R. Part 465, in force since October 2024)
  forbids fake reviews, paying for good ones and hiding bad ones. Connect's design fits.
  **Changed:** ToS 4.8 and HA 12.1 say how averages are shown and that a low rating is not
  removed.
- **People with disabilities.** The EU's law exempts very small service companies. In the
  United States claims are common in California. Aim for the usual standard (WCAG 2.1 AA) on
  the main paths: sign-up, booking, the call screen.

## 15. From the second review

**Where the app did not do what it said**

- **A person the ID check finds to be under 18.** A pause is the right first step, and it is
  what ToS 9.5 says. If the result stands, close the account and delete what need not be kept
  (PP 11). Calls that person already had: nothing is owed to the hosts beyond what was paid,
  and nothing has to be reported unless something on a call was itself reportable (section 3).
  Lifting the pause by a person when the ID was misread is enough; it is the "person looks at
  it" that the rules on decisions by machine ask for (ToS 9.3a).
- **"Remove and report" does not report.** Yes: "reported" should need the receipt number the
  national centre gives. The law punishes not reporting, and the number is the proof.
  **The app needs** that field, and the child-safety tool on profile photos as well.
- **"Only the host sees it"** (now: "and Connect only if one of you reports the other"): right,
  and PP 4.2 says the same.
- **The ID page's corrected sentence:** right; ICN 3 says the same.
- **"Or sooner if my bank shortens the hold":** right; PT 11.3 says the same.
- **The time to ask for a refund.** **Changed:** PT 9.1 gives the real rule (24 hours from the
  start, or sooner where the bank's hold would run out; the call's page shows the time). After
  the host has collected, Connect pays the customer and the host owes her share back: PT 9.4,
  HA 8.2 and 9.
- **Refund texts wiped after one year whatever is going on.** Yes, a "keep this, there is a
  case" switch is needed. Destroying evidence once a dispute is known can be punished by a
  court. **The app needs it.** PP 7 already says records are kept where the law requires.
- **Accepting again overwrote the first record:** fixed by plan 46.

**Wider questions**

- **Are hosts really self-employed?** On these facts, yes, and strongly. California's test
  (Labor Code § 2775, the "ABC" test from Dynamex, 2018) asks: free from control, work outside
  the usual business of the company, and an independent business of her own. A host sets her
  price and hours, accepts or declines each request, works for anyone else, and brings her own
  audience. Connect's business is a marketplace, not giving calls. The same facts answer the
  UK's "worker" test (Uber v. Aslam, UK Supreme Court 2021, turned on Uber setting the fare and
  punishing refusals; Connect does neither) and the EU's platform-work directive, whose
  presumption needs facts of control. **Changed:** HA 3.7 states the facts that matter (her own
  audience, no least hours, declining has no consequence), HA 2.1 that no one approves a page,
  and HA 6.1 that the price range is a limit of the Service, not a price set for her. The one
  weak fact is Connect setting a host's price down (section 18); it is rare and is now a term
  she accepted.
- **Large sums and money laundering.** Connect has no duty of its own under US anti-money-
  laundering law while it is the seller's payment agent and Stripe carries the payments. The
  practical risk is Stripe closing the account. A single contribution of up to $100,000 has no
  good reason. **The app should** lower the ceiling for contributions and tips (a few thousand
  dollars), and HA 7.2 already slows large gifts from one person. Sanctioned persons: section 6.
- **Canada, Switzerland, Norway and Liechtenstein.** Norway and Liechtenstein follow the EU
  rules. Switzerland's are close (the revised data protection act of 2023). Canada adds a
  strict anti-spam law (CASL: a yes before commercial email, with heavy fines). The advice in
  section 6 stands: start with the United States.
- **Time that expires in a membership, and Connect's fee on it.** It does not turn a
  membership into a gift card (section 2). The fee is Connect's price for the month's service,
  whether or not the time was used. No change.
- **What a host writes in her diary.** HA 11.3 forbids both (a charity, a return), which is
  right. Keeping a copy of the page as it stood when someone paid is worth doing: it is the
  proof of what the contributor relied on. **The app should.**
- **Sexual exploitation and urgency.** Yes: a report that someone was pushed or forced into
  sexual acts should be urgent, like threats. **The app should** add that reason or mark it
  urgent.
- **Automatic renewals in the United States:** confirmed, section 2.
- **The invitation to a membership is an email with a price.** Yes, it is advertising: it needs
  the postal address and a way to stop (CAN-SPAM). **The app needs** both before real use.
- **Someone who is not a user.** CP 5 gives them an address. It must be a real one at launch.
  A manager running a star's account: HA 2.5 and the identity-check tick deal with it (section
  34).
- **Stars are not a safety mark.** **Changed:** ToS 16.2 lists a rating among the things that
  promise nothing, and ToS 4.8 says how averages are made.
- **Security duties.** Card details never touch Connect's servers (Stripe's own form), so the
  short card-industry form applies (PCI DSS, "SAQ A"). The video service must be set to record
  nothing, and that should be checked in its dashboard and written down once.
- **Tips on unless switched off.** My advice: start with tips off until the founder has chosen
  how the fee is carried (section 2).
- **Requests from the police and courts:** CP 7 (section 3). Check that a request is real by
  writing back to an official address, never the one in the request.
- **The phone apps and the stores' payment rules.** The apps offer no memberships paid in the
  app, no tips and no contributions, which is the safe side. ToS 13a and 4.9.
- **Software from others (libvips, LGPL).** It runs on the server, not in the phone apps. The
  licence asks nothing of software that is only run on a server and not handed out.

## 16. Bank disputes handled by the app

- **What is sent to a bank.** The list is what a bank needs to decide, and no more. **Changed:**
  PP 4.4 and PT 9.7 now name it (what was shown and agreed, the booking, when each person was
  in the call, the connection grades, what the customer wrote to us).
- **A statement written by a machine.** Connect answers for it, as for any letter it sends. It
  holds only facts from the records, so the risk is small. A person need not see each one. For
  a large amount (the founder's $5,000 line) a look is sensible.
- **The host decides whether Connect gives in.** It fits the role: the money is hers, so the
  choice is hers. **Changed:** HA 9.1 says the 24 hours, that silence means the Service answers
  the bank, that "give the money back" costs her share, and that Connect does not promise to
  answer or to win.
- **Taking a share back at Stripe.** **Changed:** HA 9.4 names it, with the 14 days from the
  email's arrival, the objection button, and the 3 days after an answer. 14 days is enough
  under the European platform rules, which ask for reasons, not for a set time, for a money
  claim. That the app does not give the money back by itself when the bank later decides the
  other way is acceptable while a person does it promptly; HA 17.6 promises to put a wrong
  decision right.
- **A customer kept from paying.** Allowed. A business may decline new business with someone
  who is disputing a payment, in the United States and in the United Kingdom, as long as the
  person keeps the right to dispute and nothing already bought is taken away. **Changed:** PT
  9.7 says exactly what is built, and that the right to go to the bank stays.
- **The two sentences:** both changed (PT 9.7, HA 9.1).
- **How long.** The proof sent to a bank: seven years, with the payment records. Connect's
  messages to a person: as long as the account, then with the records they belong to.

## 17. Telling people about new terms

- **Is notice, then acceptance at the next visit, enough?** Yes. Asking for a new yes is
  stronger than notice alone, and it is what courts want (changes by a posted notice alone
  have failed: Douglas v. US District Court, 9th Cir. 2007; changes people were told of and
  then accepted have held: Sifuentes v. Dropbox, N.D. Cal. 2022). For UK and EU consumers a
  change must have a valid reason named in the terms and leave a free way out (Consumer Rights
  Act 2015, Schedule 2); ToS 23.1 and 23.3 give both. **Changed:** ToS 23.2 adds a fallback:
  if a person was not asked for some reason, using the Service after being told by email
  counts as accepting.
- **From when do the 30 days count?** From sending. That is the usual rule and it is fair.
- **An address that no longer works.** The notice on the site and the question at the next
  visit are enough: nobody is bound before they press the button.
- **Someone who signs up inside the 30 days:** fine; they knew before they agreed.
- **The Privacy Policy is told, not accepted.** Telling is enough for most changes. A new use
  that needs consent (a new kind of sensitive information, say) needs its own yes, asked at
  the moment, as the identity check does.
- **A person who does not agree.** ToS 23.3 is right: what was agreed before stays under the
  old version. A host's uncollected money stays hers (HA 7.7).
- **The first published version:** nothing more to tell them.

## 18. A higher top price for one host

- **The agreement named no highest price.** **Changed:** HA 6.1 names the range, that Connect
  may allow one host more, and that this is Connect's choice alone.
- **Connect lowers a host's price.** Allowed once the agreement says so, and now it does: the
  host accepted the limit and how it can move. It does little to her independence: a ceiling
  is a limit of the marketplace, like the lowest price. The European platform rules ask that
  a restriction be explained (Article 4); the email does that.
- **Treating hosts differently.** The platform rules (Article 7) ask a platform to describe
  different treatment it gives. A sentence is enough: HA 6.1.
- **Very large payments.** No special duty falls on Connect for a card payment of this size.
  The real risks are a bank dispute (a $60,000 loss is the host's, HA 9.2, but Connect stands
  in front if she cannot pay) and Stripe's comfort. Keep the higher price rare, and make sure
  Stripe knows of it.

## 19. Two end dates that are now built

- **Emails, two years.** Right for ordinary emails. A legal notice (new terms, a decision about
  an account, a notice that money will be taken back) is proof, and should be kept with its
  text for as long as the claim it proves could be brought: seven years. **The app should**
  mark those kinds and keep them. PP 7 says what is done today.
- **Counters of repeated sign-in attempts:** an internet address is personal information in
  the UK and the EU. Seven days is right. PP 7 now names it.
- **Sign-in records, twelve months:** right. PP 7 now gives the real period.
- **The other periods:** still proposals, and PP 7 shows them in square brackets, which is
  honest. They must be built before the first published version.

## 20. Taking money back from a host: the notice and the objection

- **Is "handed to the sending service and reported as delivered" the right proof?** Yes; it is
  more than the law asks, which is notice sent to the address she gave (HA 19 and ToS 25.8).
- **An objection by email:** fair, since the notice says so and points to the button.
- **14 days, and 3 days after an answer:** enough everywhere hosts are.
- **A notice that cannot be delivered.** Taking the money after notice in the app alone would
  be allowed by the agreement (she must keep her address working, HA 7.7). Not taking it is
  the careful choice and may stay.
- **Should HA 9.4 describe it?** Yes. **Changed.**

## 21. A refund by Connect after the host collected

- **Covered by 9.4 and by Stripe's agreement?** HA 9.4 now names the reversal and has her
  consent. Stripe's agreement with connected accounts lets a platform reverse transfers; ask
  Stripe to confirm it for the countries hosts are in.
- **Must she be heard before the refund?** No. The refund is between Connect and the
  customer. She is heard before her money is touched, which is what fairness asks.
- **"Accepted before the card was charged"** is the right test; it is the later of the two
  moments and so the safer one.
- **A debt from before the agreements are published.** It cannot be taken on the agreement's
  strength. Writing it down and settling by hand is right. There will be none if the first
  published version is in force before the first real payment.
- **The six grounds** now match HA 8.3 (which lost "End call and report" and gained the
  stand-in report and the bad connection).
- **Payment outside the app:** keep the bank record and send a one-line receipt. HA 9.4 says
  such a payment is recorded.
- **Money taken for a refund that then failed:** give it back at once, within 30 days at the
  latest. No interest is owed (HA 5.4).
- **A refund that failed:** yes, tell the customer, and send the money another way within 30
  days. Where the refund was owed, it stays owed.
- **A contribution or a tip refunded after collection:** since plan 50 the app treats them as
  a call, which is what HA 8.4 and 8.5 say. See section 24.
- **The yearly summary:** it is the right split for her records. It should keep saying that
  it is not a tax form.

## 22. Earnings not collected for 12 months

Gone. See section 32.

## 23. A new membership cancelled within 14 days

- **Giving it to everyone.** No duty arises elsewhere from being more generous. It is a
  contract promise; keep it exactly. **Changed:** PT 10.2 states it for every member, with its
  limits, and PT 12.3 points to it.
- **Days counted in UTC.** Acceptable, because it never gives less than 14 full days. The
  European rule counts 14 days from the day after the contract was made; "the day of joining
  plus 14" matches.
- **"Joining"** is the moment the contract was made: when the person ticked and the first
  payment was authorised. Using the later of the two can only favour the member.
- **People who joined under the earlier sentence:** fine; they get the better rule.
- **A refusal when a payment has a problem:** acceptable if they can still cancel in writing
  that same day, which they can.
- **A call that has begun:** the right line.
- **A press that could not be finished at once.** Count it from the press: the member did
  everything they had to. Time used after the press should not be charged unless the member
  chose to take a call after pressing. **The app should** follow that; today it charges time
  up to the ending.
- **Is one tick for the whole list an express request to start at once?** In the United
  Kingdom and Europe the request should be clear and the person's own act. A line in a list
  under one tick is weaker than a tick of its own. For those customers **the app should** give
  the sentence its own tick. For everyone else it does not matter: the right is Connect's gift.
- **A late-cancelled or missed call stays charged:** yes, that is a service supplied on
  request. PT 10.2 and 12.3 now say so.
- **A request in writing:** count from the day it arrived. A call after that day should go
  back unless the member took it.
- **Once per member and host:** allowed for a promise Connect gives freely. In the UK and
  Europe a new membership after an ending is a new contract, with its own 14 days by law; PT
  12.1 keeps that for them.
- **The "withdraw" button (Directive (EU) 2023/2673).** The member's button does what the rule
  asks. Its label should say what it does ("Cancel within 14 days" is close to the directive's
  "withdraw from contract here"), it must be there for the whole 14 days, and the member must
  get a confirmation with the time. The model form at the end of the Payment Terms is still
  offered. Not checked at the source.
- **The phone apps:** a link to the website is enough.

## 24. A tip or a contribution refunded after the host collected

- **When may Connect refund a gift against the host's will?** Where the gift was not a free
  and informed gift: a stolen card, a payment made by mistake, and a gift obtained by breaking
  the rules (a false story, pressure). For those the giver could demand it back in law, so
  Connect giving it back, and the host owing her share, is sound. "The host cannot be
  reached" is not such a case on its own; there Connect should refund only if one of the
  others also applies. PT 11.6 and HA 8.4 already limit it to those cases.
- **Does the 14-day right cover a tip or a contribution?** No: nothing is supplied for it. PT
  12.4.
- **What must the customer be told?** What they are told: it supports the host, buys nothing,
  and can be cancelled until the money is taken. PT 11.
- **A refund that failed:** where it was owed by law, it must be sent again. A person
  deciding is fine if it is prompt.
- **Stripe's fee on a refund.** It may be put on the host where the refund was her own
  decision, if the agreement says so. It does not say so today, and the amounts are small. No
  change.
- **A member's call paid back to the card:** fine. Money back is never worse for the member
  than time back, and PT 10.6 already works that way.

## 25. "End call now"

- **The documents were behind the app.** No longer: ToS 7.5, PT 8, CR and HA 4.7, 8.3 and 8.6.
- **Charging the whole booking when the customer ends the call.** It should stand.
  - *United States:* a term is enforced when it was clearly told before the purchase and is
    not a penalty. He is told three times and confirms. PT 1.5 makes the charge the price of
    the kept time (section 2).
  - *Card rules:* a "service not received" dispute is answered with exactly this record: the
    rule shown, the tick, the confirmation, and that the host was there.
  - *UK and EU:* a charge for the customer's own cancelling is fair if it is not out of
    proportion (Consumer Rights Act 2015, Schedule 2, paragraph 6; ParkingEye v. Beavis). A
    booked hour that the host cannot sell again is the classic fair case. It is weakest for a
    very long booking ended in its first minutes.
- **Before the booked start:** the right reading, and PT 8.3 says it.
- **A customer who ended the call because of the host still pays.** He has two remedies: the
  refund request, and Connect's own refund where a call broke the rules (PT 9.5). That is
  enough in law. One thing is worth changing in the app: **a refund request on a call that
  was also reported should not be decided by the reported person alone.** Send it to Connect
  as well.
- **What Connect keeps (who ended a call):** now named in PP 2.2. Keep it with the call's
  payment record.
- **Bank disputes:** the right thing to send. Once the Payment Terms are published, cite PT 8.3.
- **The old button:** nothing to do.
- **Both people can report each other.** There is no duty to tell a person that a report
  about them exists, and good reason not to. ToS 9.1, 9.2 and 9.4 now say that nobody is told
  who reported them or that they were blocked.
- **Ratings after "End call now".** The sentence was changed as proposed (ToS 4.8). The ban on
  ratings given in revenge stays; with averages shown only in groups it is enough.

## 26. An account paused by the app itself, and the rating average

- **May Connect do this at all in the UK and the EU?** Yes. The rule (GDPR Article 22; in the
  UK now Articles 22A to 22D, brought in by the Data (Use and Access) Act 2025 and in force
  since 5 February 2026) allows a decision by machine with a serious effect where it is needed
  for the contract, and the UK now allows it more widely if three things are given: the person
  is told, can give their side and get a person to look, and can contest the result. An email
  address that a person really reads is enough as the way. A time limit is not fixed by law;
  one month is the usual measure. **Changed:** ToS 9.3a lists every step the Service takes by
  itself and gives those three rights; ToS 22.10, HA 17.2 and PP 3 repeat them. The support
  address must be real before anyone real is paused.
- **Telling the person why.** The rule that was reached, in general words, is a sufficient
  statement of reasons for a small platform (Digital Services Act, Article 17, asks for the
  facts "where relevant"; the reporters' safety is a reason to leave them out). It should say
  how to complain to Connect. Naming an outside body is asked only of larger platforms.
- **Not telling them who.** In a data request Connect may hold back what would reveal another
  person, where that person has not agreed and it would not be reasonable to tell (UK Data
  Protection Act 2018, Schedule 2, paragraph 16; GDPR Article 15(4)). ToS 9.4 says so up front.
- **What the Terms and the Rules must say.** They must say that it happens, not the numbers.
  Publishing the numbers would teach people how to stay just under them or how to push a rival
  over. A low rating is not a broken rule, and Connect may still pause for it: the Terms may
  set any fair condition for staying on the Service if it is told beforehand. **Changed:** ToS
  9.3a, CR ("What we do about it"), HA 12.1 and 17.2.
- **A pause that was wrong: what does Connect owe?** By the agreements: to lift it, and to
  pay what was due. Not the income she might have had. **Changed:** HA 17.6 says exactly that,
  HA 18.5 has her accept the risk of a wrong step by the Service in capital letters, and ToS
  9.3a says the same to everyone. In the UK and the EU a court could still find more owed if
  Connect was careless; that cannot be signed away.
- **Reports nobody examined.** It is not treating a person as guilty: it is a pause until a
  person looks, and it needs five different paying customers. That each reporter paid for a
  call, and that a person looks when asked, is what makes it fair.
- **The warning email.** Say what the average means and what happens next. Do not name a
  number that could identify a rater, and do not suggest how to get ratings.
- **The rolling average.** The public pages need not explain it; "from recent ratings" beside
  the number would be the careful touch. ToS 4.8 and HA 12.1 now say it.
- **The sentence about groups of three:** changed (first five people, then three at a time,
  recent only).
- **One person with several accounts.** The people behind the accounts are liable to her (ToS
  18.1 now lists a report known to be untrue, and CR rule 13 forbids it). Connect is not,
  beyond lifting the pause: HA 17.6 and 18.5.
- **A host with exactly five customers.** Telling her "several people who had calls with you"
  then points at all five. It is not unlawful (nothing says which of them, or what was said),
  but it is close. **The app should** not use the report rule for an account with fewer than
  about ten paying customers in the period; the "one in ten" rule then does that work.

## 27. A paused account pauses its memberships

- **Payment Terms 10.11:** **changed.** The new PT 10.11 names the pause with an account and
  says that unused time is paid back; PT 10.12 has the other two cases.
- **The price after such a pause:** in PT 10.11, and for the host in HA 10.7 (she is held to
  the earlier price for these members).
- **The sentence that was not always true.** The Payment Terms now add "A member price is
  never more than the host's regular price"; the membership agreement's own sentence (in the
  app's wording, not in these documents) should read "you never pay more than the host's
  member price". **The app should** change that line with its next wording version.
- **"One of the two accounts was paused."** It is what a member must be told to understand
  what happened, and it names no reason. Allowed.
- **Money paid back, then the pause lifted:** correct, nothing is owed either way. The host's
  loss from a wrong pause is the risk HA 18.5 names.
- **Monthly contributions that carry on by themselves.** The first yes covers it if the
  person was told so, which PT 11.7 now does. California's law asks that a charge after a
  break not surprise the person. **The app should** leave at least three days between the
  email at the lift and the next charge. That members must say yes again and contributors need
  not is not a problem in law; it follows from a member's price being able to change.

## 28. The connection check in the phone apps sends the camera's picture

- **The two sentences about the camera:** enough. They say what the camera is used for, which
  is what Apple asks.
- **The privacy text.** The camera's picture goes to the video service for a few seconds and
  is kept by nobody. "Connect does not keep it" is true; the careful form is "it is not
  recorded or kept, by us or by the video service for us". PP 4.3 already names the video
  service and that it stores nothing.

## 29. A time kept for one person, booked without a second yes

- **Is a yes given in advance enough?** Yes. An offer that is open to one named person for a
  set time, at the price shown when it is taken, becomes a contract when that person accepts.
  **Changed:** HA 4.10 says it, including that the price is the one of the moment of booking;
  ToS 5.1 says the same to the customer.
- **"Propose another time" ends the customer's request.** In order: nothing was held or
  charged, and a request is only an offer the host may decline. ToS 5.1.

## 30. Settling money when a person deletes their own account

- **Money that cannot be sent: how long, and what must she be told?** As long as the law on
  unclaimed property gives (three years in California, counted from her last sign of life),
  then to the state, after a letter to her last address. She is told in HA 7.7.
- **May her payout account stay open?** Yes, for as long as a customer's bank can still
  dispute one of her payments (about four months, up to eighteen in rare cases) and while
  money is owed either way. The screen says so. HA 17.8 keeps section 9 alive after she leaves.
- **An objection by email after deleting, counted from when it arrived:** a fit way, and the
  right moment. HA 9.4 now says it.
- **"A person looks and gives it back by hand":** enough, if it is done within 30 days.
- **May Connect keep her email address while she owes money?** Yes (GDPR Article 17(3)(e):
  what is needed for a legal claim may be kept).
- **A debt that begins after her details are removed.** "Connect carries it" is a business
  choice and a lawful one. The other lawful choice is to keep name and address apart for 120
  days for this use only. I would keep them: it costs nothing and keeps a real claim alive.
  The founder decided otherwise, and that stands.
- **A tip or contribution take-back with nobody to tell.** Keep her address for that case
  alone until it is settled or one year has passed, then write it off as Connect's cost. A
  claim nobody can be told of cannot be collected anyway.
- **"Owed by hand".** Acceptable. If the person cannot be reached within a year, the amount
  goes the way of unclaimed property.

## 31. Removing a person's details after they deleted their account

- **Thirty days:** a period Connect may promise, and quick enough for both stores and for the
  one month the GDPR gives.
- **Kept while something is open, with no longest time.** Acceptable, since the screen says
  so. A longest time is not required while the reason is real.
- **Keeping the customer's details for the host's take-back on his payment.** Acceptable with
  the widened sentence.
- **A frozen membership month does not count as open:** right.
- **What may be kept whatever is open.** Money records without the name: seven years.
  Reports, pauses and the record of actions: three years. A picture that was removed and
  reported: at least one year after the report, as the law says, and no longer than three.
  Acceptances of the legal documents: seven years (they prove the contract behind the money
  records). That the account was closed or deleted: with the money records.
- **Ratings that point to an account with no name:** may stay; they name nobody.
- **"Do not email this address" in readable form.** Keep it in a form that can only be
  matched (a scrambled mark). **The app should** change that.
- **Must a host's age check stay provable after she has left?** Keep "passed, on this date"
  for three years with the reports. It is Connect's proof that every host was checked, and it
  names no document.
- **What the other person still sees:** fine, and "from the removal on" is early enough.
- **Stripe first, then the name:** the right order. The email and video services hold little;
  asking Stripe is enough, with the others named in the privacy policy.
- **A bank dispute after the details are removed.** A proof without the name is weak. I would
  wait 120 days before removing name and address where the person had a paid call in the last
  120 days, and say so on the delete screen. It is one number in the code.
- **Refund texts wiped after a year, even while a case is open:** an open request or dispute
  should keep its texts until it is closed (section 15). PP 7 will need one added clause when
  the app does this.
- **Coming back with the same email address.** All four may follow the person, by a scrambled
  mark of the email address kept for the purpose: the stop on payments, the pause, another
  person's block, and the counts toward a rule. The ground is the legitimate interest in
  safety and in the other person's wish, and PP 7 already says reports and pauses are kept "so
  that a person removed for breaking the rules cannot simply return". ToS 8.2 forbids coming
  back to get round a pause.
- **One email at the end:** yes, that is what the stores ask, also months later.

## 32. A host's earnings wait until she collects them, with no end date

- **Does the law on unclaimed property apply?** Yes, in the United States. See section 2:
  three to five years without a sign of life from the owner, the state of her last known
  address first, a letter to her before the money goes, a yearly report. For hosts abroad most
  countries have no such duty for a foreign company; the state where the company is formed
  then claims it (Delaware is known for this).
- **What counts as the host "touching" the money?** Most states count any sign that she knows
  of it: signing in, a call, a collection, an email from her. **Changed:** HA 7.7 says so.
  **The app needs** one date for each host, "last active", that outlives the sign-in records.
- **Holding other people's money.** This is the point I would change. The agent-of-the-payee
  rule (section 11) fits a platform that takes payment and passes it on. Money kept for years
  at the owner's wish looks like keeping money for people, which is what licences are for.
  The money sits at Stripe and not in an account of Connect's own, and that helps much. Stripe
  itself limits how long money may sit in a host's own Stripe balance (two years in the United
  States, 90 days in most other countries); no limit was found for money in the platform's
  balance, which is where Connect keeps it. **Ask Stripe in writing.** The safer design is
  either to send each share to the host's Stripe account by itself once it is ready, or to
  send it by itself after 12 months as the app did until 30 November. **Changed:** HA 7.7 now
  lets Connect send earnings sooner "where the law, Stripe or a bank requires it", so that
  either design can be switched on without a new agreement.
- **Is 7.7 right as drafted?** Yes, with those two additions.
- **Should a host be reminded?** The law expects one letter before money goes to the state.
  A yearly email "you have money waiting" is cheap, restarts nothing by itself, and shows
  good faith. **The app should** send it.

## 33. A word filter that stops some messages

- **Is the new sentence right?** Yes: ToS 7a.4 describes the filter and says that nothing
  else is scanned. For the UK and the EU the ground is the legitimate interest in keeping
  people safe; **changed:** PP 3 has the line in its table, and lists the filter among the
  steps taken without a person.
- **Does filtering make Connect more responsible for what it lets through?** No. In the
  United States the law protects a service that filters in good faith and one that does not
  alike (47 U.S.C. § 230(c)(1) and (c)(2)); filtering some things is no promise to filter
  all. **Changed:** ToS 7a.6 says that the filter is no promise that a message is harmless,
  and ToS 16.2 lists the word check among the tools that may fail.
- **Someone else's software (MIT licence):** keep the licence text with the code. Nothing
  more is owed.
- **Must the rules say that a message with certain words is not sent?** Yes, once, and ToS
  7a.4 does.

## 34. Stand-in hosts: someone else takes a creator's calls

**Part 1: the report, the money, the pause**

- **May Connect hold back a host's pay on one customer's word, and let it go when no person
  looked in time?** Yes, once the agreement says so, and now it does. **Changed:** HA 7.4
  lists the report among the reasons to hold money, HA 8.3 says that a person decides and that
  if Connect cannot tell, the customer is not charged and the host is not paid, and PT 8.6
  tells the customer the same. It is one call's pay, and the other way round (charging a fan
  for a call the star never took) is the worse mistake.
- **What must the host be told, and when?** That Connect is looking into the call, at the
  latest when money is held (HA 7.4 promises to tell her of a hold "unless the law forbids
  it"). She need not be told who or why before the decision. After a decision against her she
  must get the reason and a way to answer: HA 17.4 and 17.6.
- **Should the booking words name this exception?** No. It only lowers what the customer pays.
  PT 8.6 has it.
- **One reason treated differently from "Pretending to be someone else":** not a problem. One
  is about who was on a paid call, the other about what a page says.
- **A pause at two reports, by the app alone, with no warning.** Allowed, on the same footing
  as section 26, and for a host in the UK or the EU if the email gives the reason and the way
  to answer (the European platform rules allow acting at once where the reason is fraud or a
  risk to customers; HA 17.5). The email should say the rule, that a person looks if she
  writes, and where. **Changed:** ToS 9.3a and HA 17.2 name this pause.
- **A host cannot answer such a report with one of her own:** fair, and needed; otherwise the
  rule could be switched off by anyone it is aimed at.

**Part 2: the picture, the ID look, the tick**

- **One still picture sent to Connect.** The wording stands. Telling each person in the Terms
  that the other may send one is enough, and **changed:** ToS 7.2 and HA 4.8 now make it a
  consent in so many words. The laws that need everyone's consent are about recording what is
  said (California Penal Code § 632); a single picture without sound, sent only to the
  platform for a safety report, is far from their aim, and consent is given anyway.
- **The apps black out screenshots and the website cannot:** not a legal problem. The
  documents allow a picture; they do not promise the means.
- **Keeping a picture of a person who never agreed to that picture** (UK and EU): allowed on
  the ground of legitimate interests in safety, if it is kept short and seen by few, which it
  is. PP 3 and 4.2.
- **Thirty days after the report is closed:** defensible. Where a dispute or a police request
  is under way, it must be kept until that is over; the "keep this" switch of section 15
  should cover report pictures too. **If a picture shows something illegal:** staff must not
  pass it around; if it may show a child, it is reported and kept as section 3 says. **The app
  needs** the "remove and report" step for a report's picture.

  > **Note added on 3 December 2026, after the review (not part of it).** The same day the
  > founder changed this time to **6 months after the report is closed**
  > (`plans/80-report-picture-six-months.md`), because the customer's bank can still dispute
  > the call's payment for about four months and the picture shows what happened. The
  > sentence above judged 30 days. It does not judge 6 months, and "kept short" in the bullet
  > before it was written about 30 days too. Whether 6 months can be defended is a question
  > for the lawyer: `docs/for-the-lawyer.md`, section 43, point 18. The "keep this" switch
  > and the "remove and report" step named here are still not built.
- **Staff looking at a host's ID picture at Stripe.** The notice is enough. A person looking
  at a picture makes no measurement, so it is not "biometric" under the Illinois, Texas or
  Washington laws, nor special-category processing in the UK and the EU (the GDPR counts a
  photo as biometric only when it is processed by technical means to identify someone).
- **Hosts under the earlier notice:** the right rule. A host who never ticks keeps her page;
  staff simply cannot use that look for her.
- **Does Stripe's agreement allow the look?** Ask Stripe, in the same letter as the other
  questions. Nothing found forbids a platform's staff from viewing its own verification
  results in the dashboard.
- **The tick before the identity check.** It is enough to act on. **Changed:** HA 2.5 now
  says in bold that the host did the check herself and that a page whose check was done by a
  manager is not a page she may host on, with what was earned through it not earned under the
  agreement. That gives Connect the right to keep money back from a proven stand-in.
- **Two things staff do on their own judgment:** allowed, with the email afterwards. For a
  host in the UK or the EU the email must give the reason at the moment it takes effect (HA
  17.4), and "The ID check was done by someone else" falls under the exception to the 30
  days' notice (fraud; HA 17.5).

**Part 3: no person approves hosts**

- **"We decide whether to approve a page."** It promised a check that no longer happens.
  **Changed:** HA 2.1 and ToS 4.4 now say that the Service shows a page by itself once the two
  steps are passed, that nobody at Connect looks at it first, and that showing it is not
  approval. ToS 9.3 lists what Connect may still do afterwards.
- **An X account, and "(account confirmed)".** **Changed:** HA 2.1 names X, and ToS 4.5 says
  what "account confirmed" means and no more: the person who holds this Connect sign-in
  controlled that account when it was proven.
- **Does the phrase tell a customer more than Connect knows?** With ToS 4.5 and 16.2 (now in
  capitals: no promise "that the person on a call is the person named or pictured on a page or
  in a social account shown there"), no. **Worth adding in the app:** a few words beside the
  heading or at the booking step, "Connect confirms that this host controls this account, not
  who is on the call. Report it if someone else takes your call."
- **A rename without anyone's yes:** enough, with HA 2.4 (she answers for it being true) and
  the report.
- **Using "YouTube", "Instagram", "TikTok" and "X" as plain words.** Allowed: naming a
  service to say truthfully which account is meant is fair use of a name, as long as no logo
  is used and nothing suggests the network stands behind the host or Connect. ToS 4.5 says
  that. One thing the networks themselves require: because a YouTube channel's description is
  read through Google's programming interface, Connect's terms must say that users agree to
  the YouTube Terms of Service, and the privacy policy must point to Google's. **Changed:** ToS
  4.5 and PP 2.3.
- **Earlier reports shown to the person who decides.** **Changed:** ToS 9.1 and PP 4.2 now say
  that reports are kept and that earlier reports by or about the same people are looked at.

**Part 4: the face check**

- **Is the tick a valid written release?** Yes. In Illinois an electronic signature has
  counted as a written release since August 2024 (740 ILCS 14/10). The notice has what that
  law asks: what is collected, why, for how long. Texas and Washington ask for notice and
  consent, which it gives. In the EU and the UK it is explicit consent, valid because a host
  there can say no and still enter. Asking once for each version of the notice is enough.
- **The rule for destroying face data:** enough, with the Texas time added (ICN 5).
- **The two blanks.** A setting in Connect's Amazon account makes the sentence true; keep a
  dated picture of the setting. Amazon's period for deleting what it needed must be read from
  Amazon's own papers and written in before the notice is published.
- **What a "no" may cost outside the EU and the UK.** A service may be made to depend on this
  consent where the check is needed for the service itself, and it is tied to one open report.
  Illinois, Texas and Washington do not forbid that.
- **Which countries get the "no and still enter" rule.** Add Liechtenstein, Norway and
  Iceland (the GDPR applies there) and Switzerland (its law is close enough that the careful
  course is the same). **The app needs** that change; the notices say "European Union or the
  United Kingdom" and will need the wider list in their next version.
- **A host in the EU or the UK can say no at every call:** that is what the law asks; consent
  must be as easy to take back as to give.
- **Taking consent back by email:** acceptable for something asked this rarely.
- **Kept out of a call on a machine's answer.** Three tries, staff told, nothing paused, a
  person looks on request: that is enough of a person in the loop, and the cost is one call.
  **Changed:** ToS 7.6 says that Connect may cancel a call or keep someone out of it, HA 2.7
  says a call she cannot enter is treated as one she did not come to, and HA 18.5 has her
  accept the risk of a failed check.
- **A host who cannot do a face check.** Offer the same sentence as for the identity check:
  write to us first, and a person compares by eye. United States disability law would expect
  it. **The app should** allow staff to switch the machine check off for one host.
- **Sending the picture from Stripe to Amazon.** Connect's own notice and tick are what cover
  it, not Stripe's screen. Whether Stripe's terms for its identity product allow fetching the
  picture for a second comparison must be asked of Stripe; if not, Connect takes its own
  reference picture once, with the same notice.
- **Amazon as a service provider.** Amazon's data processing terms apply by themselves to
  every account; its service terms put notice and consent on Connect, which the notice gives.
  For hosts in the EU or the UK choose a European region.
- **What the host is told when the report opens:** not a problem for the customer; nothing
  names him or the call.
- **The line "by eye":** acceptable; it records what was done, not a fault.

## 35. Small points from the walk of the phone apps

- **"Sign in":** the new versions say "sign in" everywhere.
- **A follow refused across a block.** Acceptable. Nobody has a right not to guess. ToS 9.2
  now says only that the other person is not told of a block.
- **Amounts written with a mark at every thousand:** no new version is needed; the amount is
  the same.
- **The tick box for a kept time says "if my request is accepted".** It should get its own
  sentence, "when I book this time". Until then the general one still covers it, because the
  Terms (5.1) say that booking a kept time fixes the call.
- **The new block sentences:** they say nothing a block does not do.

## 36. A card typed in again is kept until the call is over

- **Is the first tick enough for a second card?** Yes, with the point beside the form. The
  customer's own act of typing the card under that sentence is the agreement.
- **Does the point need a version of its own?** No; it describes the same permission.
- **Do the Payment Terms say it clearly enough?** **Changed:** PT 2.2 now says that a card put
  in later for the same call is kept and used in the same way, and that a card saved for a
  call is used for nothing else.
- **The Privacy Policy:** no sentence is needed; the card is kept by Stripe, which PP 4.3 says.

## 37. Projects are switched off, and the agreements still describe them

- **May the agreements describe a feature that is switched off?** Yes, if they say that it may
  not be offered. **Changed:** ToS 4.9, the head of PT 11 and the head of HA 11 say that
  projects, the diary, contributions and tips are offered only where Connect has switched them
  on, not in the phone apps, and may be switched off.
- **If projects are switched on again:** the earlier acceptance is enough for the terms. Each
  contribution has its own tick with its own words at the moment of paying, which is what
  counts.
- **The yearly statement:** acceptable.

## 38. A host's link shows as a card

- **Must the documents say that other companies keep a copy of the card?** Yes, in a
  sentence. **Changed:** ToS 10.3, HA 13.1 and PP 4.1. The basis is the permission she gives
  in HA 13.1 to show her name and photo "to people looking for a host"; that anyone with the
  link can post it changes nothing, since the page is public.
- **A photo removed by Connect.** No notice is owed to anyone. Where the photo was removed
  because it was illegal, asking the large networks to refresh their copy is good practice
  and, for an intimate picture, part of the "reasonable efforts" the 48-hour law asks.
- **An old price on an old card:** not a misleading price, because the price before paying
  is always the real one and no one pays on the card. HA 13.1 warns the host.
- **"Book a video call with Maya." for a host who takes no calls:** acceptable.
- **Networks' names in the picture:** the same answer as section 34: plain words, no logo.

## 39. Counting visits to a host's page

1. **The reworded sentence** is right. It need not name the phone's details; "your browser's
   name" could read "your browser's or app's name". Small; next version.
2. **A cookie banner:** still not needed. Nothing is stored on, or read from, the device (UK
   PECR, regulation 6; EU ePrivacy Directive, Article 5(3)).
3. **The internet address for a moment:** allowed without consent on the ground of
   legitimate interests; one day for the mark is short and defensible.
4. **"1 visit" pointing to a person:** only if the host knows she sent her link to one
   person, and then she learns only that it was opened. No change needed.
5. **The stores' forms:** it is not "tracking" in their sense (nothing is linked across other
   companies' apps or sites). Whether it must be listed as "collected" turns on the stores'
   own wording; data used for a moment and not kept is usually outside. Answer the forms from
   the privacy policy.
6. **Per-link bookings later:** if it is done on the server with the link's own mark and no
   cookie, it stays outside consent. With a cookie it needs consent in the UK and the EU.
7. **Should the Host Agreement say the numbers are estimates?** Yes. **Changed:** HA 12.3.
8. **The day's secret:** the built way is fine.
9. **Totals with no end date:** fine; they name nobody. Keep the switch off until the
   privacy policy is published.

## 40. The booking page folds most of its points

1. **Is folding enough?** For most points, yes: terms one tap away, on the same page and above
   the tick, count as shown (the same rule as a link beside a button). **But one folded point
   should stay in view: what "End call now" costs the customer.** It is the most surprising
   charge in the whole app, a charge for time not used, and its strength in a dispute rests on
   the customer having been plainly told (section 25). California's law on unfair surprise and
   the UK's test of "prominent" terms both look at whether the costly term was put in front of
   the person. Bring that one line back into view, also for a kept time. Opening "Full
   details" need not be forced.
2. **The version kept with each tick:** a change of layout that hides or shows a point should
   count as a new version of the screen. Keep a dated picture of the page for each layout.
3. **"Refunded in full":** safe. It describes what happened and promises nothing.

## 41. The time zone read from the browser or the phone

- **Changed:** PP 2.1 now says that the time zone is read from the browser or phone at
  sign-up and can be seen and changed on the account page. No consent is needed for it.

## 42. A hidden member in every call, and a refund the app decides by itself

The planner's interim decisions were right. The proposed wording is now in PP 2.2 and 3, ToS
7.3, PT 9.3 and HA 2.6 and 8.3.

1. **Is the hidden member lawful, and what must people be told?** Lawful. The federal wiretap
   law and California's (Penal Code §§ 631 and 632) protect the contents of a conversation,
   and the member receives none. California's rule on devices that record who is connected to
   whom (§ 638.51) lets a service act with its user's consent. So people are told in three
   places, and agree by joining a call: PP 2.2, ToS 7.3, and the line before each call. Keep
   all three.
2. **Can the sentence be said as it stands?** Say what Connect does, not what can never
   happen: "set up so that the video service sends it no sound and no picture of your call".
   That is the wording used. The line before a call ("No sound or picture of your call is sent
   to Connect") is true while the set-up works; the five seconds of empty filler are not sound
   of the call.
3. **A second copy of the grades:** no new consent. PP 3 names the contract as the ground.
4. **A decision about a host's earnings by the app alone.** New words were needed and are in:
   HA 8.3 and PT 9.3. The way to object ("write within 14 days, a person answers within 30")
   meets the UK and EU rules.
5. **The video service's grade as the proof.** Safe enough, since a person reviews on request
   and Connect then pays from its own money if the record was wrong. HA 8.3 and PT 9.3 say
   that the record as received is what counts, **and now also** that a measurement can be
   wrong and is not promised to be right.
6. **A host with weak internet.** One rule for everybody about one call is not unfair
   treatment. HA 2.6 warns that a good connection is her part.
7. **People who signed up before the new versions:** they are asked to accept the new Terms at
   their next visit, which is consent. The line before a call stays in any case.
8. **The European secrecy-of-communications rules.** If the grades are "traffic data" there,
   using them to work out what a call costs is the billing use those rules allow. Not checked
   at the source; it matters only once customers there are let in.
9. **A written risk assessment** is needed in the UK and the EU before real calls there (the
   app measures every call and decides about money by machine). Not for a launch in the
   United States alone.
10. **14 days and 30 days:** acceptable. The review may end with "the record stands" when the
    host only says his connection felt fine, as long as a person really looked.
11. **The European platform rule** asks for the reason (given in the notice) and for the terms
    to describe it (HA 8.3). Nothing more for a company this small.
12. **An email address as the way to contest:** enough. **The app should** put the 14 and 30
    days into the host's notice itself; the documents now have them.
13. **Maria offered the same way with no time limit:** right.
14. **The record kept one year:** **changed,** PP 7 has the row.
15. **Asking right after "End call now":** in PT 9.1.
16. **The agreements' words:** changed. The switch may be "On" once these versions are
    published, not before.
17. **The sentence before a customer sends a request:** right, and enough as notice.
18. **"May measure":** enough. It is true in every state of the switch, which is what a notice
    must be.

---

# What the founder must do (no document can do these)

Most important first.

1. **Form the company** and move every account into its name (section 9).
2. **Write to Stripe** and get a written answer on: what Connect is; holding hosts' earnings
   until they collect, with no end date; the fee added to tips; staff looking at ID pictures in
   the dashboard; fetching the ID picture for the face check; reversing transfers in every
   country hosts are in; the higher top price.
3. **Choose where to open.** My advice: hosts and customers in the United States first.
4. **Decide the two money designs** under "Choices for the founder": the tip fee, and earnings
   that wait with no end date.
5. **Fill the blanks and publish.** The company's name and address, the four email addresses,
   the state, the arbitration provider, the periods still in brackets, Stripe's and Amazon's
   keeping times. Then the versions stop being drafts.
6. **Register:** a copyright agent with the US Copyright Office; a reporting account with
   NCMEC; the arbitration clause with the provider chosen (the two large ones ask companies to
   register consumer clauses first).
7. **Make the code repository private.**
8. **Sign data agreements** with every outside company (section 12), and switch on Amazon's
   opt-out from using content to improve its services.
9. **Fill in the stores' privacy forms** from the Privacy Policy, and give Google Play the
   child-safety contact it asks of apps where people meet.
10. **Have a licensed lawyer read this file and the seven documents once** before real money
    moves. With the law named for each point, that is a short job.
11. **Insurance** once the company exists (section 9).
12. **With an accountant:** tax forms for hosts, VAT on the fee, the yearly unclaimed-property
    look.
13. **A one-page plan for a data leak,** and a real support address that a person reads daily.
14. **Before the UK or the EU:** the risk assessments, the two representatives, the EU contact
    point, age checks that are more than a tick (section 6).
15. **Think again about the name "Connect"** before money is spent on it (section 9).

# What the app needs, for the agreements to be true or to hold

Most important first. Nothing here was built in this change, except the first line.

1. **Done in this change:** the sign-up sentence names the button, and its links are blue.
2. **Bring one line back into view on the booking page:** what "End call now" costs (section 40).
3. **A customer's own account deletion counts as their own cancellation** (section 2), before
   the delete switch goes on.
4. **A "last active" date for each host** that outlives sign-in records (section 32), and a
   yearly "you have money waiting" email.
5. **A "keep this, there is a case" switch** for refund texts, report pictures and emails that
   are legal notices (sections 15 and 19).
6. **The footer needs a link "Consumer Health Data"** to section 6a of the Identity Check
   Notice (section 12).
7. **Refuse sign-up from sanctioned places** (section 6).
8. **Membership invitations and follower emails need a postal address and a stop link**
   (sections 5 and 15).
9. **"Reported" needs the receipt number;** the child-safety tool on profile photos; a
   "remove and report" step for a report's picture (sections 15 and 34).
10. **A refund request on a call that was also reported goes to Connect too** (section 25).
11. **Lower the ceiling for one contribution and one tip** (section 15).
12. **The face check's "say no and still enter" rule** also for Iceland, Liechtenstein, Norway
    and Switzerland; a way for staff to switch the machine check off for one host (section 34).
13. **Record the yes to picture checking on the server** (section 4).
14. **The suspension email to a host must carry the reason** (section 10; to be checked).
15. **The front page says no more than "Every host passes an ID check"** (section 10), and a
    few words beside the heading with a creator's account (section 34).
16. **At least three days between the email and the next charge** when a monthly contribution
    carries on after a pause (section 27); a yearly reminder for monthly contributions.
17. **The 14 and 30 days in the host's notice** of a refund decided by the app (section 42).
18. **Small:** "do not email this address" kept as a scrambled mark (section 31); the membership
    agreement's sentence about a lowered price (section 27); a sentence of its own for a kept
    time (section 35); a way for staff to switch personal suggestions off for one person
    (section 4); urgent marking for reports of sexual pressure (section 15); a time used after
    a "Cancel within 14 days" press not charged (section 23).
19. **For the UK and the EU only:** a tick for a call inside 14 days, and a tick of its own for
    "start my membership today" (sections 11 and 23); and a person, not the app, decides before
    a host there is paused or loses a call's pay (from Astra's review, last section).

# Choices for the founder

Where a careful lawyer could go either way, and the documents were written so that either way
can be taken without a new version.

1. **The fee on a tip.** As built: the customer pays the fee on top. Safest: the customer
   chooses one amount and the fee comes out of it, or Connect pays the fee. Middle way: keep it
   as built in the United States, switch tips off where the fee is forbidden. The documents
   allow all three (PT 11.5, HA 6.3). My advice: start with tips off, decide, then switch on.
2. **Earnings that wait with no end date.** As built: they wait until the host collects.
   Safer: send each share to the host's Stripe account by itself once it is ready, or after 12
   months. The documents allow both (HA 7.7). My advice: ask Stripe first; if Stripe is easy
   with it, keep it and build the yearly reminder.
3. **A tick box for the general terms.** As decided: a sentence beside the button. Stronger: a
   tick. The sentence is now as strong as a sentence can be. My advice: keep it, and add the
   tick only if the company grows into a target for group lawsuits.
4. **Keeping a deleted person's name for 120 days** where they had a recent paid call, so that
   a bank dispute can still be answered and a debt still told (sections 30 and 31). As
   decided: Connect carries the loss. My advice: keep it for the 120 days.
5. **The United Kingdom and Europe at launch.** As built: hosts in 33 countries. My advice: the
   United States first.
6. **What is switched on at launch.** As decided: the hidden member that measures the
   connection is on by default, and the app refunds by itself. Astra's advice is to keep the
   hidden member, the automatic refund, the machine face check, visit counting and tips all
   switched off until each has its paper (Stripe's yes, the notice at the moment of joining a
   call, the lawyer's look). My advice: in the United States keep the hidden member and the
   automatic refund on, because both are told before every call and the refund can only help
   the customer; keep the machine face check, visit counting and tips off until their paper is
   there. For the UK and the EU, Astra is right on all five.

# What I chose where a reasonable lawyer could have gone the other way

- **Arbitration with a class waiver was kept,** with the opt-out, the court for small claims,
  and groups of claims heard in stages. Some lawyers now drop arbitration because thousands of
  claims filed at once can cost more in fees than a court case. I kept it because Connect is
  small and the staged rule has a way out to court after 180 days, which is what made a
  similar rule fail in Heckman v. Live Nation (9th Cir. 2024) where it was missing. New: a
  decision in one person's case binds nobody else, a notice of dispute must be signed by the
  person, and a court decides whether the group rules are valid.
- **The cap on what Connect can owe stays at "the greater of 12 months' fees or $100",** with
  gross negligence now outside it. A higher floor would be safer against a finding of
  unfairness; a lower one protects more if it holds.
- **The numbers of the automatic pauses are not published.** The rule is described; the
  numbers are not. European rules ask for "meaningful information about the logic", which a
  description gives.
- **Section 22 gives UK and EU consumers their rights in so many words** and takes them out
  of arbitration. Fighting those rights would lose, and could take the rest of the terms down
  with it.
- **A customer who lives in California keeps California law and a California forum** for a
  claim that arose there (ToS 21.4), because California's Civil Code § 1799.208, for contracts
  made from 2025, makes the opposite clause unenforceable against consumers.
- **Calls stay outside the 14-day right** in the UK and the EU, as a leisure service for a set
  date, with a fallback if a court disagrees.
- **Nothing in any document promises that Connect will act.** Where a kinder document would
  say "we will review every report within 24 hours", these say what is done and that it is not
  a promise. That is the lesson of the cases on platforms' own promises.

# New points this review raised (also added to `docs/for-the-lawyer.md`, section 43)

1. The sign-up sentence and the look of its links (section 1): is the new design enough
   without a tick box?
2. California's Civil Code § 1799.208 and the choice of law and court (ToS 21.4).
3. A consumer-health-data policy for Washington and Nevada, and its own link (ICN 6a).
4. The terms Apple requires of every app (ToS 13a), and Google Play's child-safety standard.
5. YouTube's rule that an app reading a channel through Google's interface binds its users to
   the YouTube Terms of Service (ToS 4.5, PP 2.3).
6. The UK Online Safety Act's sentence about suing for breach of contract (ToS 22.11).
7. "What a booking buys" as the answer to the penalty rule (PT 1.5).
8. What legal paper the authorities need for messages (CP 7).
9. New Jersey's law on consumer contracts (ToS 25.12).
10. The public code repository (section 12).

# The law this review rests on

**How a person is bound by terms online.** Berman v. Freedom Financial Network, 30 F.4th 849
(9th Cir. 2022). Chabolla v. ClassPass, 129 F.4th 1147 (9th Cir. 2025). Godun v. JustAnswer
(9th Cir. 2025). Meyer v. Uber Technologies, 868 F.3d 66 (2d Cir. 2017). Douglas v. US
District Court, 495 F.3d 1062 (9th Cir. 2007). Sifuentes v. Dropbox (N.D. Cal. 2022). E-SIGN
Act, 15 U.S.C. § 7001.

**Arbitration.** Heckman v. Live Nation Entertainment, 120 F.4th 670 (9th Cir. 2024).
Hohenshelt v. Superior Court (Cal. 2025). Tompkins v. 23andMe, 840 F.3d 1016 (9th Cir. 2016).
California Civil Code § 1799.208. The federal law that keeps claims of sexual assault and
harassment out of forced arbitration, 9 U.S.C. §§ 401 and 402.

**A platform's protection, and its own promises.** 47 U.S.C. § 230. Barnes v. Yahoo, 570 F.3d
1096 (9th Cir. 2009). Calise v. Meta Platforms, 103 F.4th 732 (9th Cir. 2024). Estate of Bride
v. Yolo Technologies, 112 F.4th 1168 (9th Cir. 2024). Doe v. Grindr (9th Cir. 2025). Doe v.
Internet Brands, 824 F.3d 846 (9th Cir. 2016). A.M. v. Omegle (D. Or. 2022). Does v. Reddit,
51 F.4th 1137 (9th Cir. 2022).

**Children and intimate pictures.** 18 U.S.C. § 2258A and the REPORT Act (2024). COPPA, 15
U.S.C. § 6501 and 16 C.F.R. Part 312. The Take It Down Act (2025).

**Messages and calls.** Stored Communications Act, 18 U.S.C. §§ 2701 to 2703. California Penal
Code §§ 631, 632 and 638.51, and SB 690 (2026; not checked at the source).

**Money.** California Financial Code § 2010(l) (agent of the payee). California Civil Code §
1671 (penalties) and § 1749.5 (gift certificates). California Business and Professions Code §
17600 and following, with AB 2863 (automatic renewal). ROSCA, 15 U.S.C. § 8403. Custom
Communications v. FTC (8th Cir. 2025). California's unclaimed property law, Code of Civil
Procedure § 1500 and following; Texas v. New Jersey, 379 U.S. 674 (1965). The card companies'
rules on added fees; the UK Consumer Rights (Payment Surcharges) Regulations 2012.

**Face data.** Illinois Biometric Information Privacy Act, 740 ILCS 14, as changed in August
2024. Texas Business and Commerce Code § 503.001. Washington's My Health My Data Act, RCW
19.373.

**Hosts as independent.** California Labor Code § 2775; Dynamex v. Superior Court, 4 Cal. 5th
903 (2018). Uber v. Aslam, UK Supreme Court (2021).

**The United Kingdom and the European Union.** Consumer Rights Act 2015. Consumer Contracts
Regulations 2013. Cavendish v. Makdessi and ParkingEye v. Beavis, UK Supreme Court (2015).
Online Safety Act 2023, section 72. Data (Use and Access) Act 2025. Digital Markets,
Competition and Consumers Act 2024. PECR 2003. GDPR, Articles 6, 15, 17, 21, 22, 27 and 28.
Digital Services Act, Articles 8, 11 to 17, 19 and 27. Platform-to-Business Regulation
2019/1150, Articles 4, 5, 7, 11 and 12. Directive 93/13 on unfair terms. Wathelet, Court of
Justice of the EU, C-149/15 (2016).

**Other.** FTC rule on reviews, 16 C.F.R. Part 465. CAN-SPAM, 15 U.S.C. § 7704. Copyright: 17
U.S.C. § 512; Thaler v. Perlmutter (D.C. Cir. 2025). New Jersey's Truth-in-Consumer Contract,
Warranty and Notice Act. Apple's minimum terms for an app's licence; Google Play's child
safety standards; YouTube's rules for developers.

---

# What was taken from Astra's review, and why

Astra (GPT 6.2 Astra, effort high) did the same job on its own, from the same code and the same
file of questions, without seeing this review. Its answers are kept whole in
`docs/legal/astra-review-2026-12-03.md`. Its eight documents are not kept: what was better in
them is now in the versions of 3 December 2026. The founder asked the builder to decide what to
take. This is that decision.

**Where the two agree.** On everything that matters most: form the company first; get Stripe's
written yes; the sign-up sentence can stay without a tick box if the screen is done well;
earnings that wait with no end date are the largest money risk; the fee on a tip cannot stay
as built everywhere; nothing in a document may promise that Connect will act; the United
Kingdom and the European Union need far more than the United States; the documents stay
drafts. Two reviews that did not see each other reaching the same list is the best check
there is short of a licensed lawyer.

## Taken into the documents

1. **A time a host keeps or proposes** (ToS 5.5, PT 3.1). My versions told the host about it and
   forgot the customer. Now the customer's side says it too: the host has said yes in advance,
   booking fixes the call at once, and a proposed time ends the old request at no charge.
2. **The "you do not rely on us" clause keeps fraud and the booking page out** (ToS 16.4). A
   clause that tries to cover a company's own fraud can be struck out as a whole (California
   Civil Code § 1668; New England Country Foods v. VanLaw, Cal. 2025). Saying in so many words
   what it does not cover makes the rest more likely to hold.
3. **A way to court when the arbitration provider will not run a case or Connect does not pay
   its fees in time** (ToS 20.8). California law gives that way out anyway; saying it supports
   the fairness of the whole section.
4. **The refund the app decides by itself** (PT 9.3): the record must hold both grades for nine
   tenths of the time together (the code's own rule, which my text had left out), the app
   never refuses a refund by itself, and a customer is never charged again when a decision is
   corrected.
5. **A suspended host page ends memberships** (PT 10.10, HA 10.7, HA 17.3). A mistake of mine,
   found by comparing: I had dropped it while rewriting "paused or closed".
6. **A monthly contribution after a pause** (PT 11.7): said as the app does it (an email when
   the pause is lifted, then the usual three days on hold before money is taken).
7. **"Never ask for, save or send such a picture, not even as proof"** (CR rule 2, CP 5). A
   well-meaning person who forwards a sexual picture of a child commits a crime and makes
   Connect hold it.
8. **Intimate pictures:** "reasonable efforts to find and remove identical copies that we know
   of", which is what the Take It Down Act asks, in place of my wider "copies that we can find"
   (CP 5). And the sentence on standard technical measures that the copyright safe harbour
   expects (CP 4), and the reasons given with a removal in the EU (CP 6).
9. **A new version of the Face Check Notice.** The written agreement now also names that
   Connect fetches the picture from Stripe and gives it to Amazon, which is a "disclosure" the
   Illinois law wants agreed to in writing; it says that both pictures pass through Connect's
   server for a moment; and it says whom to write to when a disability or a technical problem
   keeps a host from doing the check.

## Taken into this review

Points of law Astra raised that my review did not have. They are given as Astra gives them;
I did not check them at the source.

1. **The EU's Platform Work Directive (2024/2831),** which EU countries had to bring into
   their law by 2 December 2026. Where it applies to hosts, a person and not a program must
   decide to restrict or pause an account or to refuse pay, and written reasons are owed in
   two weeks. If it applies, the automatic pauses and the automatic refund could not run for
   hosts in the EU as built. It is one more reason for the United States first.
2. **The federal rule beside the state rule on handling other people's money:** the payment
   processor exemption (31 C.F.R. § 1010.100(ff)(5)(ii)(B); FinCEN ruling FIN-2014-R009). My
   review named the California "agent of the payee" rule only.
3. **Stripe's own limits.** Stripe's time limits for money that waits (two years in the United
   States, 90 days in most other countries) are about money already in the host's Stripe
   account, not money Connect has not sent yet. And Stripe's terms for its identity service
   limit what may be done with the picture, so fetching it for the face check needs Stripe's
   written yes. Both are now part of the letter to Stripe (founder's list, point 2).
4. **California's SB 690,** which limits lawsuits about website tracking tools, takes effect
   on 1 January 2027 and not before, and does not touch the rules on listening in.
5. **More cases on sign-up screens:** Keebaugh v. Warner Bros. (9th Cir. 2024), where a notice
   on the start screen held; Sellers v. JustAnswer (Cal. Ct. App. 2021), where a surprise
   subscription did not.
6. **The Consumer Review Fairness Act (2016):** a term that stops honest reviews is void. ToS
   4.8 already says nothing stops an honest opinion.
7. **McGill v. Citibank (Cal. 2017):** a person cannot be made to give up asking a court for an
   order that protects the public. ToS 20.6 already sends such a request to court.
8. **The European Accessibility Act (2019/882),** in force for online shops since June 2025,
   with an exemption for very small companies to be checked.
9. **Listening-in laws in Washington, Pennsylvania and Massachusetts** for the hidden member,
   beside California's. Astra's advice: both people agree at the moment they join, in words
   that name the hidden member. The app's line before a call says that Connect "may measure"
   the connection; it does not name the hidden member. A point for the lawyer (section 43).
10. **Paid membership time that expires** may fall under the rules for gift cards (Regulation
    E, 12 C.F.R. § 1005.20) in some readings. My review named California's gift certificate
    law only.
11. **California's courts do not enforce a promise, made before any dispute, to give up a
    jury** (Grafton Partners v. Superior Court, Cal. 2005). ToS 21.2 gives up the jury only "to
    the fullest extent the law allows", so it stands elsewhere and falls away there.

Astra's review also ends with its own lists of the founder's work and of changes to the app.
They match mine in substance. Where they go further (a server-side list of allowed countries;
an urgent queue for staff; a record of what each version of each screen showed), they are
worth reading before the app work is planned.

## Not taken, and why

The founder asked for the most protection. Where Astra's version was kinder to users than the
law requires, mine was kept. Each of these is the founder's to overrule.

1. **Many claims at once.** Astra hands them to the arbitration provider's own rules and adds
   nothing. Mine hears them in groups of 20 with a way out to court after 180 days. Astra's is
   safer against a finding of unfairness; mine protects against the tactic the clause exists
   for (thousands of filings at once, each with a fee). Kept mine, with point 3 above added.
2. **The numbers of the automatic pauses.** Astra prints them in the Terms (five reporters in
   90 days, an average of 2.0 from eleven people). Mine describes the rules without numbers.
   Printed numbers tell five friends how to take a host down, and every change of a number
   would need a new version that everyone accepts again.
3. **The 14-day right for a booked call in the UK and the EU.** Astra gives it. Mine treats a
   call as a leisure service for a set date, with a fallback if a court disagrees. Astra's
   doubt is fair (advice or coaching is not always "leisure"). It stays a founder's choice.
4. **Softer wording** in a few places: records that "either side may use" in place of records
   that decide unless shown wrong; "you may question a charge with your bank" in place of
   "tell us first"; no 60 days to raise a wrong charge. Kept mine.
5. **Blanks for how long records are kept.** Astra leaves most periods as blanks "to be
   verified". Mine proposes a period for each, marked as a proposal. A policy with blanks
   cannot be published; a proposal can be corrected.
6. **Switching five features off before launch.** See "Choices for the founder", point 6.

**One thing neither review can give:** a licensed lawyer's signature. Both say so.

