# Group 8: the core protection clauses, tested against today's law and the market

Written on 23 December 2026 by a research helper acting as the lawyer. Not a licensed lawyer's
advice. Every law, case and company page named here was opened and read on that day, unless it
says "not checked at the source".

**What was read.** The newest Terms of Service (2026-12-17), Host Agreement (2026-12-21),
Payment Terms (2026-12-20) and Community Rules (2026-12-03), top to bottom; `docs/legal/README.md`;
the sign-up screens (`src/components/auth-forms.tsx`, `src/app/welcome/page.tsx`,
`src/lib/welcome.ts`). The current public terms of Airbnb (5 February 2026), Uber (4 November
2026), DoorDash (16 October 2026), Discord (in force 15 December 2026), Patreon (27 May 2026),
Cameo (7 May 2025) and Intro.

**The short result.** The documents are already at or above the market on most points. Nothing
in them reaches so far that a court would likely strike the whole arbitration section. Eight
things should change, in this order of weight:

1. The rule for many claims at once (20.8) has no way out **for us**. If a court strikes it, or
   a law firm files 1,000 claims, every claim runs at once and each one costs us fees. The fix
   is two sentences (C3).
2. The one-year time limit is void in Florida and too short in Texas, and a 2025 appeals
   decision struck a one-year limit in California. Ours is better built than that one, but it
   needs two sentences (C3).
3. A California law lets us set, in the agreement, how many days we have to pay an arbitration
   fee. We do not use it. Without it one late payment can lose us arbitration (C3).
4. Apple requires a telephone number and "Apple-branded" wording in the app's terms. Ours has
   neither (C12).
5. Three sentences in the Community Rules promise safety. A platform is protected for what its
   users do, not for its own promises (C10).
6. Stripe requires that our agreement with hosts says what we may do in their Stripe account
   and that we may share their details with Stripe. Ours says it only in pieces (C11).
7. The carve-out for injury caused by our negligence is given to everyone, although only some
   places require it (C4). This is the one place where "strictest" and "safest" pull apart.
8. Small gaps the best agreements fill: an offer-of-settlement rule, a ban on AI training, the
   word "merchantability", the exact words of California's section 1542 (C3, C5, C6, C12).

---

## C1. How the contract is formed (the sentence beside the button)

**The question.** Would the sign-up screen, as built, pass the newest federal appeals decisions
on agreeing to terms online?

**The answer.** Yes. The screen does the two things the courts ask: the notice is easy to see,
and the sentence tells the person which exact press means "I agree". No change to the
documents. Keep three habits, listed under "For the founder".

**The law.**

- The test (California law, which the Ninth Circuit applies and most courts follow): (1) the
  page gives reasonably conspicuous notice of the terms, and (2) the person does something that
  unambiguously shows agreement. Since 2025 step 2 needs an explicit sentence of the kind "By
  clicking X, you agree": *Godun v. JustAnswer* (9th Cir., 15 April 2025),
  <https://cdn.ca9.uscourts.gov/datastore/opinions/2025/04/15/24-2095.pdf>. In *Chabolla v.
  ClassPass* (9th Cir., 27 February 2025) "By signing up you agree" failed because the button
  said "Continue": <https://cdn.ca9.uscourts.gov/datastore/opinions/2025/02/27/23-15999.pdf>.
  Sure.
- *Godun* also says a court expects more attention from a person who makes an account with a
  full registration for a continuing relationship. That is our case.
- 2026 brought no new published rule, only unpublished decisions applying the same test. In
  *Perkins v. Rugs.com* (9th Cir., 28 October 2026, unpublished) a "Join Now" button near a
  terms link failed because nothing said that pressing it meant agreeing (read in a law firm's
  summary, not the opinion):
  <https://www.consumerfinancemonitor.com/2026/11/02/ninth-circuit-rejects-arbitration-in-rugs-com-case-a-reminder-that-browsewrap-agreements-do-not-establish-consumer-assent/>.
- Our screen: `By pressing "Create account" you agree to the` + three links, in the same size
  as the form's own labels, directly above the button "Create account"; links blue and
  underlined. A person who comes in with Google or Facebook gets the same on the welcome step
  with "Finish sign-up". The words match the button in each case. This passes.

**How others do it.** DoorDash and Cameo bind by "clicking a button" or by use alone, which is
weaker than ours. Uber uses a pop-up with a box to tick, which New York's highest court upheld
in *Wu v. Uber* (25 November 2024; read in summaries, not checked at the source). A tick box
is a little stronger; the founder decided against one, and the present design holds.

**Changes to the agreements.** None: Terms of Service 1.4 and 15.1 already cover this.

**Risk that stays.** The test is "fact-intensive": a judge looks at the real screen. A redesign
that moves the sentence, greys it, or changes the button's words without changing the sentence
would break it.

**For the founder.**

- Keep a dated picture of each sign-up and "accept the new terms" screen (website, iPhone,
  Android, light and dark) with every version. The company has to prove what the person saw.
- Never change a button's words without changing the sentence in the same change.
- Hosts tick a box for the Host Agreement. Keep that.

---

## C2. The right to change the terms

**The question.** Does our way of changing the terms hold, or does it make the contract
"illusory" (a promise one side can rewrite at will)?

**The answer.** It holds, and it is stronger than the market's. No change for the United
States. One small addition for the United Kingdom and Europe (it is in C9).

**The law.**

- A changed term binds only a person who was really told and then agreed. The company must
  prove the notice: *Jackson v. Amazon* (9th Cir., 19 April 2023),
  <https://cdn.ca9.uscourts.gov/datastore/opinions/2023/04/19/21-56107.pdf>. Sure.
- Terms that can be changed "at any time", "without notice", and that reach back to old
  disputes were counted as an extreme unfairness in *Heckman v. Live Nation* (9th Cir., 28
  October 2024), <https://cdn.ca9.uscourts.gov/datastore/opinions/2024/10/28/23-55770.pdf>.
  Sure.
- Ours: 30 days' notice by email and on the site (23.2); a new "yes" at the next sign-in with
  a sentence that names the button; a free way out (23.3); what was agreed before stays under
  the old version (23.3); a new version never applies to a dispute already raised (23.4); a
  change to the arbitration section can be refused (20.10). Each answers one of *Heckman*'s
  points.

**How others do it.** Airbnb: 30 days' notice, then continued use is acceptance. Discord and
Patreon: notice, then continued use. Uber: effective on posting. None asks for a new "yes" as
we do. <https://www.airbnb.com/help/article/2908>, <https://discord.com/terms>,
<https://www.patreon.com/policy/legal>

**Changes to the agreements.** None: Terms of Service 23 and 20.10, and Host Agreement 19.2,
already cover this.

