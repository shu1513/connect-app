I would **not clear these drafts for publication yet**, although they are unusually thorough for a marketplace at this stage. The biggest remaining risk is that the combined effect of the arbitration procedure, restrictions on court claims, evidentiary rules and financial remedies gives a court reason to reject more than one provision together. The $100 liability floor itself is considerably less worrying than that combination. I would retain the basic structure and make the targeted changes below.

I read all eight files in full at commit `b6560c09`, including the unchanged Face Check Notice. I have made no changes. This is an independent legal review of the wording, without an audit of the application, Stripe arrangements or actual operating procedures.

## Findings

### 1. MUST FIX — Terms 20.8 and 20.11 — Losing arbitration for the entire group

**Current wording**

> those claims are decided in court under section 21 and not in arbitration

If the provider refuses your particular batching arrangement, you voluntarily surrender arbitration for the entire group. That is an especially expensive concession if the separate court class waiver also fails. The Ninth Circuit's *Heckman* decision illustrates why an unfair mass procedure can jeopardize the arbitration agreement itself, although yours avoids several of its worst features.

**Authority opened and read:** [Heckman v. Live Nation (2024)](https://law.justia.com/cases/federal/appellate-courts/ca9/23-55770/23-55770-2024-10-28.html), [Ramirez v. Charter Communications (2024)](https://law.justia.com/cases/california/supreme-court/2024/s273802.html).

**Replace the second special rule in 20.11 with**

> If any part of section 20.8 cannot be enforced, or the provider will not apply it, that part is left out. The claims proceed individually under the provider's applicable rules, including its rules for many similar claims where applicable. If the whole of section 20.8 fails, the agreement to arbitrate each claim separately remains in force. This does not take away a right to go to court that a person has already acquired under section 20.8 or under the law.

Also replace the final sentence of 20.8 with

> A person may also go to court where our failure to pay a fee gives them that right under the law or the provider's rules. A refusal to apply this particular procedure is dealt with under section 20.11.

### 2. MUST FIX — Terms 20.7 — Settlement offers can make arbitration prohibitively expensive

**Current wording**

> that side does not recover its own costs from after the offer and pays the costs the other side had from then on.

A customer could win a small award and still owe thousands of dollars in arbitrator fees for having rejected a slightly larger offer. California specifically restricts arbitration companies from administering consumer agreements containing prohibited cost transfers. This also creates an unnecessary argument against the fairness of the entire procedure.

**Authority opened and read:** [California Code of Civil Procedure §1284.3](https://law.justia.com/codes/california/code-ccp/part-3/title-9/chapter-3/section-1284-3/), [Armendariz v. Foundation Health](https://law.justia.com/cases/california/supreme-court/4th/24/83.html).

**Replace everything from “An offer to settle” through the end of 20.7 with**

> Either side may make a written offer to settle. The arbitrator may give it the effect that applicable law and the provider's rules allow. This agreement itself does not make you pay any part of our arbitration fees or the arbitrator's charges because you refused an offer or recovered less than it offered.

### 3. MUST FIX — Terms 21.6 — Taking away money awarded in someone else's case

**Current wording**

> you will take no money from it, and you will leave it where you are given the choice.

This reaches beyond an agreement to arbitrate individually. It attempts to strip people of recovery even where the law permits a representative case or a court has rejected your waiver. It supplies unusually strong evidence of an attempt to prevent effective enforcement of consumer rights.

**Authority opened and read:** [California Civil Code §1751](https://law.justia.com/codes/california/code-civ/division-3/part-4/title-1-5/chapter-1/section-1751/), [§1781](https://law.justia.com/codes/california/code-civ/division-3/part-4/title-1-5/chapter-4/section-1781/), [McGill v. Citibank](https://law.justia.com/cases/california/supreme-court/2017/s224086.html).

**Replace 21.6 with**

> **21.6 Claims brought by others.** A person who lawfully takes over your claim takes it subject to the defences and limits that would have applied to you, as far as the law allows. Nothing here restricts an authority's powers, your right to communicate with an authority, or your right to receive relief that the law does not allow you to give up.

### 4. MUST FIX — Terms 1.4, 1.4a and 17.6 — The agreement cannot prove its own acceptance

**Current wording**

> your having used an account shows that you accepted the version in force when you created it

> By opening or using any page of the Service you agree to them

> unless you show that they are wrong

A court will still require Connect to establish assent, including which terms were presented. A footer link normally cannot bind an unsuspecting visitor, and wording inside an unaccepted agreement cannot shift the burden of proving its formation.

**Authority opened and read:** [Nguyen v. Barnes & Noble](https://law.justia.com/cases/federal/appellate-courts/ca9/12-56628/12-56628-2014-08-18.html), [Berman v. Freedom Financial](https://law.justia.com/cases/federal/appellate-courts/ca9/20-16900/20-16900-2022-04-05.html), [Iyere v. Wise Auto Group](https://law.justia.com/cases/california/court-of-appeal/2023/a163967.html).

**Replace the passage in 1.4 beginning “The Service is built” through the end of that paragraph with**

> We may establish acceptance from our records and other reliable evidence, including how sign-up worked at the time. A person who accepts for someone else states that they have authority to do so. Nothing here changes what either side must prove under the law.

**Replace 1.4a with**

> **1.4a If you use the Service without an account.** We allow you to view public pages for their intended purpose. That permission does not include the uses forbidden by sections 8.2, 8.3 and 11, except where those sections or the law allow them. We reserve our rights in the Service and its content whether or not you have an account. These Terms bind a visitor to the extent that the visitor has agreed to them under applicable law. The Privacy Policy describes our handling of visitors' information.

**Replace the opening of 17.6 with**

> The Service's records and those kept for us are evidence of the matters they record. Either side may challenge their accuracy or completeness. The law decides their weight and who must prove a disputed fact.

Remove the later assertion that the version named by the record necessarily is the version accepted.

### 5. MUST FIX — Terms 23.2, 25.8 and Host Agreement 19.2 — Acceptance under financial pressure

**Current wording**

> A booked call you do not enter for that reason is treated as a call you did not come to

> hosting after the day the new version took effect, having been told of it by email, counts as accepting it.

A person may have to accept new liability and arbitration rules immediately or suffer an existing financial loss. The fallback based on email is particularly vulnerable because 25.8 treats even an undeliverable email as notice.

**Authority opened and read:** [Douglas v. U.S. District Court](https://law.justia.com/cases/federal/appellate-courts/ca9/06-75424/0675424-2011-02-25.html), [Berman](https://law.justia.com/cases/federal/appellate-courts/ca9/20-16900/20-16900-2022-04-05.html), [Sanchez v. Valencia Holding](https://law.justia.com/cases/california/supreme-court/2015/s199119.html).

**Replace both continued-use fallbacks and the corresponding missed-call consequences with**

> Where we ask for acceptance, a material change binds you when you accept it. If you do not accept it, we may stop providing the Service to you. If that keeps you from a call agreed before the change, write to [SUPPORT EMAIL]. We will treat the call as cancelled without charge or a missed-call consequence where the new acceptance requirement alone kept you out. Your existing payment obligations and rights remain governed by the agreement that applied to them.

**Add to 25.8**

> Sending a notice does not by itself establish acceptance of a change to this agreement.

This requires an exception through existing support procedures, without a new acceptance screen.

### 6. MUST FIX — Terms 20.3, 20.4, 20.6 and 21.2 — Sexual harassment and assault cases

**Current wording**

> A claim of sexual assault or sexual harassment may be brought in court if you choose

Federal law refers to a qualifying **case** and also covers predispute joint-action waivers. The Second Circuit has expressly rejected the narrower reading that sends the remaining claims in such a case to arbitration. A platform offering private video calls should expect this issue to arise.

**Authority opened and read:** [9 USC §402](https://www.law.cornell.edu/uscode/text/9/402), [Diaz-Roa v. Hermes Law (2d Cir. 2026)](https://caselaw.findlaw.com/court/us-2nd-circuit/448616.html).

**Replace the last bullet of 20.4 with**

> At the choice of the person entitled to make it, neither this agreement to arbitrate nor any waiver of joint, class or representative proceedings in these documents applies to a case covered by the Ending Forced Arbitration of Sexual Assault and Sexual Harassment Act. A court decides whether that Act applies and how far it reaches. Other disputes that the law does not allow to be arbitrated may also be brought in court.

In 20.3 change the corresponding exception to

> whether and to what extent the federal law named in section 20.4 applies.

### 7. MUST FIX — Terms 20.6 and 20.11 — Public injunctions

**Current wording**

> that claim or remedy, and only that one, is decided in court after the arbitration of everything else is finished.

California prohibits agreements that effectively eliminate the right to obtain public injunctive relief. You sensibly provide a court fallback, but making a claimant first win a dispute about invalidity and then wait through every arbitration creates an avoidable challenge where immediate relief is needed.

**Authority opened and read:** [McGill v. Citibank](https://law.justia.com/cases/california/supreme-court/2017/s224086.html).

**Replace the final sentence of 20.6 with**

> Nothing in these documents waives a right to seek public injunctive relief that the law does not allow a person to give up. Where such relief cannot be decided in individual arbitration, either side may ask a court to decide it. The court may stay that part of the case where the law allows. All other arbitrable matters remain in individual arbitration.

Make 20.11 expressly subject to this wording.

### 8. MUST FIX — Terms 16.4, 17.1–17.5 and Host Agreement 18.6 — The exceptions need to follow every protection

**Current wording**

> ANY LOSS THAT COMES FROM AN INTERRUPTION OR A FAULT OF THE SERVICE

> This does not protect a person from liability that the law places on them personally for their own fraud or deliberate wrongdoing.

The first wording could exclude virtually every ordinary claim about Connect's own service, leaving little work for the monetary cap. The second gives individuals a narrower exception than the company gets in 17.3. California's Supreme Court has confirmed that even a damages cap cannot protect a party against liability for willful injury.

**Authority opened and read:** [California Civil Code §1668](https://law.justia.com/codes/california/code-civ/division-3/part-4/title-4/section-1668/), [New England Country Foods v. Vanlaw (2025)](https://law.justia.com/cases/california/supreme-court/2025/s282968.html).

**Replace the interruption bullet in 17.1 with**

> **ANY INDIRECT OR CONSEQUENTIAL LOSS FROM AN INTERRUPTION OR A FAULT OF THE SERVICE, OR FROM A FAILURE OF ANOTHER COMPANY'S SERVICE.**

**Add at the end of 17.3**

> This section applies to every exclusion, release, limit, agreement not to sue and restriction on remedies in these documents, including sections 17.5, 17.8 and 19. It applies separately to each protected person for that person's own conduct. Nothing excludes or limits liability for reckless conduct, a violation of law for which liability cannot be limited, or a remedy or payment that the law does not allow us to exclude or reduce.

Replace the last sentence of 17.5 with

> Section 17.3 applies to every person protected by this section.

### 9. MUST FIX — Terms 17.2 and 17.8 — One lifetime limit has no clear measurement date

**Current wording**

> It is not a limit for each claim, each event or each of them

> in the 12 months before the event that gave rise to the claim

Suppose a user recovers $100 in year one, then in year four suffers an unrelated loss when Connect has earned $5,000 in fees from them. The draft does not tell a court whether the remaining limit is zero, $4,900 or something else. A permanently exhausted remedy also makes the surrounding exclusions harder to defend.

**Authority opened and read:** [Sanchez v. Valencia Holding](https://law.justia.com/cases/california/supreme-court/2015/s199119.html). The measurement problem is also apparent from the two clauses themselves.

**Replace the aggregate-limit passage in 17.8 with**

> The limit in section 17.2 is one combined limit for all protected people and for both your roles. All claims arising from the same event or a series of related events share that limit, measured from the first such event. Amounts actually paid toward those claims count against it. Separate, unrelated events have their own limit. Section 17.3 always applies.

I would keep the $100 floor and the existing fee formula.

### 10. MUST FIX — Terms 19.4 — Charging a user for somebody else's subpoena

**Current wording**

> or someone you are in a dispute with asks us for records or evidence

This lets Connect bill a person who neither sought the evidence nor controlled the proceeding. It could also deter a genuine victim from pursuing a claim. Combined with the evidentiary rules and unilateral set-off, it is one of the least defensible provisions in the package.

**Authority opened and read:** [Sanchez v. Valencia Holding](https://law.justia.com/cases/california/supreme-court/2015/s199119.html).

**Replace the second sentence and the remainder of 19.4 with**

> If you ask us voluntarily to provide records or assistance for a dispute to which we are not a party, we may first agree with you in writing on reasonable charges for that work. Where a court or another authority requires us to provide evidence, we may seek reimbursement from the person responsible under the law or the order. You do not owe us merely because another person asked for evidence about you.

Change the corresponding short-version bullet to

> **A dispute with another user is ordinarily yours to resolve. We may charge for additional assistance you ask us to provide** (section 19.4).

### 11. MUST FIX — Terms 21.2, 21.5 and 22.4 — Court waivers do not stand on the same footing as arbitration

**Current wording**

> YOU AND WE EACH GIVE UP THE RIGHT TO A TRIAL BY JURY, AND THE RIGHT TO BRING OR JOIN A CLASS OR REPRESENTATIVE ACTION

California does not generally enforce advance contractual civil jury waivers in its state courts. The FAA protection enjoyed by an arbitration class waiver does not automatically protect a separate court waiver. Also, 22.4 promises “no class waiver” in its heading but expressly switches off only section 20.

**Authority opened and read:** [Grafton Partners v. Superior Court](https://law.justia.com/cases/california/supreme-court/2005/s123344.html), [AT&T Mobility v. Concepcion](https://supreme.justia.com/cases/federal/us/563/333/), [California Civil Code §1751](https://law.justia.com/codes/california/code-civ/division-3/part-4/title-1-5/chapter-1/section-1751/).

**Add to 21.2**

> The choice of court, the jury waiver and the waiver of class and representative proceedings are separate agreements. Each applies only where independently enforceable. The jury waiver does not apply in California state court. Neither waiver limits a right that applicable law preserves. Failure of either waiver does not affect the other or section 20.

**Add to 22.4**

> The choice of court and both waivers in section 21.2, and the restrictions in section 21.6, do not apply to you.

**Replace “Where we may also go” in 21.5 with**

> **Where either side may also go.** Either side may seek an order of the kind described in section 20.4 where the other lives or the harm is happening, and may have a decision enforced wherever the law allows. A claim for money may also be brought where the defendant lives. Section 22.4 takes priority.

### 12. MUST FIX — Host Agreement 5.1 and 11.1, Payment Terms 11.1 — Contributions weaken the payment-agent exemption

**Current wording**

> The contributor buys nothing: no call, no reward, no share and no right to a result.

This is excellent protection against promises to deliver a project, but poor evidence for a payment-processing exemption requiring the purchase of goods or services or payment of a corresponding debt. Calling Connect an agent and using Stripe cannot by themselves establish the exemption for a gratuitous transfer.

**Authority opened and read:** [FinCEN's payment-processor ruling](https://www.fincen.gov/resources/statutes-regulations/administrative-rulings/application-money-services-business-regulations-company-acting-independent), [California regulation 10 CCR §80.128](https://regulations.justia.com/states/california/title-10/chapter-1/subchapter-80/article-1/subarticle-2/part-2/section-80-128/).

**Add to Host Agreement 5.1**

> We offer a way to contribute to a project only where the payment arrangement for that kind of contribution is available and permitted. We may require a different payment arrangement for contributions, limit where they are offered, or stop offering them. This does not change who supplies a call or membership or when payment for it settles the customer's debt.

**Add to Payment Terms 11.1**

> Contributions are available only where we offer a payment arrangement for them. We may refuse a contribution or return it where that arrangement cannot be used.

**Important:** Keep contributions disabled until their actual payment flow has been cleared separately. No wording can turn a gift into payment for a service. Post-call tips have a better factual connection to a supplied service.

### 13. MUST FIX — Terms 6.3 and 18.4, Payment Terms 9.7 — Bank disputes

**Current wording**

> you will not ask your bank to reverse a charge that these Terms allowed

> If the bank decides against you, you still owe the charge.

The latter sentence can demand payment twice where the bank leaves the original charge in place. The broader language can also discourage proper billing-error and unauthorized-payment claims despite the savings language elsewhere.

**Authority opened and read:** [15 USC §1666](https://www.law.cornell.edu/uscode/text/15/1666), [15 USC §1693l](https://www.law.cornell.edu/uscode/text/15/1693l), [New York General Business Law §349](https://www.nysenate.gov/legislation/laws/GBS/349).

**Replace Terms 6.3 with**

> You promise that you may use the card you give. You must not knowingly make a false payment dispute or seek to recover the same payment twice. Nothing here requires you to contact us before exercising a right against your bank or card company.

**Replace the last part of Payment Terms 9.7 beginning “If the bank decides for you” with**

> A reversal does not by itself settle whether an underlying debt exists. We may recover an amount that remains lawfully owed, after crediting everything already paid or recovered. You never owe the same amount twice. We may recover a bank's dispute fee from you only where you knowingly made a false claim and the law permits recovery. Nothing here penalises a good-faith exercise of your payment rights.

In 18.4 replace “by having your bank take back a charge that these Terms allowed” with

> by knowingly making a false bank dispute

### 14. MUST FIX — Terms 17.7 and Host Agreement 9.4a–9.4b — Taking other people's money and bankruptcy set-off

**Current wording**

> we may take it from your earnings as a host before you collect them, after telling you as section 9.4 says, and pass on to the other host what is theirs.

> Taking what you owe into account is how your share is worked out, not a separate claim of ours against you.

A customer's debt to Host B and Connect's payment obligation to Host A are not automatically mutual debts simply because A is that customer. The clause also cannot establish bankruptcy recoupment merely by calling unrelated obligations one running account. This weakens both insolvency protection and the limited payment-agency account.

**Authority opened and read:** [11 USC §362](https://www.law.cornell.edu/uscode/text/11/362), [11 USC §553](https://www.law.cornell.edu/uscode/text/11/553).

**Replace 9.4b with**

> Where you also use the Service as a customer, we may set off amounts you personally owe us against amounts we personally owe you, after the notice and opportunity to object in section 9.4, where the law permits. We do not use earnings held for you to settle a debt to another host unless that payment is separately authorised and permitted by the applicable payment arrangements and law. We do not withhold a refund that the law requires us to return to its original payment method.

**Add to 9.4a and Terms 17.7**

> Any set-off, deduction or recovery is subject to applicable insolvency law, any stay or court order and any requirement that the debts be mutual. This agreement does not turn unrelated transactions into a single transaction for those purposes.

### 15. MUST FIX — Identity Check Notice 6a and Privacy Policy 10 — Washington health data

**Current wording**

> Nothing else that these laws call health data.

The Privacy Policy expressly acknowledges that health information users write may qualify. Washington also expressly covers qualifying biometric data. The decision to rely solely on a section of the identity notice rests on a genuine legal problem here.

**Authority opened and read:** [RCW 19.373.010](https://app.leg.wa.gov/RCW/default.aspx?cite=19.373.010), [RCW 19.373.020](https://app.leg.wa.gov/rcw/default.aspx?cite=19.373.020). The [Washington Attorney General's guidance](https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy) was available in search results, although the full page would not open.

**Replace the first three bullets of 6a with**

> - **What is collected:** measurements used in the identity and face checks, and information about health that people choose to put in a request, message, report, post or other text, where the law treats it as consumer health data.
> - **Where it comes from:** you, the companies carrying out the checks, and other users who supply information about you.
> - **Why:** to carry out the checks you consented to, provide the communication or other feature you requested, handle reports and meet legal duties, in each case only as the law permits.

Expand the recipients bullet to cover the recipients of those written details as described in Privacy Policy 4.

**Residual issue:** Washington requires a prominent homepage link to the consumer health data policy. Its Attorney General specifically calls for a distinct link and dedicated content. If the law applies, the existing decision cannot be cleared through wording alone. This is the one previously decided presentation issue I would reopen.

### 16. MUST FIX — Identity Check Notice 5 — The biometric destruction rule contradicts actual possession

**Current wording**

> if any such data ever came into our hands

> a picture from a face check that did not pass, if one ever exists, is destroyed when the report is closed

Section 3a and the fixed Face Check Notice already say the pictures pass through Connect's server. The hypothetical wording is misleading, and the failed-check exception creates an unnecessary retention period. Illinois requires destruction when the initial purpose is satisfied or within three years of the last interaction, whichever comes first.

**Authority opened and read:** [Illinois Biometric Information Privacy Act §15](https://law.justia.com/codes/illinois/chapter-740/act-740-ilcs-14/).

**Replace the Connect bullet in section 5 with**

> **By Connect:** The two pictures described in section 3a pass through our server's memory only for the comparison. We do not save them, whether the check passes or fails. We do not keep measurements of a face. If any picture or measurement is unexpectedly retained, our rule is to destroy it as soon as its permitted purpose is satisfied, and in every case no later than three years after your last interaction with us, or sooner where the law requires. The pictures held by Stripe and information processed by AWS are dealt with separately above.

This leaves the fixed Face Check Notice untouched and establishes the stricter rule for Connect.

### 17. MUST FIX — Payment Terms 4a.5 and 4a.6 — Charging an entire hour without a reliable attendance record

**Current wording**

> the price of that whole part where the record of who was connected is incomplete

Section 4a.5 gives a person discretion to determine the charge. Section 4a.6 instead makes the entire part a debt when payment fails. At the highest permitted price, a disputed 75-minute first part could mean **$12,500** without a complete attendance record.

**Authority opened and read:** [FTC Act §5](https://www.law.cornell.edu/uscode/text/15/45), [New York GBL §349](https://www.nysenate.gov/legislation/laws/GBS/349). The conflict is also internal.

**Replace the parenthesis in 4a.6 with**

> Where the attendance record is incomplete or contradictory, a person determines the amount under section 4a.5 from the reliable evidence available. A hold or request to the bank for a whole part does not establish that the whole part is owed. No amount is owed for time we cannot reasonably establish that you and the host were both connected.

### 18. MUST FIX — Payment Terms 10.4 and 15, Terms 23.2 — Renewal cancellation and material changes

**Current wording**

> It takes as few steps as joining did.

> at least 30 days before it takes effect

The first sentence is an unnecessary measurable guarantee. More importantly, New York requires notice of covered material renewal changes within a specific window of five business days to 30 days, while California requires notice of fee changes seven to 30 days beforehand. Your general 30-day minimum does not ensure either window is met, and acceptance must not obstruct cancellation.

**Authority opened and read:** [California Business and Professions Code §17602](https://law.justia.com/codes/california/code-bpc/division-7/part-3/chapter-1/article-9/section-17602/), [New York GBL §527-a](https://www.nysenate.gov/legislation/laws/GBS/527-A).

**Replace the second sentence of 10.4 with**

> You may also write to [SUPPORT EMAIL] to stop renewal if you cannot or do not wish to sign in. You do not have to accept a new agreement, settle another debt or give a reason to stop future renewals.

**Add to Payment Terms 15**

> A change affecting an automatic renewal is also subject to the notice, timing, cancellation and consent requirements of the law that applies to it. Where a separate notice is required within a particular period, that requirement applies in addition to section 23 of the Terms of Service. A change requiring your affirmative consent does not apply to your renewal until you give it.

Apply the same cancellation protection to monthly contributions.

### 19. MUST FIX — Copyright Policy 1–3 — DMCA notice and restoration procedure

**Current wording**

> A notice that leaves out one of these may not be acted on.

> Unless they tell us within 10 business days that they have gone to court, we may put the material back

A substantially sufficient notice can trigger a duty to help the sender complete it. The statutory counter-notice protection also calls for restoration within the applicable 10–14-business-day period unless the agent first receives notice of a qualifying court action. A mere statement about going to court is insufficient.

**Authority opened and read:** [17 USC §512(c), (d) and (g)](https://www.law.cornell.edu/uscode/text/17/512).

**Replace the first quoted sentence with**

> If a notice is incomplete, we may ask for the missing information. Where the Act requires us to help the sender complete a notice, we do so. Information identifying the work, the material and how to reach the sender need only be reasonably sufficient for those purposes.

**Replace the last paragraph of section 3 with**

> We promptly send a copy of a valid counter-notice to the person who sent the original notice and tell them that we will restore the material or access to it in 10 business days. Where section 512(g) applies, we restore it no earlier than 10 and no later than 14 business days after receiving the counter-notice, unless our agent first receives notice that the complainant has filed an action seeking a court order restraining the relevant infringement. We may keep material down for a separate lawful reason unrelated to that copyright complaint.

In counter-notice item 5 add “or that person's agent” after “the person who sent the notice.”

### 20. MUST FIX — Terms 7a.5 and 9.7, Copyright Policy 7, Privacy Policy 4.4 — Disclosure of private messages

**Current wording**

> where we believe in good faith that it is needed to protect a person from serious harm

> a report with its picture and its copy of messages

The Stored Communications Act has specific exceptions for disclosure of protected communications. A general belief that disclosure would help a claim, prevent fraud or address serious harm is not an unrestricted exception. Your own civil-subpoena paragraph correctly recognizes part of this problem.

**Authority opened and read:** [18 USC §2702](https://www.law.cornell.edu/uscode/text/18/2702), [18 USC §2703](https://www.law.cornell.edu/uscode/text/18/2703).

**Add to all three documents' disclosure provisions**

> Special rules apply to the contents of private communications. We disclose those contents only where a specific legal permission or requirement applies, including legally sufficient consent or valid legal process where required. For emergency disclosure to a government authority under United States law, we must in good faith believe that an emergency involving danger of death or serious physical injury requires disclosure without delay. A private dispute, a civil subpoena or our general interest in defending a claim does not by itself authorise disclosure of protected message contents.

### 21. SHOULD FIX — Terms 21.3 — A shortened period can expire before a person can bring the claim

**Current wording**

> within one year after the person bringing it knew, or should have known, of the facts behind it.

The discovery trigger is helpful, but a person can know the facts before a legal claim accrues or before a mandatory administrative procedure finishes. California and New York courts have refused shortened periods that prevent a reasonable opportunity to sue.

**Authority opened and read:** [Ellis v. U.S. Security Associates](https://law.justia.com/cases/california/court-of-appeal/2014/a136028.html), [Executive Plaza v. Peerless Insurance](https://law.justia.com/cases/new-york/court-of-appeals/2014/2-1.html).

**Replace the first sentence with**

> Where the law allows, a claim connected with these Terms or the Service must be started within one year after it has accrued and the person bringing it knew, or reasonably should have known, the facts behind it. The period is suspended during any legally required administrative process and any dispute procedure these documents require before the claim can be brought. It does not shorten a period that the law protects or deny a reasonable opportunity to bring the claim.

Keep the existing Texas, Florida and money-owed provisions.

### 22. SHOULD FIX — Terms 19.2 and 19.3 — Release of other users' conduct

**Current wording**

> This release does not cover a claim that we ourselves broke these Terms or the law.

A claimant can argue that the exception swallows the release simply by alleging negligent conduct by Connect. Conversely, the unqualified release might be read to cover a protected supplier's independent wrongdoing. Distinguish the source of responsibility.

**Authority opened and read:** [California Civil Code §1542](https://law.justia.com/codes/california/code-civ/division-3/part-1/title-4/chapter-6/section-1542/), [Leon v. Family Fitness Center](https://law.justia.com/cases/california/court-of-appeal/4th/61/1227.html).

**Replace 19.3 with**

> The release covers claims based on another user's acts or omissions. It does not release a claim to the extent that a protected person's own breach of an independent legal or contractual duty caused the harm. The limits in sections 16 and 17 apply separately to such a claim, subject to section 17.3. This release does not create any duty.

Keep the existing §1542 quotation. It is accurate.

### 23. SHOULD FIX — Terms 16.4 and Host Agreement 18.5 — Admission of knowledge of dangerous users

**Current wording**

> WE MAY KNOW THINGS ABOUT ANOTHER USER THAT YOU DO NOT (FOR EXAMPLE REPORTS, COMPLAINTS OR PAST BEHAVIOUR). WE HAVE NO DUTY TO TELL YOU, AND YOU WILL NOT CLAIM AGAINST US BECAUSE WE DID NOT

This is a sentence I would expect to see quoted prominently in a serious injury complaint. Section 230 does not necessarily protect an independently actionable failure to warn based on information obtained outside the publication of user content.

**Authority opened and read:** [Doe v. Internet Brands (2016)](https://law.justia.com/cases/federal/appellate-courts/ca9/12-56638/12-56638-2016-05-31.html), [47 USC §230](https://www.law.cornell.edu/uscode/text/47/230).

**Replace that bullet, and the equivalent host wording, with**

> **REPORTS AND ACCOUNT INFORMATION MAY BE INCOMPLETE, DISPUTED OR CONFIDENTIAL. WE DO NOT UNDERTAKE TO PROVIDE A BACKGROUND CHECK OR A PERSONAL WARNING ABOUT EACH USER. NOTHING HERE EXCLUDES A DUTY THAT APPLICABLE LAW REQUIRES US TO PERFORM.**

### 24. SHOULD FIX — Terms 17.6a — Evidence preservation

**Current wording**

> A request to us to keep a record must be in writing to [LEGAL EMAIL], must name the record, and binds us only if we confirm it.

> That a record was deleted in the ordinary way, or never existed, is not something you may hold against us.

A duty to preserve evidence can arise from reasonably anticipated litigation before anyone sends a formal request. The second sentence attempts to preclude a court's assessment of missing evidence and conflicts with the more sensible legal-hold language in Privacy Policy 7.

**Authority opened and read:** [Federal Rule of Civil Procedure 37(e)](https://www.law.cornell.edu/rules/frcp/rule_37).

**Replace both sentences with**

> Please send a request to preserve records to [LEGAL EMAIL], identifying the records and the matter concerned. A request does not by itself require us to keep records indefinitely. We preserve evidence where the law requires it, including where litigation is reasonably anticipated. Otherwise our ordinary retention and deletion practices apply.

### 25. SHOULD FIX — Host Agreement 7.7 — Unclaimed earnings may belong to another state

**Current wording**

> we will deal with it as the law on unclaimed property in [STATE] requires

US priority rules ordinarily look first to the creditor's last known address, with the company's domicile serving as a fallback. A choice-of-law provision cannot choose which state receives abandoned earnings. A sign-in also does not necessarily qualify as legally recognized contact concerning a particular payment.

**Authority opened and read:** [Texas v. New Jersey](https://supreme.justia.com/cases/federal/us/379/674/).

**Replace the corresponding passage and the last sentence of 7.7 with**

> We deal with unclaimed earnings under the unclaimed-property law that applies to them. That may require us to give notice and pay the money to a public authority, including an authority where your last known address was. We may use account activity as evidence of contact where the applicable law recognises it. A lawful payment to a public authority discharges our obligation to the extent the law provides.

### 26. SHOULD FIX — Host Agreement 3.2, 3.4 and 3.7 — Overstating independence

**Current wording**

> your price, within the lowest price the Service allows

> we do not judge your work

> declining a request has no consequence for you.

The first statement omits the maximum. The other statements invite impeachment through the rating-based suspension, automatic inactivity stop and refund decisions. California's employment test looks at actual control, the usual course of business and an independently established occupation.

**Authority opened and read:** [California Labor Code §2775](https://law.justia.com/codes/california/code-lab/division-3/chapter-2/article-1-5/section-2775/).

**Replace the three passages respectively with**

> your price, within the lowest and highest prices the Service allows;

> You decide how to conduct your calls. We do not provide professional supervision, prescribe a script or train you to perform your service. We may apply the marketplace rules on safety, attendance, ratings, payment and access described in this agreement.

> We require no minimum number of hours, calls or accepted requests. You may decline a request. Section 17.2b separately explains what happens when an inactive page is left open for requests.

These are stronger factual positions to defend. No contractual declaration alone settles worker status.

### 27. SHOULD FIX — Payment Terms 8.1, Host Agreement 4.2, Terms 7.5 and 9.1 — Three different descriptions of early termination

**Current wording**

> Time after that moment does not count.

> A customer is charged only for the time you were connected during the booked time

> If you are the customer and you end a booked call yourself, the price does not go down: you pay for your whole booked time.

All three are inconsistent with the more precise Payment Terms 8.3. A customer who waited ten minutes for a late host, then ended the call, does not necessarily owe the whole booked price. There is also an exception for a host absent when the customer ends it.

**Authority:** Direct comparison of the drafts. [New York GBL §349](https://www.nysenate.gov/legislation/laws/GBS/349) opened and read.

**Replace the last sentence of 8.1 with**

> The connection ends at that moment. Sections 8.2 and 8.3 decide whether any remaining booked time is charged.

**Replace the relevant part of Host Agreement 4.2 with**

> You are normally paid for time you were connected during the booking. Section 8.6 explains when the customer also pays for remaining booked time.

**Replace the corresponding statement in Terms 7.5 and the summary with**

> **If you end a booked call while the host is present, you normally pay for the remaining booked time too.** Payment Terms section 8.3 gives the exceptions.

### 28. SHOULD FIX — Payment Terms 9.3, Host Agreement 8.3 and 17.6, Privacy Policy 3 — Refund decisions and deadlines

**Current wording**

> The Service never refuses a refund by itself: where it does not decide this way, a person decides.

> every other request is answered by the host.

> We answer within 30 days.

> we answer in writing within 14 days.

A host can remain silent, in which case the ordinary charge applies without a person deciding the request. The two deadlines for reviewing the resulting financial decision also overlap. These are unnecessary factual promises for a claimant to disprove.

**Authority:** Direct comparison of Payment Terms 9.2–9.3, Host Agreement 8.3 and 17.6, and Privacy Policy 3. [FTC Act §5](https://www.law.cornell.edu/uscode/text/15/45) opened and read.

**Replace the statements about every other request in Payment Terms and Privacy Policy with**

> The automatic connection check can grant a refund. Otherwise the request goes to the host. If the host does not answer in time, the ordinary charge applies, subject to any review by Connect and the customer's legal rights.

**Replace the host response deadlines with**

> We aim to answer complaints within 14 days and reviews of connection-grade decisions within 30 days. Where the law requires an earlier answer, that time applies.

Keep the user's existing time to request review unchanged.

### 29. SHOULD FIX — Privacy Policy 8 and 4.3 — Absolute statements contradicted by the notice itself

**Current wording**

> card details and identity documents never reach our systems

> They may use your information only to do their work for us.

Section 2.3 expressly says the server receives document numbers and card details, and section 4.3 acknowledges that several companies act independently. The Privacy Policy being outside the contract does not protect Connect from a deceptive-practices claim about these statements.

**Authority opened and read:** [FTC Act §5](https://www.law.cornell.edu/uscode/text/15/45), [New York GBL §349](https://www.nysenate.gov/legislation/laws/GBS/349).

**Replace the first passage with**

> Stripe collects full card numbers and identity documents. Our systems receive the limited payment and identity information described in section 2.3, and the temporary face pictures described in section 4.2.

**Replace the opening sentence of 4.3 with**

> Where these companies process information on our instructions, they may use it only for the agreed work and as the law requires. Some also handle information independently for their own purposes, as described below.

### 30. SHOULD FIX — Payment Terms 12.2 and 12.3 — Assuming all calls are leisure services

**Current wording**

> A call is a service booked for a specific date and time for your own leisure.

> a call you cancelled late or did not come to counts as used

The first assertion conflicts with your own description of coaching and other potentially non-leisure services. Where statutory withdrawal applies, the ordinary contractual no-show rule cannot by itself establish the amount legally deductible for work already supplied.

**Authority opened and read:** [UK Trading Standards guidance on distance services](https://www.businesscompanion.info/en/quick-guides/distance-sales/consumer-contracts-distance-sales). I also checked the indexed text of [EU Consumer Rights Directive Articles 14 and 16](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A02011L0083-20260927), although the full consolidated page would not open.

**Replace the opening of 12.2 with**

> A call for a leisure activity booked for a specific date or period may fall within an exception to the 14-day cancellation right. Where that exception applies, section 6 governs cancellation. Where it does not apply, the following rules apply.

**Add at the end of 12.3**

> Where you exercise a statutory cancellation right, any amount deducted is limited to what the law allows for services already supplied at your express request. Our ordinary rules on missed calls and late cancellation do not increase that amount.

## What I checked and found sound

- **Liability cap.** The greater of $100 or Connect's retained fees is a reasonable starting structure. The explicit exceptions for fraud, gross negligence, deliberate wrongdoing, host earnings and unauthorized charges materially improve it.
- **Severability.** Sections 17.4, 20.11, 21.3 and 25.2 show careful drafting. They help substantially, although no severability clause can compel a court to save an agreement it finds fundamentally unfair.
- **Arbitration.** The individual opt-out, separate host opportunity, small-claims exception, local hearings, tolling, nonbinding test decisions and 180-day escape are meaningful protections. I would retain them. The express 45-day invoice provision is not inherently invalid merely because California has a statutory payment deadline measured from the due date.
- **Release.** The California §1542 quotation is current and accurate. The distinction between another user's conduct and Connect's own wrongdoing is worth preserving.
- **Payment agency.** Terms 5.2 and Host Agreement 5.1–5.3 correctly emphasize appointment and immediate discharge of the customer's debt, including if Connect fails to remit. That is particularly valuable.
- **Host independence.** Freedom to work elsewhere, choose customers, set hours, supply equipment and determine the substance of calls all support the intended relationship.
- **Section 230.** The distinction between hosting user content and adopting or guaranteeing its truth is generally well maintained. The moderation provisions do not themselves surrender that protection.
- **Privacy as notice.** Terms 1.3, 1.5 and 14 clearly separate the Privacy Policy from the contract. The two specific checks have their own consent language.
- **Face Check Notice.** I found no need to amend the fixed notice to make the recommended drafting corrections.
- **Previously decided points.** I would retain the prohibition on recording even by consent, the exclusion of money owed from the contractual limitation period, and the decision against a general loser-pays provision.

**My overall recommendation:** Keep the agreements' existing architecture. The greatest additional protection will come from removing the few provisions that make the otherwise defensible allocation of risk look oppressive, and from making the payment and privacy descriptions internally consistent. I would require resolution of findings 1–20 before publishing the affected provisions or enabling the affected features.
---

# What the builder did with this check (24 December 2026)

Astra (GPT-6.3 Astra) read the eight documents at commit `b6560c09`, on its own, and changed
nothing. Its answer stands above, whole. The founder's rule since the first review: the builder
decides what to take. Where Astra was kinder to users than the law requires, the stricter text
stays ("maximum protection"); where it showed that a clause was likely to be struck, was untrue
or contradicted another, the clause was changed.

**Taken, mostly in shorter words than proposed**

- 2 (Terms 20.7): the offer-to-settle rule no longer moves fees onto a customer; the arbitrator
  gives an offer the effect the law and the provider's rules allow. Three readers had named
  this the term most likely to be struck.
- 4, in part (Terms 1.4a, 17.6): a visitor agrees "as far as the law treats such use as
  agreement", and the records clause does not change who must show that an agreement was made.
- 5, in part (Terms 23.2): a person who does not want to accept new terms can cancel a booked
  call in time, or write to us, and we may cancel it without a charge.
- 6 (Terms 20.3, 20.4): the federal law on sexual assault and harassment disputes covers a
  whole case and the class waiver too; the text now says so.
- 8, in part (Terms 17.3, 17.5): the carve-outs of 17.3 reach every exclusion, release and
  limit and every protected person.
- 9, in part (Terms 17.8): which 12 months count when a claim comes from more than one event.
- 10 (Terms 19.4): a user pays for what he, or someone acting for him, asks of us; not for
  what the other side asks.
- 11 (Terms 21.2, 21.5, 22.4): the court waivers are separate agreements; either side may go
  to the other's home court for an order or for money; consumers in the United Kingdom and
  Europe are outside 21.2's waivers and 21.6.
- 12 (Host Agreement 5.1; Payment Terms 11.1): contributions only where a way to pay for them
  is offered and allowed.
- 13, in part (Terms 6.3; Payment Terms 9.7): nothing takes away a right against a bank or a
  card company; nobody pays the same amount twice.
- 14, in part (Host Agreement 9.4b): "as far as the law allows".
- 15, in part (Identity Check Notice 6a): the sentence "Nothing else that these laws call
  health data" is gone; it points to the Privacy Policy for what people write themselves.
- 16 (Identity Check Notice 5): Connect's own rule for face pictures now says what the code
  does (they pass through memory and are not saved) and is stricter.
- 17 (Payment Terms 4a.6): an incomplete record is decided as 4a.5 says.
- 18, in part (Payment Terms 10.4, 15): "as few steps as joining did" is gone; a change to a
  renewing payment also follows the law on such payments.
- 19 (Copyright Policy 1, 3): an incomplete notice, and when material goes back, as the Act
  says.
- 20, in part (Terms 9.7): the user's consent for what messages say, "only where the law
  allows".
- 22 (Terms 19.3): what the release covers and what it does not.
- 24, in part (Terms 17.6a): "as far as the law allows".
- 25 (Host Agreement 7.7): the unclaimed-property law that applies, which can be the law of
  the host's last known address.
- 26 (Host Agreement 3.2, 3.4, 3.7): the highest price is named; "we do not judge your work"
  and "declining a request has no consequence" are gone, because the ratings and the stop
  after long silence contradict them.
- 27 (Terms 7.5; Payment Terms 8.1; Host Agreement 4.2): each now points to the exact rule on
  a call ended early.
- 28, in part (Host Agreement 17.6): "we aim to answer".
- 29 (Privacy Policy 4.3, 8): two absolute sentences the policy itself contradicted.
- 30, in part (Payment Terms 12.2, 12.3): a call is "normally" for leisure; the law of the
  country can let less be kept.

**Not taken, and why**

- 1 (many claims at once): if the provider will not run the staged process, the claims go to
  court. That way out is deliberate. Without it, thousands of single arbitrations with a fee
  each are the larger danger. A licensed lawyer should weigh it (lawyer file, section 118).
- 3 (Terms 21.6): kept, since it stands under "as far as the law allows"; one sentence added
  that relief the law does not let a person give up stays.
- 7 (public injunctions): the clause that sends only that remedy to court after the
  arbitration is the common answer to the McGill decision, and it has a fallback.
- 8, the first part (Terms 17.1): the exclusion of loss from an interruption stays as wide as
  it is; the cap and 17.3 stand beside it.
- 9, the rest: one limit for all claims together stays.
- 13, the rest: the amount stays owed after a bank wrongly decided for the customer, and the
  bank's dispute fee "as far as the law allows".
- 14, the rest: the one running account between a host and Connect stays; it already gives
  way to the law on insolvency.
- 15, the separate page for Washington: the founder decided on 4 December 2026 that there is
  none. Astra would reopen that decision; it is recorded here and in the lawyer file.
- 21 (the one-year time limit): the research of the first round stands; section 20.8 already
  pauses the time while the required notice runs.
- 23 (the sentence "WE MAY KNOW THINGS ABOUT ANOTHER USER THAT YOU DO NOT"): this is the
  founder's own clause (plan 46). Astra warns that a claimant would quote it in a case about
  an injury; a licensed lawyer should weigh it.
- 28, the rest: the 30 days for a refund decided by the grades is asked for by privacy law.