**Risk that stays.** The fallback in 23.2 ("if for any reason you were not asked, then using
the Service ... counts as accepting") is the weak kind. It is harmless as a fallback, but do
not rely on it: the new "yes" is what binds.

---

## C3. Arbitration (Terms of Service 20, 21.2, 21.3)

**The question.** Does section 20 hold under the law of December 2026, is it as strong as the
market's best, and what happens if a part fails?

**The answer.** It holds. It has every carve-out the law requires. It is missing four things
that protect us: a way out for us when many claims come at once, our own deadline for paying
fees, an offer-of-settlement rule, and state exceptions to the one-year limit. The founder
should also know what arbitration costs (under "For the founder").

**The law.**

- **The many-claims rule.** *Heckman* struck a clause for four reasons: a few test cases bound
  everyone else, no right to evidence, a lopsided appeal, and the choice of arbitrator. It did
  not forbid deciding claims in stages. Ours avoids all four: 20.8 says each claim is decided
  on its own and binds nobody else. District courts since then have upheld staged clauses that
  pause the time limits and give relief from long waits, and doubted one that gave no relief
  from delay (*Burkhardt v. Extra Space*, E.D. Cal., 31 July 2025; *Rios v. HRB Digital*, N.D.
  Cal., 27 October 2025; both read in a summary, not checked at the source:
  <https://natlawreview.com/article/2025-mass-arbitration-year-review>). Ours pauses the time
  limits and lets a person go to court after 180 days. Fairly sure it holds.
- **The providers' own rules.** Both the AAA and NAM treat 25 or more similar claims with
  coordinated lawyers as a "mass" filing, the same number as ours. AAA Mass Arbitration
  Supplementary Rules (in force 15 January 2024):
  <https://www.adr.org/media/qo2htqu3/mass_arbitration_supplementary_rules.pdf>. NAM Mass
  Filing Supplemental Rules (revised 1 December 2026):
  <https://www.namadr.com/wp-content/uploads/2026/12/RULES-MASS-FILING-SUPPLEMENTAL-as-of-10.1.24-updated-12.1.26.pdf>.
  JAMS applies its mass rules only at 75 claims and only if the agreement names them:
  <https://www.jamsadr.com/mass-arbitration-procedures>. NAM lets the parties change its rules
  "subject to NAM's final review" but not its fees. The AAA's rules also let the parties agree
  their own process in writing, but the AAA reviews every consumer clause and may decline one,
  so whether it would run our stages as written is not settled until it has seen the clause.
- **Who pays, and late payment.** California: the business must pay each fee within 30 days of
  the due date or it loses the right to arbitrate. This survived the challenge under federal
  law, but the court softened it: a late payment that was an honest mistake can be excused.
  The same opinion points out that the parties may write **their own number of days** into the
  agreement: *Hohenshelt v. Superior Court* (Cal., 11 August 2025),
  <https://cases.justia.com/california/supreme-court/2025-s284498.pdf>. Sure. We do not use
  this.
- **Sexual assault and harassment.** The person may choose court; a class waiver cannot be
  enforced against such a claim; and a court, never the arbitrator, decides whether this
  applies, whatever the agreement says: 9 U.S.C. § 402,
  <https://www.law.cornell.edu/uscode/text/9/402>. Sure. Our 20.4 gives the choice. Our 20.3
  does not yet name this among the things a court decides.
- **Orders that protect the public (California).** A clause that blocks such an order in every
  forum is void: *McGill v. Citibank* (Cal., 6 April 2017),
  <https://www4.courts.ca.gov/opinions/archive/S224086.PDF>. Sure. Our 20.6 sends such a
  request to court after the arbitration, which is the accepted answer.
- **California's two new statutes.** Civil Code § 1670.15 (in force 1 January 2026): dispute
  terms may cover only the use, payment or provision of the service the agreement is about.
  Ours does (20.3: "relates to these Terms or the Service").
  <https://california.public.law/codes/civil_code_section_1670.15>. Civil Code § 1799.208
  (contracts from 1 January 2025): a consumer cannot be made to arbitrate a California claim
  outside California or under another state's law. Our 21.4 already says so.
  <https://california.public.law/codes/civil_code_section_1799.208>. Sure.
- **Jury and class waiver in court (21.2).** In California courts a jury waiver signed before
  any dispute is not enforceable: *Grafton Partners v. Superior Court* (Cal., 4 August 2005),
  <https://scocal.stanford.edu/opinion/grafton-partners-v-sup-ct-33572>. A waiver of rights
  under California's consumer law is void (Civil Code § 1751, quoted in *McGill*). Our 21.2
  says "to the fullest extent the law allows", so it gives way there and stands elsewhere.
- **The one-year limit (21.3).** Florida: any contract term that shortens the time to sue is
  void (Fla. Stat. § 95.03),
  <http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0000-0099/0095/Sections/0095.03.html>.
  Texas: a period shorter than two years is void (Civ. Prac. & Rem. Code § 16.070),
  <https://texas.public.law/statutes/tex._civ._practice_and_remedies_code_section_16.070>.
  California: a one-year limit was struck in *Ponkey v. LLR* (9th Cir., 30 October 2025,
  unpublished) for three reasons: it cut a three-year period to one, it bound only the weaker
  side, and it ran from the event and not from when the person knew:
  <https://cdn.ca9.uscourts.gov/datastore/memoranda/2025/10/30/24-5729.pdf>. Ours binds both
  sides and runs from when the person knew, so two of the three reasons are absent. New York
  generally allows a shorter period in writing (not checked at the source). Our words "to the
  extent the law allows" save it, but a void term in Texas falls back to four years where "two
  years" would have held.
- **If the class waiver fails.** 20.6 sends that one claim to court and keeps the rest. This is
  what DoorDash and Airbnb do. Right as it is.

**How others do it.**

- **Many claims.** Uber and Airbnb take mass claims out of arbitration altogether (Uber: 50
  claims by one law firm; Airbnb: 100). DoorDash: groups of 100, all at once. Discord (NAM):
  groups of 100, one at a time, then 90 days of mediation, then a right to leave arbitration;
  and if its mass rule fails, its whole arbitration agreement falls away. Ours has no such way
  out for us. <https://www.uber.com/legal/en/document/?name=general-terms-of-use&country=united-states&lang=en>,
  <https://help.doordash.com/legal/document?type=cx-terms-and-conditions&region=US&locale=en-US>,
  <https://discord.com/terms>
- **Fees.** Uber and DoorDash: the person pays no more than a court would charge; the company
  pays the rest. We pay everything for claims up to US $10,000, which is more than the market
  gives.
- **Offer of settlement.** Airbnb, Uber and DoorDash all have one: a side that refuses a
  written offer and then wins no more than the offer pays the costs from then on.
- **Talk first.** Uber, DoorDash and Discord: 60 days, a personal conference, time limits
  paused. Ours matches.
- **Time limit.** Discord has one year. Airbnb, Uber and DoorDash have none.

**Changes to the agreements.**

- Terms of Service, 20.3. Replace.
  Current: "The arbitrator, and not a court, decides whether a dispute must be arbitrated,
  except that a court decides whether the class-action waiver in 20.6 or the rules for many
  claims in 20.8 are valid, and whether the step in 20.2 was taken."
  New: "The arbitrator, and not a court, decides whether a dispute must be arbitrated, except
  that a court decides whether the class-action waiver in 20.6 or the rules for many claims in
  20.8 are valid, whether the step in 20.2 was taken, and whether a claim is one that the law
  does not allow to be sent to arbitration (20.4)."

- Terms of Service, 20.7. Replace.
  Current: "If your claim is for US $10,000 or less and is not frivolous, we pay the filing,
  administration and arbitrator fees that those rules would otherwise ask of you."
  New: "You never pay the provider more to start a claim than it would cost you to file the
  same claim in a court where you live; we pay the rest of what the provider's rules ask. Each
  of us has 45 days from the date of the provider's invoice to pay a fee or a cost that is ours
  to pay, or longer if the provider or the arbitrator allows it."

- Terms of Service, 20.7. Add after "As a court could, the arbitrator may order a side that
  brought a claim or a defence that was frivolous, or brought to harass, to pay the other
  side's reasonable costs and fees."
  New: "**An offer to settle.** At least 10 days before the hearing, either of us may make the
  other a written offer to settle on stated terms. The arbitrator is not told of the offer
  until after deciding. If the offer is not accepted within 30 days, or before the hearing if
  that is sooner, and the side that did not accept it then gets a decision that is no better
  for it than the offer, that side does not recover its own costs from after the offer and
  pays the costs the other side had from then on, as far as the law allows. "Costs" here means
  the provider's and the arbitrator's fees, not lawyers' fees."

- Terms of Service, 20.8. Replace.
  Current: "and the rest wait, with no fees due for them and with time limits paused."
  New: "and the rest wait: they are not filed with the provider until their turn (a claim
  already filed is withdrawn without losing any right), so no fees are due for them, and time
  limits for them are paused from the day the notice in 20.2 was sent."

- Terms of Service, 20.8. Replace.
  Current: "Claims that are not settled go forward in further groups of 20 in the same way."
  New: "If the rest are not settled, then for each claim that is left, the person who brought
  it or we may choose, by written notice to the other within 30 days after the mediation
  ends, that it be decided in court instead, under section 21. Claims that stay in arbitration
  go forward in further groups of 100, one group after another without a gap, in the same
  way."

- Terms of Service, 20.11. Replace.
  Current: "20.11 **If part of this section fails.** If any part of this section other than
  20.6 cannot be enforced, the rest stays."
  New: "20.11 **If part of this section fails.** If any part of this section other than 20.6
  or 20.8 cannot be enforced, the rest stays. If a court decides that 20.8 cannot be enforced
  for a group of claims, those claims are decided in court under section 21 and not in
  arbitration; nothing else in this section changes."

- Terms of Service, 21.3. Add after "After that it is barred."
  New: "This is the same for you and for us. If you live in Texas, the time is two years. This
  section 21.3 does not apply to you if you live in Florida, or in any other place whose law
  does not let a contract shorten the time for bringing a claim; the time the law gives then
  applies. If this time limit cannot be enforced for a claim, the time the law gives applies
  to that claim and nothing else in these Terms changes."

**Risk that stays.**

- A person who opts out, anyone outside the United States, and any claim a court keeps can
  still become a class action in court. In California the class waiver in 21.2 will probably
  not hold for claims under its consumer law.
- A California judge may still find one year too short for a claim under a consumer statute.
  The clause is in section 21, outside the arbitration section, and the new last sentence keeps
  its failure from touching anything else.
- No reported appeals decision has yet tested a clause that lets the company, too, move mass
  claims to court. Discord, Uber and Airbnb all use a form of it.

**For the founder.**

- **Pick the provider, and send it the clause before launch.** My recommendation: **NAM**
  first, with the **AAA** named as the fallback in 20.5. NAM accepts staged clauses (Discord
  uses it for one) and lets the parties adapt its rules. The AAA is the best known, but it runs
  its own mass process, and it charges US $600 to review and list a consumer clause and US $600
  each year after (<https://www.adr.org/media/lvgavfty/2026_consumer-mass-arbitration-feeschedule.pdf>).
- **Know what one arbitration costs us.** At NAM, for a single consumer claim, the business
  pays US $385 on filing, US $1,400 for case management, US $495 if there is a hearing, and US
  $650 for each hour of the arbitrator. In a mass filing the business pays US $300 for each
  claim when it is filed, then US $400 to US $525 twice more for each claim that goes ahead
  (<https://www.namadr.com/wp-content/uploads/2026/12/Consumer-Fees-7.1.2026-updated-12.1.26.pdf>).
  At the AAA a mass filing starts with a flat US $8,125 from the business, then US $325 for
  each of the first 500 claims. So arbitration is not cheap protection: it is protection
  against class actions, paid for one claim at a time. The changes above exist to keep that
  bill in our hands.
- **Pay every arbitration invoice the day it comes.** The 45 days are a safety net.

---

## C4. The cap on liability and the kinds of loss left out (Terms of Service 17)

**The question.** Does the cap hold, is it weaker than the market's, and does it carve out more
than the law requires?

**The answer.** The cap is at the market's level and holds in the United States. Two changes:
the carve-out for injury caused by our negligence should apply only where the law requires it,
and the New Jersey paragraph must say exactly which clauses do not apply there.

**The law.**

- California: a contract cannot free a person from their own fraud, deliberate injury, or
  breach of a statute (Civil Code § 1668),
  <https://california.public.law/codes/civil_code_section_1668>. A cap on loss caused by
  ordinary carelessness is allowed. In April 2025 California's Supreme Court held that even a
  cap, not only a full exclusion, is void for deliberate injury (*New England Country Foods v.
  VanLaw*; read in summaries only, not checked at the source). Our 17.3 already leaves out
  fraud, gross negligence and deliberate wrongdoing.
- New Jersey: a consumer contract may not contain a term that breaks a clearly established
  right (N.J.S.A. 56:12-15), and may not say that some of its terms "may be void" in some
  places without saying which ones do or do not apply in New Jersey (56:12-16).
  <https://codes.findlaw.com/nj/title-56-trade-names-trademarks-and-unfair-trade-practices/nj-st-sect-56-12-15/>,
  <https://codes.findlaw.com/nj/title-56-trade-names-trademarks-and-unfair-trade-practices/nj-st-sect-56-12-16/>.
  Sure. Our 16.6 is exactly the kind of sentence 56:12-16 forbids, and 25.12 answers it only
  in part.
- The states that forbid disclaiming implied warranties to consumers do so for goods. We sell
  no goods. No change needed.
- United Kingdom and Europe: see C9. Section 22.2 already keeps what their law requires.

**How others do it.** Airbnb: what the guest paid in 12 months, or US $100 for anyone else;
personal injury and distress are listed among the excluded losses; no carve-out for
negligence. Discord: the greater of three months' payments or US $100. DoorDash: six months'
payments; it does carve out death or injury from its negligence, gross negligence, and sexual
assault claims. Intro: the greater of 12 months' fees or US $100, as ours. Cameo and Patreon:
the fees they earned from you, as ours.

**Changes to the agreements.**

- Terms of Service, 17.1. Replace.
  Current: "- **ANY LOSS OF PROFIT, INCOME, BUSINESS, REPUTATION, DATA OR OPPORTUNITY;**"
  New: "- **ANY LOSS OF PROFIT, INCOME, BUSINESS, REPUTATION, DATA OR OPPORTUNITY, AND ANY
  DISTRESS, UPSET OR DISAPPOINTMENT;**"

- Terms of Service, 17.3. Replace.
  Current: "17.3 **These limits do not apply** to our liability for death or personal injury
  caused by our own negligence, for our own fraud, gross negligence or deliberate wrongdoing,
  or for anything else that the law does not allow us to limit."
  New: "17.3 **These limits do not apply** to our liability for our own fraud, gross
  negligence or deliberate wrongdoing, for death or personal injury caused by our own
  negligence where the law of the place where you live does not allow that liability to be
  limited, or for anything else that the law does not allow us to limit."

- Terms of Service, 25.12. Replace the whole paragraph.
  Current: "25.12 **For people in New Jersey.** Nothing in these Terms takes away a right that
  New Jersey law clearly gives you as a consumer. In particular, the limits in sections 16 and
  17 do not apply to harm that we cause on purpose, recklessly or by gross negligence, section
  18 does not make you pay for our own negligence, and you keep any right the law gives you to
  recover damages and legal fees that a contract cannot remove."
  New: "25.12 **For people in New Jersey.** Nothing in these Terms takes away a right that New
  Jersey law clearly gives you as a consumer. In New Jersey: the limits in sections 16, 17 and
  19.2 do not apply to harm that we cause on purpose, recklessly or by gross negligence, or to
  death or personal injury caused by our negligence; section 17.1 does not take away punitive
  damages that a statute gives you; section 18 does not make you pay for our own negligence;
  and you keep any right the law gives you to recover damages and legal fees that a contract
  cannot remove. Every other part of these Terms, including the limit in section 17.2 and
  section 20, applies in New Jersey in full."

**Risk that stays.** A judge who meets a US $100 cap on a claim for bodily harm may call the
cap unfair. Section 17.4 makes each limit stand alone, so the others survive. If the founder
prefers the safer text, keep 17.3 as it is: that is the one choice here (DoorDash's way against
Airbnb's way).

---

## C5. No promises, and the "big boy" clause (Terms of Service 16)

**The question.** Does a non-reliance clause hold against a consumer, and is ours worded so
that it does?

**The answer.** It holds for what it is meant for: it defeats claims that someone relied on a
badge, a rating, an advertisement or our silence. It can never defeat a claim for our own
fraud or a claim under a consumer-protection statute, and ours rightly does not try. Three
small changes: add the words American law looks for, delete one sentence that is not true, and
name the real risks of a video call with a stranger.

**The law.**

- California voids any term that frees a person from their own fraud (Civil Code § 1668,
  above), and any waiver of its consumer-protection act (Civil Code § 1751, quoted in
  *McGill*). So the clause must leave fraud out, as the last paragraph of 16.4 does. Sure.
- Where a disclaimer of the implied warranty of "merchantability" is tested, American law asks
  that the word itself appear, in writing that stands out (UCC § 2-316, written for goods and
  often applied by analogy to software): <https://www.law.cornell.edu/ucc/2/2-316>. Ours says
  "satisfactory quality", which is the British term.
- New York enforces a non-reliance clause only where it names the very thing not relied on
  (the *Danann Realty* line; not checked at the source). Ours names "ID confirmed", "account
  confirmed", ratings, badges, rankings and silence. That is the right way.
- A statement in a contract that is plainly untrue weakens the clause around it. "You have had
  the chance to ask any question you wished" is not true of a person who presses one button.

**How others do it.** Airbnb: no promise that identity or background checks find past
misconduct or prevent future misconduct, and guests "freely and willfully assume" the risks.
Uber: no promise about the safety or ability of the people it connects. Intro: no promise
about an expert's identity or credentials. Ours says all of this and more.

**Changes to the agreements.**

- Terms of Service, 16.1. Replace.
  Current: "THIS INCLUDES ANY IMPLIED WARRANTY THAT THE SERVICE IS OF SATISFACTORY QUALITY, FIT
  FOR A PARTICULAR PURPOSE, OR DOES NOT INFRINGE ANYONE'S RIGHTS.**"
  New: "THIS INCLUDES ANY IMPLIED WARRANTY OF MERCHANTABILITY, OF SATISFACTORY QUALITY, OF
  FITNESS FOR A PARTICULAR PURPOSE, OF TITLE AND OF NON-INFRINGEMENT, AND ANY WARRANTY THAT
  MIGHT ARISE FROM HOW WE HAVE DEALT WITH YOU BEFORE OR FROM THE CUSTOM OF A TRADE.**"

- Terms of Service, 16.4, second point. Replace.
  Current: "ON ADVICE YOU GET FOR YOURSELF. YOU HAVE HAD THE CHANCE TO ASK ANY QUESTION YOU
  WISHED;**"
  New: "ON ADVICE YOU GET FOR YOURSELF;**"

- Terms of Service, 16.4, last point. Replace.
  Current: "INCLUDING THE RISK THAT A PERSON IS NOT WHAT THEY SEEM, THAT WHAT THEY TELL YOU IS
  WRONG, AND THAT YOU DO NOT GET WHAT YOU HOPED FOR.**"
  New: "INCLUDING THE RISK THAT A PERSON IS NOT WHAT THEY SEEM, THAT WHAT THEY TELL YOU IS
  WRONG, THAT YOU SEE OR HEAR SOMETHING OFFENSIVE, SEXUAL OR UPSETTING, THAT A PERSON RECORDS
  YOU OR REPEATS WHAT YOU SAID ALTHOUGH THE RULES FORBID IT, THAT A PERSON TRIES TO GET MONEY
  OR PRIVATE DETAILS FROM YOU, AND THAT YOU DO NOT GET WHAT YOU HOPED FOR.**"

**Risk that stays.** No wording stops a claim that we ourselves deceived someone, or a claim
by a state attorney general or the Federal Trade Commission. What protects there is that the
screens say only what is true.

---

## C6. The release for disputes between users (Terms of Service 19)

**The question.** Is the release worded so that the California waiver holds?

**The answer.** Nearly. The usual and safest form quotes the statute word for word, because a
person can only give up a protection they were shown. Ours retells it. Quote it.

**The law.** California Civil Code § 1542, as it reads today:
<https://california.public.law/codes/civil_code_section_1542>. Sure.

**How others do it.** Cameo has a release with the section 1542 waiver. Airbnb, Uber, DoorDash,
Discord and Patreon have no general release; they rely on the disclaimer and the cap. So ours
is already more than most.

**Changes to the agreements.**

- Terms of Service, 19.2. Replace.
  Current: "If you live in California, you give up the protection of California Civil Code
  section 1542, which says that a general release does not extend to claims the releasing
  person did not know of or suspect at the time and which, if known, would have materially
  affected the settlement."
  New: "If you live in California, you give up the protection of California Civil Code section
  1542, which says: "A general release does not extend to claims that the creditor or
  releasing party does not know or suspect to exist in his or her favor at the time of
  executing the release and that, if known by him or her, would have materially affected his
  or her settlement with the debtor or released party." You also give up the protection of any
  law of another place that says the same."

**Risk that stays.** A release given in advance, for harm that has not happened yet, is read
narrowly everywhere and does not cover our own wrongdoing (19.3 says so). Its real work is to
keep us out of quarrels between a host and a customer.

---

## C7. The user pays for claims they cause (Terms of Service 18; Host Agreement 18.2)

**The question.** Can a consumer be made to pay our costs, and is ours worded as the market
words it?

**The answer.** Yes in the United States; every comparable company has such a clause. Ours is
narrower than most (only "reasonable" costs, only for the person's own acts, and not for our
own fault), and that narrowness is what lets it stand in New Jersey and, cut back by 22.3, in
Europe. Keep it. One sentence is missing.

**The law.** No United States statute forbids it for consumers. In the United Kingdom and
Europe a term that makes a consumer pay "a disproportionately high sum" is on the list of
terms that may be unfair (Consumer Rights Act 2015, Schedule 2, paragraph 6; Directive 93/13,
Annex, point 1(e)); 22.3 already limits it there.
<https://www.legislation.gov.uk/ukpga/2015/15/schedule/2>

**How others do it.** Airbnb: the user pays even where Airbnb was negligent. Discord, Patreon,
Cameo and Intro: a broad duty, with the company in control of the defence. DoorDash: only
claims by others, and not where DoorDash was negligent, the closest to ours.

**Changes to the agreements.**

- Terms of Service, 18.2. Replace.
  Current: "We may choose to run the defence ourselves, and you will help us as we reasonably
  ask."
  New: "We may choose to run the defence ourselves, with lawyers we choose, and you will help
  us as we reasonably ask. You may not settle such a claim, or admit anything for us, without
  our written agreement."

**Risk that stays.** A clause like this is worth only what the person can pay. Against a host
it has teeth, because we hold her earnings (Host Agreement 7.4 and 9).

---

## C8. "Claims against the company only" while no company exists (Terms of Service 17.5)

**The question.** Does 17.5 protect the founder today?

**The answer.** No, and no wording can make it. A person who does business without forming a
company is, in law, the business, and answers for its debts with everything they own. Section
17.5 works from the day a company exists and is the party in 1.1. Until then the documents
must stay drafts and nobody should be asked to accept them as binding.

**The law.**

- "You can be held personally liable for the debts and obligations of the business" where no
  company is registered (US Small Business Administration):
  <https://www.sba.gov/business-guide/launch-your-business/choose-business-structure>. Sure.
- Once a company exists, a clause like 17.5, together with 25.6 (the people named "may rely on
  those sections") and 20.3 (claims against them go to arbitration too), is the accepted way
  to let owners and staff use the contract's protections. It cannot shield a person from
  their own fraud or their own deliberate wrong; 17.5 says so.

**How others do it.** None of the seven says "never the founder". They reach the same end by
writing the disclaimer, the cap and the indemnity for the company "and its officers,
directors, employees and agents" (Patreon, Discord, Cameo, DoorDash). Ours does both.

**Changes to the agreements.**

- Terms of Service, 17.5. Replace.
  Current: "AGAINST ANY OWNER, FOUNDER, SHAREHOLDER, DIRECTOR, OFFICER, EMPLOYEE OR CONTRACTOR
  OF CONNECT PERSONALLY."
  New: "AGAINST ANY OWNER, FOUNDER, SHAREHOLDER, DIRECTOR, OFFICER, EMPLOYEE, CONTRACTOR,
  AGENT OR ADVISER OF CONNECT, OR OF A COMPANY THAT OWNS CONNECT OR TAKES IT OVER,
  PERSONALLY."

**Risk that stays.** Everything that happens on the trial site before a company exists is the
founder's own risk. After that, a company protects the founder only while its money is kept
apart from the founder's own and it is not left empty when it is known to owe.

**For the founder.** Form the company, and put Stripe, the web address, the video, email and
app-store accounts in its name, before the first real user accepts anything. Then buy
insurance (the earlier review, section 9, names the kinds).

---

## C9. Which law, which court, and what UK and EU rules override (Terms of Service 21, 22)

**The question.** Do the choice of law and court hold, and does section 22 give up exactly what
European and British law take away, and no more?

**The answer.** Yes on both. Section 22 is built the right way: it gives up, for consumers
there only, what their law would strike anyway, so that the rest stands. Two small gaps: the
release (19.2) is not on the list of clauses that apply "only as far as your law allows", and
"business reasons" is too vague a ground for changing the terms there.

**The law.**

- Home courts. A consumer in the European Union may sue a trader in the consumer's own courts
  "regardless of the domicile of the other party", and can be sued only there; an agreement to
  the contrary counts only if made after the dispute arose (Regulation 1215/2012, Articles 17
  to 19), <https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R1215>. The
  United Kingdom has the same rule (Civil Jurisdiction and Judgments Act 1982, section 15B),
  <https://www.legislation.gov.uk/ukpga/1982/27/section/15B>. Our 22.4 matches. Sure.
- Home law. A choice of law stands, but cannot take away the protection of the rules of the
  consumer's own country that cannot be contracted out of (Rome I, Article 6(2)),
  <https://www.legislation.gov.uk/eur/2008/593/article/6>; in the United Kingdom, Consumer
  Rights Act 2015, section 74. Our 22.5 matches. Sure.
- Terms that may be unfair (Directive 93/13, Annex, <https://www.legislation.gov.uk/eudr/1993/13/annex>;
  Consumer Rights Act 2015, Schedule 2, <https://www.legislation.gov.uk/ukpga/2015/15/schedule/2>):
  limiting liability for death or injury (22.2 gives it up); cutting down rights when we do
  not perform (22.2); forcing arbitration (22.4); ending without reasonable notice (24.2 gives
  30 days where it can); **changing the terms "without a valid reason which is specified in
  the contract"** (23.1 names reasons, but "business reasons" names none).
- Services in the United Kingdom: the duty of reasonable care and skill cannot be excluded,
  and liability for it cannot be cut so far that the consumer cannot get back the price paid
  (Consumer Rights Act 2015, sections 49 and 57); liability for death or injury by negligence
  cannot be limited at all (section 65).
  <https://www.legislation.gov.uk/ukpga/2015/15/part/1/chapter/4>,
  <https://www.legislation.gov.uk/ukpga/2015/15/part/2>. Our 22.2 keeps both. Sure.
- The Digital Markets, Competition and Consumers Act 2024 lets the UK regulator fine a company
  directly, up to 10% of worldwide turnover, for unfair terms and practices; its rules for
  subscriptions are expected in 2027 (law firms' summaries only; not checked at the source).
  It changes the price of getting section 22 wrong, not what section 22 must say.

**How others do it.** Discord: EU consumers may sue in Amsterdam or at home, and keep their
mandatory rights. DoorDash and Airbnb publish separate terms by region. Patreon applies UK or
Irish law to payments by fans there. One set of terms with a regional section, as ours has,
is equally accepted.

**Changes to the agreements.**

- Terms of Service, 22.2. Replace.
  Current: "Sections 16 and 17 (including 16.4, 17.5 and 17.6) apply to you only as far as
  your law allows;"
  New: "Sections 16, 17 and 19.2 (including 16.4, 17.5 and 17.6) apply to you only as far as
  your law allows;"

- Terms of Service, 22. Add at the end of the section, after 22.11.
  New: "22.12 **Changes to these Terms.** For you, "business reasons" in section 23.1 means
  only these: a change in what it costs us to run the Service or in the companies we depend
  on; a feature that is added, changed or removed; and the prevention of fraud or misuse. You
  can always end the contract, free of charge, before a change takes effect (section 23.3)."

**Risk that stays.** A regulator or a consumer body in Europe can challenge a term whatever
section 22 says; the answer then is to change the term. People outside the United States, the
United Kingdom and Europe (hosts in Australia or Japan, say) are sent to our home courts by
21.2, and their own consumer law may let them sue at home; 21.4 already bows to that.

---

## C10. "A venue, not a party": section 230, advice, identity, and safety promises

**The question.** What do the newest cases against platforms mean for how we word what we do
about safety?

**The answer.** The Terms of Service are well built here: 4.1 to 4.6, 9.6 and 16 describe and
do not promise. The Community Rules still hold three promises. Change those. Add one sentence
on licensed hosts. No contract wording protects against a claim that the product itself is
built carelessly; that risk is under "Risk that stays".

**The law.**

- A platform is not treated as the speaker of what its users say (47 U.S.C. § 230(c)(1)),
  <https://www.law.cornell.edu/uscode/text/47/230>. It gives no cover against federal criminal
  law, intellectual property or sex-trafficking claims.
- **Own promises are not covered.** An app that told users it would unmask and ban bullies,
  and did not, could be sued for misrepresentation; the claim that the app was a defective
  product was barred: *Estate of Bride v. Yolo* (9th Cir., 22 August 2024),
  <https://cdn.ca9.uscourts.gov/datastore/opinions/2024/08/22/23-55134.pdf>. Sure. This is why
  "promise nothing we do not do" is the rule.
- **Design claims: mixed, and moving against platforms in state courts.** Barred where the
  harm comes through what another user said or did: *Doe v. Grindr* (9th Cir., 18 February
  2025), <https://cdn.ca9.uscourts.gov/datastore/opinions/2025/02/18/24-475.pdf>. Allowed
  against a video-chat site for strangers, because it "could have" been built not to match
  minors with adults: *A.M. v. Omegle* (D. Or., 13 July 2022),
  <https://www.govinfo.gov/content/pkg/USCOURTS-ord-3_21-cv-01674/pdf/USCOURTS-ord-3_21-cv-01674-0.pdf>.
  In 2026 a Los Angeles jury found Meta and YouTube liable for careless design (24 March
  2026), and Massachusetts' highest court let claims about addictive design and "ineffective"
  age checks go on (*Commonwealth v. Meta*, 10 April 2026); both read in a law firm's summary,
  not checked at the source:
  <https://www.beneschlaw.com/insight/social-media-might-have-to-rethink-platform-design-and-features-as-courts-reject-communications-decency-act-section-230-defense/>.
  The Ninth Circuit still protects recommendation features (*Doe v. Meta*, 28 April 2026; read
  in the petition to the Supreme Court:
  <https://www.supremecourt.gov/DocketPDF/26/26-773/437812/20261216141115431_26-__%20Doe%20v.%20Meta%20_Petition.pdf>).
- What this means for us: the nearest case to Connect is *Omegle*: live video between
  strangers. Our differences are real and the Terms state them: adults only, every host
  ID-checked, calls booked and paid for, never random. The weak point is the customer's age,
  which is a tick (the earlier review, section 6, covers this).

**How others do it.** Airbnb states what a "verified" label does and does not mean. Uber says
it does not control the people it connects. Intro says an expert's answers are general
information, not professional advice, and that no professional-client relationship is formed
(<https://intro.co/terms>).

**Changes to the agreements.**

- Community Rules, opening paragraph. Replace.
  Current: "These rules keep it safe."
  New: "These rules say what is not allowed here."

- Community Rules, rule 10. Replace.
  Current: "That is what keeps both people protected."
  New: "The refund rules and the reporting tools of Connect apply only to a call that was
  paid for on Connect."

- Community Rules, "If someone breaks the rules". Replace.
  Current: "Reports of a person under 18, and of threats, are treated as urgent."
  New: "We try to look first at reports of a person under 18 and of threats."

- Terms of Service, 4.6. Add after "**We do not give advice of any kind, and we are not
  responsible for what a host tells you or for what you do because of it.**"
  New: "Connect is not a health, legal or financial service. A call on Connect does not by
  itself make you the patient or the client of a host, also where the host holds a licence;
  whether it does is between you and that host, and we are no part of it."

**Risk that stays.**

- A claim that Connect is carelessly built (for example, that a child could sign up with a
  tick and reach an adult on video) is not stopped by section 230 with any certainty, and not
  by any clause, because a child is not bound by the Terms. Only the product can answer it.
- This contradicts the earlier review in one small point: it called 4.6 "right" as it stood.
  It is right; the new sentence adds that we are not part of a licensed host's professional
  relationship. A host who is a lawyer or a doctor and pays us a share of a fee may break her
  own profession's rules on sharing fees (not checked at the source). That is her duty under
  Host Agreement 4.5, but a regulator could look at us too.

**For the founder.** Keep every screen to what is true today: "ID confirmed", never "verified",
"safe" or "trusted". Each of those words on a screen can undo a page of the Terms.

---

## C11. Pausing and closing accounts, and holding money back

**The question.** Are our rights to end an account and to hold a host's money as wide as the
market's, and do they meet what Stripe asks of a platform?

**The answer.** For hosts: yes, and leave the grounds as they are. For customers: add the right
to end an account for any reason on 30 days' notice. Add one paragraph to the Host Agreement
that Stripe's terms require.

**The law.**

- Stripe's terms for platforms (Stripe Connect Platform terms, last changed 14 December 2026;
  Connect Infrastructure terms, 28 September 2026): the platform answers to Stripe for
  everything on its hosts' accounts: disputes, refunds, reversals, losses and fines (3.1). The
  platform's own agreement with its hosts "must explain" how it uses their account data and
  what it may do in their accounts, "must also authorize" it to do that and to share the data
  with Stripe (3.4), and must show its fees clearly (3.1). Stripe itself may delay payouts and
  set up a reserve. <https://stripe.com/legal/ssa-service-terms>. Sure.
- Our Host Agreement shows the fees (6), names the taking back of money (9.4, 21.8) and the
  charging in the host's name (21.2). It nowhere says in one place that we act in her Stripe
  account and share her details with Stripe.
- Ending "at will": for a customer, fine in the United States; in the United Kingdom and
  Europe it needs reasonable notice (C9), which 30 days gives. For a **host**, a right to end
  for no reason is one of the signs of employment in the tests for who is an employee (not
  checked at the source). Section 3 of the Host Agreement is built to show the opposite. So
  the Host Agreement should keep its list of reasons (17.2) and not gain an "any reason"
  clause.

**How others do it.** Discord, Cameo and Patreon: may end an account at any time, in their sole
discretion. Airbnb: 30 days' notice for no reason, at once for a breach. Holding money:
Patreon may block or withhold a creator's funds for a breach or for compliance, with no end
date. Intro holds an expert's account during an investigation and "aims" not to pass 90 days.
Ours (Host Agreement 7.4): named grounds, reasons given, 180 days at most for a suspected
breach unless a dispute or the law needs longer. That is stricter on us than Patreon and close
to Intro, and it is the form that also holds in Europe. Leave it.

**Changes to the agreements.**

- Terms of Service, 24.2. Replace.
  Current: "24.2 **We may pause or close your account** as section 9 says."
  New: "24.2 **We may pause or close your account** as section 9 says. We may also close a
  customer's account for any other reason, or without giving one, by telling you by email at
  least 30 days before; calls you had booked for after that day are cancelled at no charge to
  you. For a host, the Host Agreement says when we may close a host page."

- Host Agreement, 2.3. Add after "If Stripe will not open or keep an account for you, we cannot
  pay you and you cannot take paid calls."
  New: "**What you allow us to do there.** You authorise us to do, in your payout account and
  for you, what this agreement describes: to have your share of payments sent to it, to have
  it paid out to your bank when you collect or when section 7.7 or 21.7 says, to give refunds,
  to answer a bank about a dispute, and to have amounts taken back as sections 9 and 21.8 say.
  We see the details of that account that Stripe shows a platform (for example whether it can
  be paid, and what Stripe still asks of you), we use them only to run the Service, and you
  authorise us to give Stripe the information about you and your activity on Connect that
  Stripe needs."

**Risk that stays.** We answer to Stripe first for every dispute and loss on a host's account,
whatever the Host Agreement says; it only gives us the right to get the money back from her.

**For the founder.** Ask Stripe in writing whether "Collect" (earnings that wait until the host
asks) fits its payout rules for our account. The earlier review asked the same; it is still
open.

---

## C12. What the best agreements have that ours lacks

**The question.** Which strong, common clauses are missing altogether, and does the app
section have every term Apple requires?

**The answer.** Present and sound: talk-first step with a pause of time limits (20.2), ideas
you send us (12), events outside our control (25.5), consent to electronic dealings (15.1),
trade rules (2.3, 25.10), nobody else has rights (25.6), the right to review us (4.8). Missing:
a ban on AI training, a notice for US government users, and two of Apple's ten required terms.
The offer-of-settlement rule is in C3.

**The law.**

- **Apple.** Apple lists ten terms that a developer's own licence must contain:
  <https://www.apple.com/legal/internet-services/itunes/dev/minterms/>. Ours has eight in
  13a. Missing in part: (2) the licence must be limited to "Apple-branded" products the person
  owns or controls, as Apple's Usage Rules allow, with the exception for Family Sharing; ours
  says "a device". (8) the terms must state our name and address **and a telephone number and
  an email address** for questions, complaints and claims; section 26 has no telephone number.
  Sure.
- **Apple and Google, for apps with users' own content.** Apple (guideline 1.2): a filter, a
  way to report, a way to block, and published contact details. Google Play: users must accept
  the app's terms before they create content, and the terms must define and forbid
  objectionable content. Our Community Rules and the sign-up step do this.
  <https://developer.apple.com/app-store/review/guidelines/>,
  <https://support.google.com/googleplay/android-developer/answer/9876937>
- **Electronic dealings.** The federal E-SIGN Act asks that a consumer be told, before
  consenting: the right to paper, how to take the consent back and what follows, what the
  consent covers, how to get a paper copy and its cost, how to update their address, and what
  device they need (15 U.S.C. § 7001(c)), <https://www.law.cornell.edu/uscode/text/15/7001>.
  Our 15.1 has all but how to update the address.
- **US government users.** The government takes commercial software under the licence the
  public gets, if the licence says so (FAR 12.212), <https://www.acquisition.gov/far/12.212>.
  One sentence; of small weight for us.

**How others do it.** Uber and DoorDash forbid using the service or its content to build
software, "including training" AI systems, and Uber sets rules for automated agents. Discord
and Airbnb forbid scraping only, as ours does. Discord and Cameo take a licence over feedback
that is perpetual and cannot be taken back. DoorDash names each app store as a party that may
enforce the terms; Airbnb points to Apple's own licence.

**Changes to the agreements.**

- Terms of Service, 8.2. Replace.
  Current: "- copy, scrape or collect information from the Service by automated means;"
  New: "- copy, scrape or collect information from the Service by automated means, or use the
  Service or anything on it (pages, pictures, names, posts, messages, ratings) to build,
  train or test software or an artificial-intelligence system;
  - use a program that acts for you to sign up, book, pay or write on the Service;"

- Terms of Service, 12. Replace.
  Current: "we may use it freely, with no payment and no duty to you."
  New: "we may use it freely and for good, anywhere, with no payment and no duty to you, and
  you cannot take that permission back."

- Terms of Service, 13a.2. Replace.
  Current: "13a.2 We give you a licence, which you cannot pass on, to use the app on a device
  that you own or control, as the store's own rules allow."
  New: "13a.2 We give you a licence, which you cannot pass on, to use the app on a device that
  you own or control, as the store's own rules allow. For the app from Apple's App Store that
  means Apple-branded products that you own or control, as the Usage Rules in the Apple Media
  Services Terms and Conditions allow; other accounts linked to yours through Family Sharing
  or volume purchasing may use it too."

- Terms of Service, 13a.3. Add as a new point before "**Apple and its subsidiaries are
  third-party beneficiaries of these Terms.**"
  New: "- Questions, complaints and claims about the app go to us: [COMPANY NAME], [ADDRESS],
  [SUPPORT PHONE], [SUPPORT EMAIL]."

- Terms of Service, 15.1. Add after "To read them you need a device with an up-to-date browser
  or our app, and a working email address."
  New: "If your email address changes, tell us at [SUPPORT EMAIL], or change it yourself where
  the Service offers that."

- Terms of Service, 25. Add at the end of the section, after 25.13.
  New: "25.14 **United States Government users.** The Service and its software are commercial
  computer software and commercial services. A government user gets only the rights these
  Terms give everyone."

**For the founder.** A telephone number that is answered or takes messages is needed before
the iPhone app is sent to Apple. It is a new blank: [SUPPORT PHONE].

**What the app would need.** Nothing new from this block. Apple's guideline 1.2 (filter,
report, block, contact details in the app) and its rule that an account can be deleted inside
the app are already planned or built for the phone apps (plan 45).

---

## Sources read

Cases and court papers

- Godun v. JustAnswer (9th Cir. 2025): <https://cdn.ca9.uscourts.gov/datastore/opinions/2025/04/15/24-2095.pdf>
- Chabolla v. ClassPass (9th Cir. 2025): <https://cdn.ca9.uscourts.gov/datastore/opinions/2025/02/27/23-15999.pdf>
- Jackson v. Amazon (9th Cir. 2023): <https://cdn.ca9.uscourts.gov/datastore/opinions/2023/04/19/21-56107.pdf>
- Heckman v. Live Nation (9th Cir. 2024): <https://cdn.ca9.uscourts.gov/datastore/opinions/2024/10/28/23-55770.pdf>
- Hohenshelt v. Superior Court (Cal. 2025): <https://cases.justia.com/california/supreme-court/2025-s284498.pdf>
- Ponkey v. LLR (9th Cir. 2025, unpublished): <https://cdn.ca9.uscourts.gov/datastore/memoranda/2025/10/30/24-5729.pdf>
- McGill v. Citibank (Cal. 2017): <https://www4.courts.ca.gov/opinions/archive/S224086.PDF>
- Grafton Partners v. Superior Court (Cal. 2005): <https://scocal.stanford.edu/opinion/grafton-partners-v-sup-ct-33572>
- Estate of Bride v. Yolo (9th Cir. 2024): <https://cdn.ca9.uscourts.gov/datastore/opinions/2024/08/22/23-55134.pdf>
- Doe v. Grindr (9th Cir. 2025): <https://cdn.ca9.uscourts.gov/datastore/opinions/2025/02/18/24-475.pdf>
- A.M. v. Omegle (D. Or. 2022): <https://www.govinfo.gov/content/pkg/USCOURTS-ord-3_21-cv-01674/pdf/USCOURTS-ord-3_21-cv-01674-0.pdf>
- Doe v. Meta, petition to the US Supreme Court (December 2026): <https://www.supremecourt.gov/DocketPDF/26/26-773/437812/20261216141115431_26-__%20Doe%20v.%20Meta%20_Petition.pdf>

Laws

- 9 U.S.C. § 402: <https://www.law.cornell.edu/uscode/text/9/402>
- 15 U.S.C. § 7001: <https://www.law.cornell.edu/uscode/text/15/7001>
- 47 U.S.C. § 230: <https://www.law.cornell.edu/uscode/text/47/230>
- UCC § 2-316: <https://www.law.cornell.edu/ucc/2/2-316>
- FAR 12.212: <https://www.acquisition.gov/far/12.212>
- California Civil Code §§ 1542, 1668, 1670.15, 1799.208: <https://california.public.law/codes/civil_code_section_1542>, <https://california.public.law/codes/civil_code_section_1668>, <https://california.public.law/codes/civil_code_section_1670.15>, <https://california.public.law/codes/civil_code_section_1799.208>
- Texas Civ. Prac. & Rem. Code § 16.070: <https://texas.public.law/statutes/tex._civ._practice_and_remedies_code_section_16.070>
- Florida Statutes § 95.03: <http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0000-0099/0095/Sections/0095.03.html>
- N.J.S.A. 56:12-15 and 56:12-16: <https://codes.findlaw.com/nj/title-56-trade-names-trademarks-and-unfair-trade-practices/nj-st-sect-56-12-15/>, <https://codes.findlaw.com/nj/title-56-trade-names-trademarks-and-unfair-trade-practices/nj-st-sect-56-12-16/>
- UK Consumer Rights Act 2015, Schedule 2; Part 1, Chapter 4; Part 2: <https://www.legislation.gov.uk/ukpga/2015/15/schedule/2>, <https://www.legislation.gov.uk/ukpga/2015/15/part/1/chapter/4>, <https://www.legislation.gov.uk/ukpga/2015/15/part/2>
- UK Civil Jurisdiction and Judgments Act 1982, s. 15B: <https://www.legislation.gov.uk/ukpga/1982/27/section/15B>
- Directive 93/13/EEC, Annex: <https://www.legislation.gov.uk/eudr/1993/13/annex>
- Rome I Regulation, Article 6: <https://www.legislation.gov.uk/eur/2008/593/article/6>
- Regulation (EU) 1215/2012, Articles 17 to 19: <https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R1215>

Arbitration providers

- AAA Mass Arbitration Supplementary Rules: <https://www.adr.org/media/qo2htqu3/mass_arbitration_supplementary_rules.pdf>
- AAA Consumer Mass Arbitration and Mediation Fee Schedule (2026): <https://www.adr.org/media/lvgavfty/2026_consumer-mass-arbitration-feeschedule.pdf>
- AAA consumer page and mass arbitration page: <https://www.adr.org/consumer>, <https://www.adr.org/mass-arbitration>
- NAM Mass Filing Supplemental Rules and Consumer Fee Schedule: <https://www.namadr.com/wp-content/uploads/2026/12/RULES-MASS-FILING-SUPPLEMENTAL-as-of-10.1.24-updated-12.1.26.pdf>, <https://www.namadr.com/wp-content/uploads/2026/12/Consumer-Fees-7.1.2026-updated-12.1.26.pdf>
- JAMS Mass Arbitration Procedures: <https://www.jamsadr.com/mass-arbitration-procedures>

Companies' own terms

- Airbnb: <https://www.airbnb.com/help/article/2908>
- Uber: <https://www.uber.com/legal/en/document/?name=general-terms-of-use&country=united-states&lang=en>
- DoorDash: <https://help.doordash.com/legal/document?type=cx-terms-and-conditions&region=US&locale=en-US>
- Discord: <https://discord.com/terms>
- Patreon: <https://www.patreon.com/policy/legal>
- Cameo: <https://legal.cameo.com/termsofservice>
- Intro: <https://intro.co/terms>
- Stripe, service terms (Connect Platform, Connect Infrastructure, Payments, Financial Services): <https://stripe.com/legal/ssa-service-terms>
- Apple, minimum terms of a developer's licence: <https://www.apple.com/legal/internet-services/itunes/dev/minterms/>
- Apple, App Review Guidelines: <https://developer.apple.com/app-store/review/guidelines/>
- Google Play, User Generated Content policy: <https://support.google.com/googleplay/android-developer/answer/9876937>
- US Small Business Administration, business structures: <https://www.sba.gov/business-guide/launch-your-business/choose-business-structure>

Commentary (used only where the text says so)

- Consumer Finance Monitor on Perkins v. Rugs.com: <https://www.consumerfinancemonitor.com/2026/11/02/ninth-circuit-rejects-arbitration-in-rugs-com-case-a-reminder-that-browsewrap-agreements-do-not-establish-consumer-assent/>
- National Law Review, mass arbitration in 2025: <https://natlawreview.com/article/2025-mass-arbitration-year-review>
- Troutman, mass arbitration risk (February 2026): <https://www.troutman.com/insights/managing-mass-arbitration-risk-looking-beyond-provider-mass-arbitration-rules/>
- Benesch, platform design and section 230 (1 May 2026): <https://www.beneschlaw.com/insight/social-media-might-have-to-rethink-platform-design-and-features-as-courts-reject-communications-decency-act-section-230-defense/>

Could not be opened (named in the text as "not checked at the source"): New England Country
Foods v. VanLaw (Cal. 2025); Wu v. Uber (N.Y. 2024); Burkhardt v. Extra Space and Rios v. HRB
Digital (2025); the Los Angeles verdict and Commonwealth v. Meta (2026); the Danann Realty line
in New York; New York's rule on shorter time limits; the ABA rule on sharing fees; the
employment tests on ending "at will"; the UK Act of 2024. OnlyFans' terms could not be fetched
and were not used.
