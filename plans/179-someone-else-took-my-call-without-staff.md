# Plan 179: "Someone else took my call", decided by the app and not by staff

**All three parts are built, 25 December 2026:** the money, the one face check, and the second report with a
hold that cancels nothing. It changes plans/62-stand-in-hosts.md (parts 1 and 4). The sections "Part 1 as built",
"Part 2 as built" and "Part 3 as built" below say what was settled while building.

**The founder, 25 December 2026**, after reading how such a report is handled today:

- "I think we should have an automated process for this instead of staff closes the report. how about just 1 time
  check in the host's next call. if the host passes, the problem is marked resolved with reason stated. If Stripe has
  deleted it by the time a report comes, then we have the host redo the ID check before the next call."
- On the second report: "there should be some time limit. maybe within 3 calls? so after the first report, if the next
  call, or the next next call someone else say the same, then we count it as second and pause the account? if not,
  then the count resets?"
- On the money: "shouldn't we automate this process? if the call ended early by the customer (maybe within 5
  minutes?) then the automatic refund (or release hold?)", and: "if someone reports that the person who showed up was
  not the host, then this same customer stayed and talked a long time, that seems to be fraud".
- Shown Astra's numbers and mine: "2 minutes is too short. I think 3 minutes. the rest you can do what you think is
  the best. take what you think is the best. if a host got paused, I don't want the host's appointments or her
  existing members to get canceled. because a customer could do this maliciously".

So four things are the founder's own: no staff decision, one face check at her next call (or a new ID check when
Stripe has no picture), **3 minutes**, and a pause that cancels no appointment and no membership. Every other number
and detail below is mine, taken after Astra's reading of the founder's ideas (25 December 2026), and the founder can
change any of it. Maya is the host, Sam and Lena are customers.

## Today (plans/62, as built)

- Sam was in a call together with Maya and reports "Someone else took my call". Staff are emailed at once.
- **Money.** Sam's charge for that call waits. Staff see how long the two were in the call together and press
  "Someone else took this call" (Sam pays nothing, Maya earns nothing) or "The host took this call" (charged as
  usual). With no decision 3 days after the call, or 1 day before the card hold runs out, the hold is let go and Sam
  is never charged. So a customer who lies gets a free call whenever nobody decides in time.
- **Face check.** While the report is open, Maya must pass a face check before EVERY call, until staff close the
  report.
- **Second report.** A second such report from a different customer pauses Maya's whole account at once
  (`pauseForStandIns`, `src/lib/safety/reports.ts`). That pause ends her waiting requests, cancels her coming calls
  and pauses her memberships (plans 52 and 53). Only staff can lift it. So two customers who lie together cost an
  honest host her booked calls.
- There is no limit on how long after a call such a report can be made (`standInRefusal`,
  `src/lib/safety/stand-in.ts`).

## Part 1: the money of the reported call

1. **The app decides, by the time the two were in the call together. (founder; "time together" is mine)**
   - **3 minutes or less together:** Sam is not charged. A hold is let go; money already taken is refunded in full;
     a member's minutes come back. Maya earns nothing for that call.
   - **More than 3 minutes together:** the call is charged as usual. The report still counts for parts 2 and 3.

   The founder said "ended early by the customer". I count the time together instead, whoever ended the call: it is
   the number the staff card already works out (`standInCard`, `togetherSeconds`), and it also covers Sam when the
   stand-in hangs up on him. A host cannot gain from it, because she earns nothing for such a call.
2. **When. (mine)** As soon as the call's record is final. At the moment of the report it often is not (the room's
   last messages are still coming in), so the charge waits as today until then, and never longer than today's
   cut-off. If the record never becomes final or does not add up, the hold is let go at the cut-off as today.
3. **The report can be made for 24 hours after the call ends. (mine, from Astra)** Today there is no limit. With an
   automatic refund, a report weeks later would take money back from a host with nobody looking.
4. **What Sam reads. (mine)** The line on the report form changes from "…you are not charged while Connect looks into
   it" to the rule itself: "A report does not change what this call is charged, with one exception: if you report
   that someone else took your call and you were in the call together for 3 minutes or less, you are not charged."
   The thank-you says which of the two it is when the record is final already, and otherwise "We will email you
   whether this call is charged." The two emails of today stay ("You are not charged for this call." / "This call is
   charged as usual."), without "We looked into it".
5. **The two staff buttons for the money go away. (follows from the founder's "automated")** Staff keep their own
   refund page for a case somebody writes in about.

## Part 2: one face check

6. **Once, before the next call she enters. (founder)** Booked call or "Call now". If she passes, the report closes
   by itself with the reason written on it: "Maya passed a face check before her call on 26 December." (founder:
   "marked resolved with reason stated"; the sentence is mine).
7. **If she does not pass. (as today)** Three tries for that call. After the third she cannot enter it, that
   customer is not charged, and she is asked again before her next call. The report stays open. The founder gets
   one email as today, with nothing to decide.
8. **Stripe has no ID picture any more: a new ID check before her next call. (founder)** A passed new ID check
   closes the report too ("Maya passed a new ID check on 26 December."): Stripe's check compares her face with her
   ID, which is the same proof. It only counts when it is the same person as her first check, by the rules of
   plans/86-one-id-one-account.md (the same mark of the ID). **For the builder:** read plan 86 first; a renewed
   passport gives a new mark, and what happens then must be decided there, not guessed here.
9. **A pass says nothing about the earlier call. (mine and Astra's)** It never changes the money of the reported
   call (part 1) and never takes the report out of the count (part 3). Otherwise a creator who sent her manager
   takes one call herself and everything is forgotten.
10. **A host in the EU or the UK who says no to the face check (founder, 30 November 2026, unchanged):** staff
    compare by eye. This is the one place that still needs a person. The staff card keeps one button for it, "I
    compared: it is her", which closes the report. The money is decided by part 1 all the same.
11. **The email to Maya when a report opens (plans/62, decision 33)** says "before your next call" instead of
    "before each call".

## Part 3: the second report, and a pause that cancels nothing

12. **The window. (the founder's idea; the numbers are mine, from Astra)** After a first report, a report from a
    DIFFERENT customer counts as the second when it comes within Maya's next **10 calls** or within **90 days**,
    whichever ends first. After that the count is back at zero. The founder's "3 calls" can be over in one afternoon
    for a busy host; 10 calls give her customers a real chance to notice, and 90 days keep a host with one call a
    month from being followed by an old report for a year. A call counts when the two were really in it together.
    As today, only reports about calls with a price count. A report counts whatever part 1 did with the money and
    whatever the face check said (decision 9).
13. **What the second report does: "on hold", not the account pause. (founder: no appointment and no membership is
    cancelled)** From that moment Maya takes nothing NEW: no new requests, no new bookings, no "Call now", no new
    members, "Available now" off. To other people her page says what it says for a host who is not taking calls.
    **Nothing she has is touched:** her booked calls stay, her waiting requests stay (she can answer them once the
    hold is lifted; until then they run out as usual), her memberships and monthly contributions run on, no money
    moves. As a customer of other hosts she is not affected at all.
14. **It lifts by itself when she passes a face check. (mine, from Astra)** She does not have to wait for a call:
    the notice on her Home and Hosting pages has a button "Do the face check", on the website and in both phone
    apps. With no ID picture at Stripe: a new ID check, as in decision 8. So an honest host who was reported by two
    people who lie is back within minutes and has lost nothing.
15. **After the lift: one more face check, before her next call, then everything is normal. (the number is the
    founder's limit)** Astra proposed a check before each of her next 5 calls; the founder, 25 December 2026: "so 5
    face checks? that is too much". One check at the door of her next call is what a first report asks for too
    (decision 6), and it shows she is the one who takes that call, which the check from her own pages cannot. The
    count starts from zero.
16. **What she is told. (as today)** One email and the notice, in general words ("customers told us that someone
    other than you took their calls"), never who or how many. The founder gets one email, with nothing to decide.
17. **A host who never passes.** Her booked calls stay on her calendar, and she cannot enter them without the face
    check. **For the builder to check:** such a call must count as missed by her under
    plans/99-host-misses-calls.md, so that after two in a row she is paused as a host by that rule, which gives her
    members their unused money back. If it does not count today, make it count; no new rule is needed.
18. **EU or UK host who says no (decision 10):** staff lift the hold after comparing by eye.
19. **Staff's own buttons stay.** "Pause" and "Suspend" on the report card are still there for a case staff find by
    themselves. The app no longer uses the account pause for this reason.

## What changes in the code (pointers for the builder, not a full list)

- `src/lib/safety/stand-in.ts`: the 24-hour limit in `standInRefusal`; the money step that reads the time together
  once the record is final (in the place of `giveCallBack` and `chargeAsUsual` being pressed by staff);
  `standInReporters` counts by the window of decision 12.
- `src/lib/safety/reports.ts`: `pauseForStandIns` sets the hold of decision 13 instead of `pauseByItself`.
- `src/lib/safety/face-check.ts` and `src/lib/video/enter.ts`: when a check is needed (once; at her next call
  after a hold; to lift a hold), a check started outside a call, closing the report on a pass.
- The hold itself: one mark on her host profile, read where `callsPausedAt` is read to refuse something new
  (`src/lib/booking/bookings.ts`, `now.ts`, `now-slide.ts`, `membership/join.ts`), and nowhere that cancels or pays
  back. It must not reuse `callsPausedAt`: that one cancels her coming calls and pauses her members.
- The admin report card: the two money buttons go, "I compared: it is her" comes (decision 10).
- The phone apps: the notice with its button, the report form's line, the face check from the Hosting screen.
- Words: the Face Check Notice and the Payment Terms get new versions (docs/for-the-lawyer.md, section 126). No
  email is sent about a changed agreement.
- Check scripts: `scripts/stand-in-check.ts` and `scripts/face-check-check.ts` change with it.

## Settled from the code before building (the builder, 25 December 2026)

The plan left three things to be read in the code first. What was found, and what the build does.
All of it is mine, and the founder can change it.

**A. A second ID check (decision 8, plans/86).**

- Today nobody who has passed can start another ID check: `startNumberedCheck`
  (`src/lib/safety/identity.ts`) refuses with "passed already". So the build adds one mark on her
  host profile, "a new ID check is asked for". While it is set she can start a check again, within
  the three tries every person has. With no try left she writes to support.
- **When it is found out.** Right after such a report is saved, the app looks once whether Stripe
  still has the picture of her face. If not, the mark is set at once, and her one email and her
  pages say "do the ID check again before your next call". If that look could not be made, the
  door of her next call finds it out, as today.
- **The same ID.** The same passport gives the same mark (plans/86), and that mark is hers already,
  so the new check passes as a check, closes the report with its reason and lifts a hold.
- **A renewed passport, or another document.** Plans/86, decision 16, takes it as a new ID and
  compares nothing ("accept the gap"). The app cannot tell Maya with a new passport from Tom with
  his own. So such a check passes as her ID check, as plans/86 says, but it does **not** close the
  report by itself and no face is compared with its picture yet. Staff get one email to compare by
  eye, and "I compared: it is her" closes the report; from then on the new picture is the one a
  face check compares with. Until then she cannot enter her calls, as today when Stripe has no
  picture. The same holds for a first check from before plans/86, which has no mark to compare.
  This is a rare case of a rare case, and the second place that needs a person.

**B. A call she could not enter (decision 17, plans/99).**

- It counts as missed today when she never passes and the customer waits in the room: the record
  shows him there and her for zero seconds (`judgeCall`, `src/lib/missed-calls/rules.ts`).
- It does **not** count today after a third failed try before the start: Connect cancels that
  call at no charge, and a cancelled call says nothing about her. The build makes that one case
  count: a booked call Connect cancelled because of her last failed try is a missed call. No new
  rule: two in a row pause her as a host, and she can lift that pause herself the first time.

**C. The hold's own mark (decision 13).**

- One new column on her host profile, `on_hold_at`, and one helper that answers "is she taking
  anything new?" (the pause of plans/99, or this hold).
- **Read where something new is refused:** whether she can be asked or booked (`offerOf` and
  accepting a request, `src/lib/booking/bookings.ts`), "Call now" and "Available now"
  (`now.ts`, `now-slide.ts`, `src/lib/app-door/now.ts`), a new member (`membership/join.ts`), a
  member's new booking (`membership/access.ts`), "book again" after a call
  (`call-page/results.ts`), and the reminder that tells a member to book
  (`notifications/membership-reminders.ts`).
- **Not read where the pause of plans/99 cancels or pays back:** what a late cancelling costs
  (`payments/cancel.ts`), a member's month at its end (`membership/close.ts`), and all of
  `missed-calls/`.

**D. Smaller things the plan did not say.**

1. *The money's own mark.* A report can close (a passed face check) before its call's record is
   final, so "is the money decided?" cannot be read from the report being closed. Two new columns
   on the report: when the money was decided, and how ("not charged", "charged as usual",
   "nothing left to charge").
2. *A record that does not add up, or never becomes final.* A hold is let go at the cut-off, as
   today. Money that was already taken stays taken: nothing is given back without a record that
   shows 3 minutes or less. The customer can write to support, and staff have their refund page.
3. *The 24 hours* count from the call's booked end, with any time that was added.
4. *The window's "a call counts".* A call of hers that was not cancelled and whose room both
   people entered. The second report's own call is one of "her next 10 calls".
5. *Where the count starts.* At the last lift of a hold (decision 15), and, as today, at the last
   pause staff lifted.
6. *One check after a hold needs no mark of its own.* The check she starts from her own pages
   lifts the hold and closes nothing. The second report is still open, so the door of her next
   call asks for the one check, and that pass closes it. A pass at the door lifts a hold too, so a
   host who simply goes to her next booked call does one check, not two.
7. *A face check outside a call* is one more line in `face_checks`, with no call on it.
8. *No email when a report closes by itself.* The customer's one email is the one about the money
   (decision 4), as few emails as possible.
9. *The words of a refund and of a hold that was let go* no longer say "Connect found that
   someone other than the host took this call". They say what happened: the customer reported it,
   and the two were in the call together for 3 minutes or less.

**E. How it is built: three pull requests, each standing alone.**

1. *The money* (decisions 1 to 5), with the new version of the Payment Terms. Staff's two money
   buttons go. Until part 2 is merged, staff close such a report with one button, "I compared: it
   is her" (decision 10), and the face check is still asked before every call.
2. *The one face check* (decisions 6 to 11, A and B above), with the new version of the Face
   Check Notice.
3. *The second report and the hold* (decisions 12 to 19, C above); the Face Check Notice of part
   2 is corrected in place for the check that lifts a hold, since it was never online.

## Astra's reading of the plan before any code (25 December 2026)

Astra (gpt-6.3-astra, high effort, read-only) read the plan and the code it touches and found 15
points. Astra only checks; which points are taken is mine. Its verdict was "not yet: settle the
automatic refund and the new ID first". Both are settled below, so the build starts; Astra reads
the code of each part afterwards.

**Taken, for part 1 (the money):**

1. *A report that was let in on a guess.* When Sam reports seconds after the call, a connection
   with no "disconnected" yet counts as lasting until now (`attendance/together.ts`, on purpose).
   So Sam can leave, Maya can arrive, and his report is accepted although they never met. Staff
   used to catch that. Now: once the record is final, the same question is asked again. If the two
   were never in the room at the same moment, the report closes by itself with that reason, the
   call is charged as usual, it asks for no face check and it does not count.
2. *"Final" means what the money code means:* the wait after the room's end is over AND the room
   is written down as closed (`payments/owed.ts`), not the clock alone.
3. *The money step is tried again and again by the helper* until nothing of the call is in
   between (a charge on its way to Stripe, a refund Stripe has not answered). Only then is the
   outcome written and the customer's one email sent. A refund Stripe answered with "failed" is
   tried again on the next round, under a new number.
4. *A charge the customer's bank has disputed* is not refunded as well: the bank decides it
   (plans/47). The outcome is written as "with his bank", and no email is sent.
5. *A part of a "Call now" that is paid for afterwards and has no hold* had no cut-off: with a
   record that never adds up it would wait forever, and Sam could not book meanwhile. Such a part
   is closed 3 days after the call's end, like a hold. This corrects D2 above for these parts.
6. *A refund the app decides has no person who decided it:* the refund's "decided by" may be
   empty.

**Taken, for part 2 (the face check):**

7. *A new ID with another mark never becomes the picture to compare with by itself* (A above
   says so; made exact): while staff's comparing by eye is waited for, every face check is
   refused, so nothing reads the new picture.
8. *Three tries of its own for a new ID check that was asked for,* counted from the moment it
   was asked for. A host who needed all three tries the first time would otherwise have none.
   Her identity page and the phone apps show the check again while it is asked for.
9. *"Stripe has no picture" only when Stripe clearly says so* (the check or its picture is gone).
   A key that may not read the picture, or any other refusal, is "the check cannot be made just
   now", staff are told as today, and she is NOT sent to a new ID check.
10. *The call Connect cancels after her third failed try gets its reason written on it,* so that
    plans/99 can count it as missed (B above).
11. *A new ID check stands for the face check that was due.* On hold: it lifts the hold and
    closes nothing, and the door of her next call asks for the one check (with the new picture).
    Not on hold: it closes the report.

**Taken, for part 3 (the hold):**

12. *The old account pause must not fire through the back door.* Reports of this reason are
    taken out of the general count "five complaints from different customers"
    (`safety/auto-pause.ts`); otherwise two customers who lie, on top of three other complaints,
    still cancel her calls.
13. *The hold shows no sentence of the plans/99 pause to her members* ("your unused money comes
    back", "no renewal"): their months run on, and so do their payment reminders.
14. *The moment of the last lift is kept* (the count starts there), in a column of its own.
15. *A "Call now" request that is ringing when the hold begins* ends as it does when she
    switches herself off. Her other waiting requests stay; "Accept" is refused until the hold is
    lifted.
16. *A person whose joining as a member was begun before the hold and paid after it:* looked at
    when part 3 is built; it follows what the plans/99 pause does in the same case.

**Not taken:** nothing was refused outright. Where Astra asked for more machinery than the rule
needs (a "pinned" ID check in point 7, a separate worker in point 3), the simpler form above is
built: a refusal while the comparing waits, and one more round in the helper that exists.

## Part 1 as built (25 December 2026)

What the plan said is built as it stands. These points were settled while building, all of them mine:

1. *A report from the call's room before its booked start.* The room opens five minutes early, so Sam can report
   from it before the call has begun. His report blocks Maya, and a block cancels a call that has not started. Such a
   call costs what cancelling costs (plans/143), decided at once: the 3-minute rule is for a call that took place.
2. *A call with no price* has no money to decide. The thank-you says "Nothing is charged for this call." and no
   email follows.
3. *A charge Sam has disputed at his bank* is not given back by the app: the bank decides it. The report says "with
   his bank", and no email is sent.
4. *A record that becomes final only after the cut-off.* Money that nobody decided by the cut-off is let go, as
   today, also when the record later shows more than 3 minutes together. Sam is then told "Nothing is charged for
   this call."
5. *The Host Agreement gets a new version too* (sections 7.4 and 8.3), not only the Payment Terms (section 8.6):
   both said "a person at Connect decides".
6. *Both texts say how to disagree:* write to support within 60 days of the call, and a person looks at it. This
   follows decision 5 (staff keep their refund page for a case somebody writes in about).
7. *The email about the money* has the subject "Your report R-12: the charge for the call" and one sentence. It is
   sent only when the thank-you could not say it already.
8. *Staff's review list* no longer shows a payment that waits for such a report: there is nothing for staff to
   decide. The report's card shows what the app decided.
9. *The time together is counted from the moment the room opens,* five minutes before the booked start, to its
   closing: one number for "may he report" and for the money. Counted in the booked time only, a customer who met
   Maya for four minutes before the start and then stayed away would have had the whole call free. (Found by the
   automatic security check on the commit.) The staff card shows the same number.
10. *How often the helper looks:* about once a minute at the reports of the last three hours, and once an hour at
    all that are still undecided, until nothing of the call is in between (a refund Stripe has not confirmed, say).
11. *When the app cannot finish it:* a refund Stripe will not make, or a step that has no answer a week after the
    call. The report then says "by hand", every admin gets one email with a link to the report, and the app stops
    trying. The customer gets no email from the app for it; staff's own refund tells him. The host's share of
    that call stays held until staff press "I finished the money" on the report's card.
12. *The money step runs after the block that follows the report.* The block ends a membership and cancels a call
    that has not started; the money step sees both.
13. *The host cannot collect a charge of the reported call* while the app has not decided its money.
14. *Reports from before this change keep the handling they were made under,* open ones too: the app never gives a
    call back by itself for them.
15. *The host and the money.* She gets no email about the report, and while it waits her call's page says only that
    Connect is looking into the call. Once the app has let the money go or given it back, the call's page shows
    both of them why: "The customer reported that someone else took this call, and the two were in it together for
    3 minutes or less." (Plans/62 showed her staff's finding in the same place.)

**Astra's reading of the code (commit ee597c33, 25 December 2026): 11 points and 4 on the check script.** Taken:
a refund that fails for good no longer loops (11 above); an unheld part of a call paid for afterwards is closed
past the cut-off whatever the record says by then; "with his bank" is written only when nothing else of the call
is open, payment by payment; a charge cannot be collected while its report is undecided (13); a member's time in a
month he disputed is left to the bank; old reports (14), and their outcome read from what stands on the payments;
a free call let in on a guess still closes by itself; the app's refund no longer carries the ground "mistake, fraud
or broken rule"; the money step after the block (12), so a member is not told he can book time in a membership his
own report has just ended. On the script: the overlap and not either person's own time, only refunds that
succeeded, a closed report decided by the helper, the hand-over to staff. Not taken: rewriting the report when a
refund Stripe had confirmed fails weeks later (the step that exists for every refund of the app undoes it and
marks it; the report's line stays); a check of where a member's given-back money lands (the membership's own
checks cover it); hiding the reason from the host on the call's page (15 above). No second round: the points were
edge cases of rare cases, and the answer to the rest is the hand-over to staff.

**CodeRabbit's review of pull request 698 (25 December 2026): 5 points on lines and 4 wider ones.** Taken: the
button "I finished the money" stands in a list of its own on staff's page, "Money the app could not finish", so it
is still there when staff closed the report first, and staff's email links to it; it is refused while a charge or
a refund of the call is on its way; pressing it sends the customer his one email. A refund has an email of its
own, so "you are not charged" is not emailed a second time beside it. A refund that fails because the customer
went to his bank meanwhile is "with his bank", not staff's. A part with no hold that an old report had marked
(only staff's two buttons could decide it) is closed without a charge by the helper's hourly round. Both agreement drafts and their
summaries now say that a person finishes a refund the app cannot make. Not taken: old and new code running on
one database at once (the site runs one copy); a thank-you lost on its way after the money was decided (the
call's page says the outcome); a second sentence on the thank-you for "with his bank" (he hears from his bank).

**The automatic security check on the commits: four points, all taken.** The time together is one measure from
the room's opening (point 9 above). A report that says "by hand" keeps the host's share held. Staff SAY how they
finished it, and the app checks it against the call's payments: "I finished the money" is taken only when nothing
of the call is taken any more, and "The charge stands" only while money is taken; so a refund that failed is
never turned into "charged" by one press, and money staff gave back outside the app leaves the share held. And
no mark is taken off a payment in bulk by the database change: such a part is closed without a charge.

Where: `src/lib/safety/stand-in-rules.ts` (the rule, with its tests), `stand-in-money.ts` (the step and the helper's
round), `stand-in.ts`, `reports.ts`, `worker/closer.ts`; `drizzle/0159_stand_in_money.sql`;
`src/legal/documents/payment-terms/2026-12-25.ts`, `host-agreement/2026-12-25.ts`. The phone apps needed no change
of their own: they show the sentences the website's server sends them.

## Part 2 as built (25 December 2026)

Decisions 6 to 11 are built as they stand, with A and B and Astra's points 7 to 11. These points were settled while
building, all of them mine:

1. *The reason on the report* reads "Maya Lee passed a face check before the call on 26 December 2026." (or "passed
   a new ID check on …"). It names her by her page's name, gives the year, and says "the call" where the plan's
   sentence said "her call": the app does not know how a host wants to be spoken of. The day is the day by UTC.
2. *One pass closes every open report of this kind about her,* not only the oldest. Nobody is emailed when a report
   closes this way: the customer's one email is the one about the money (part 1).
3. *The report keeps a mark of how it closed* (`passed_check`: "face" or "id"). That is how such a report still
   counts toward a second one (decision 9) although it is closed.
4. *"Stripe has no picture" is only what Stripe clearly says* (Astra's point 9): Stripe marks the check as redacted
   (its word for "personal data deleted"), the check has no picture of a face on it, or Stripe answers that the
   check or the file does not exist. A key that may not read the picture, or Stripe not answering, is "the check
   cannot be made just now": staff are told as before, and she is not sent to a new ID check.
5. *When it is found out:* in one look right before the report is saved, or, when that look could not be made, at
   her first try of the face check. From then one mark on her host profile says "a new ID check is asked for"
   (`new_id_asked_at`). Her email then says "Please do the identity check again before your next call", the door of
   a call says the same, and the face check's page shows one button, "Do the identity check", which leads to her
   identity page and back.
6. *Her identity page shows the check once more,* with three tries of its own, counted from the moment it was asked
   for. Everywhere else she still counts as a host with a confirmed ID: she can be booked, and her page stays as it
   is. Only entering a call waits.
7. *The same ID* (the same mark, plans/86) closes the report with its reason. *Another ID,* or a first check from
   before IDs were marked: the check passes as an ID check, staff get one email, and until staff press "I compared:
   it is her" she cannot enter her calls and no face check is made with the new picture. After that press the new
   picture is the one a face check compares with. This holds for every further ID check of a host that passes,
   asked for or not: one that was still open at Stripe and finishes after the report closed, with another person's
   ID, never becomes the picture by itself. And a check she began before she was asked is no new proof: it closes
   nothing, also with the same ID.
8. *The ask ends with the report.* When no report of this kind about her is open any more (the record showed the
   two never met, or staff compared by eye), a new ID check is no longer asked of her.
9. *The call Connect cancels after her third failed try* (B, Astra's point 10): its reason is not a new column.
   The step that cancels writes the reason on the call's booking ("the host did not pass the face check", shown to
   nobody), and the missed-call rule reads exactly that. A booked call of this kind counts as missed; a "call now"
   still counts neither way; a call Connect cancelled for another reason says nothing, whatever her tries were.
10. *The words.* The door says: "Before you enter this call, please do a quick face check. A customer told us that
    someone else took one of your calls. One check that passes is enough." The email's subject is "A face check
    before your next call". All of it is English only, like every new sentence.
11. *The agreements.* The Face Check Notice and the Identity Check Notice (section 3a) get new drafts, named for 26
    December 2026 (the day by UTC), because their last drafts were on the live site. The Host Agreement's draft of
    25 December (sections 2.7 and 17.2a), which was never on the live site, is corrected in place. The Privacy
    Policy and the Terms of Service are not changed in this part: what they say ("asked for a face check before
    calls while such a report is open") stays true, and both get a new version with part 3, where the pause
    changes. Nobody is emailed about a new version.
12. *The phone apps* needed no change of their own: they get the door's sentence and the page to open from the
    website's server. Their button still reads "Do the face check" when what waits is the ID check; it opens the
    website's page, which leads on.

13. *The last failed try stands for that call.* A pass at the door of another call closes the report and does not
    open the call she used her three tries on.
14. *A report the finished record disproves does not count,* also when her own passed check had closed it first:
    it gets the reason "the two were never in the call together" in the place of the pass.
15. *Staff's press "I compared: it is her" counts for the new ID check their page showed.* If she did another one
    since, the press is refused and staff compare again.

**Astra's reading of the code (25 December 2026): "not yet", 14 points.** Taken, 11: a second ID check with
another ID that finishes after the report closed (point 7 above); a check begun before she was asked; no picture
is fetched for a report, and Stripe is asked only for a report that will be taken; a disproved report that a pass
had closed; a pass counts only while the picture it was compared with is still that of her newest passed ID
check; a late answer from Stripe asks nothing of her once no report is open; the last failed try stands; the
cancel reason on the booking; a missed call waits while an earlier call of hers is still running; the new check
keeps its own three tries when staff set her first check aside; the face check's page reads itself anew when what
is asked of her changed. Not taken, 3: a report that opens in the very moment she enters a call (that gap was
there before this plan, lasts a moment, and she is asked at the call after); a new ID that Stripe refuses as
"already linked to another account" (staff's case, as for any host); an email to staff for each time Stripe does
not answer (an outage passes by itself). Its five points on wording are all taken, and four of its six points on
the check script; the two that need Stripe's real form or a real browser on Amazon's screen are not.
**The automatic security check on the commit: 5 points,** four of them the same as Astra's and taken, the fifth
(a new ID that waits for staff when no report is open) taken as far as it matters: staff are emailed when a
report opens while it waits, and the report's card says so.
**CodeRabbit's reading of pull request 701 (25 December 2026): 9 points, and 4 on the design.** Taken, 7. Three
of them are one change: every step that decides such a report now holds the host's profile line FIRST and touches
her reports after it (a face check's result, an ID check's result, staff's "I compared: it is her", a report the
call's record disproved). So a face pass and a new ID that come in at the same moment happen one after the other,
two reports that close at once cannot leave the ask for a new ID standing, and no two steps wait for each other in
a ring. The others: Stripe's finding that a picture is gone asks nothing of her if a newer ID check passed while
Stripe was asked; a call cancelled after her last failed face check holds a later miss back until it is judged
itself, like any earlier booked call; the two notices say "an earlier passed check" where they said "your first
check"; and the check script removes staff's emails of its run. Not taken, 2: a host in the EU or the UK who said
no and was let into a call stays let in for THAT call if a new ID of hers then waits for staff (she was let in
without any picture, staff look afterwards either way, and putting her out of a running call helps nobody); and a
new ID check refused as "already linked to another account" that staff release later (Astra's point, not taken
for the same reason: rare, and staff's own case). Of the 4 on the design, the first is the change above. Not
taken: staff's press still counting when another member of staff set the new check aside in the same minutes (two
people of staff deciding against each other; there is one admin today), and an old helper still running for a
moment while a new version goes online (the website and the helper go online together).

Where: `src/lib/safety/new-id.ts` (the marks, the closing, the new ID check's result), `face-check.ts`,
`face-services.ts`, `identity.ts`, `reports.ts`, `stand-in.ts`, `stand-in-money.ts`, the words in
`face-sentences.ts`, `face-words.ts`, `email-words.ts`, `stand-in-words.ts`; `src/lib/missed-calls/`;
`src/app/face-check/page.tsx`, `src/app/identity/page.tsx`, `src/lib/app-door/identity.ts`;
`drizzle/0160_stand_in_one_check.sql`; `src/legal/documents/face-check-notice/2026-12-26.ts`,
`identity-check-notice/2026-12-26.ts`, `host-agreement/2026-12-25.ts`.

## Part 3 as built (25 December 2026)

Decisions 12 to 19 are built as they stand, with Astra's points 12 to 16 on the plan. A second customer's report
no longer pauses Maya's account. It puts her **on hold**. These points were settled while building, all of them
mine:

1. *How the two customers are counted.* Two reports from different customers count as two when they were made
   within 90 days of each other AND Maya had at most 10 calls together with a customer from the earlier of the
   two reported calls to the later one (the later call is one of the ten). Which of the two calls was reported
   first changes nothing, and a customer's own earlier report never hides a later one of his (both Astra's). The
   same customer twice is one. Only reports about calls with a price count, a report the call's record disproved
   does not, and reports from before her last lift do not. A hold is placed only while such a report is open: if
   her pass at the door of a call closed them all in the moment between the second report and the hold, she has
   shown herself after both, and there is none.
2. *What a hold stops.* Booking her, sending her a request, "Call now", "Available now" (it is switched off, and
   she cannot switch it on), becoming her member, and "Book again" after a call. She cannot accept a waiting
   request either: it waits, and runs out as usual if the hold lasts. A booked call cannot be moved to another
   time while she is on hold, by her or by the customer; it stays where it is. To other people her page says only
   that she is not taking calls.
3. *What a hold never touches.* Her booked calls, her members and their months, monthly contributions, her
   earnings and her payouts. A member can still stop his renewal and take the stop back ("Keep my membership"),
   and offers of more or less time to a member work as on any day: only inviting, joining and resuming are
   refused (Astra's point: the first build refused a member who wanted to keep his membership). Her account is not paused: she signs in, and as a customer of other hosts she is not
   affected. No sentence of the pause for missed calls ("your unused money comes back") is shown to her members,
   because nothing comes back: a member who opens her page finds no time to book until the hold ends.
4. *The check from her own pages.* A box on her Home and Hosting pages, on the website and in both phone apps:
   "Customers told us that someone other than you took their calls. Nobody can book you until you pass a face
   check." with the button "Do the face check". The phone apps open the website's page for it, as they do for the
   check at the door. **Three tries in 24 hours** (the number is mine): a fail cancels nothing, and after the third
   she can try again 24 hours later or write to us. Staff are not emailed about failed tries of this check: nothing is
   at stake for a customer.
5. *A pass from her own pages lifts the hold and closes no report.* So the door of her next call still asks for
   the one face check (decision 15), and that pass closes the reports. If she has a call before she did the check
   from her pages, the one check at its door does both. Reports from before the lift no longer count: the next
   customer who reports is a first one again.
6. *Stripe has no picture while she is on hold:* she is sent to the identity check again. If it shows the same ID,
   the hold is lifted and no report closes: the door of her next call asks for the face check, which then uses
   the new picture. If it shows another ID, staff compare by eye, and their press lifts the hold and closes the
   reports.
7. *A host in the EU or the UK who says no* on that page ("I do not agree: compare by eye"): staff are emailed
   once a day, the hold stays, and their press "I compared: it is her" on a report lifts it. That press now
   closes every open report of this kind about her that staff's page showed, not only the one whose button was
   pressed, so the door of her next call asks nothing more. A report that came in after the page was drawn stays
   open (the automatic security check's point), and each closing is written into staff's record.
8. *A report the call's record disproves takes the hold back,* if fewer than two customers then still stand
   (Astra's point). The count's start is not moved by that.
9. *This reason no longer counts for the general pause after several reports* (plans/52): such a report has its
   own consequence. Otherwise two such reports could pause her account through the other rule, which cancels her
   calls (Astra's point 12).
10. *While staff have the face check switched off* nobody can be asked for one, so a hold is not in effect and
    none is placed. A host with two reports from that time is put on hold only when the next report comes.
11. *What she and staff are told.* She gets one email ("A face check before you can be booked again"), in general
    words: never who, never how many. It takes the place of the email the second report would have sent her ("A
    face check before your next call"), and while she is on hold a further report sends her none. Each member of staff gets one email, "A host is on hold", which says that
    there is nothing to decide. Her line on staff's People list and her own page there carry the mark "On hold".
    These two emails take the place of the two the old pause sent; no email is added.
12. *A person whose joining as a member was begun before the hold and paid after it* becomes a member like her
    others (Astra's point 16 on the plan). The pause for missed calls pauses such a membership and gives the money
    back; a hold touches no membership, so this one is not touched either.
13. *The agreements.* The Face Check Notice's and the Identity Check Notice's drafts of 26 December and the Host
    Agreement's of 25 December had never been online and say the hold now, corrected in place. The Terms of
    Service and the Privacy Policy had been online as drafts, so each has a new draft of 26 December (section 9.3a
    of the Terms; "Steps the Service takes by itself", sections 4.2, 4.3 and 7 of the Privacy Policy). They also
    say now what parts 1 and 2 built. Nobody is emailed about a new version.

**Astra's reading of the code (26 December 2026): "not yet", 12 points.** Taken, 9: a pass that closed both
reports just before the hold was placed (point 1 above); the window when the earlier call is reported last, and a
customer's own earlier report hiding his later one (point 1); the moment of a lift by a new ID check is the moment
it is written; a member keeping his membership while his host is on hold (point 3); "Available now" that was
switched on while staff had the face check off ends at her next sign of life once the hold is in effect again;
staff's press closes every open report (point 7); one email to her, not two (point 11); wording (the hold's own
sentences where the door's said "this call", "24 hours" where the page said "today" and "tomorrow", staff's email
naming the Settings page, the notices on a same-ID check during a hold, the Privacy Policy saying she CAN end the
hold from her pages); and the script's check of plan 52's count, which passed for the wrong reason. Not taken, 3:
a try begun during one hold and finished during the next one, minutes later (it is still her own face, checked
live at that moment); pages that still show a button the server then refuses with a plain sentence ("Book a call
with my membership" for her member, "Join" on an earlier invitation, her own "Invite"): a hold usually lasts
minutes, a sentence about it on a member's page would tell her members that something is wrong with her, which
is what the founder's rule guards against, and nothing can be got that way; and the agreements' summaries not
repeating "only calls with a price" (no call is free, and the wider wording promises the host nothing less).
Staff still get their usual "Urgent report" email with each such report beside the hold's one.
**The automatic security check on the commit: 1 point,** taken: staff's press closed every open report, also one
that came in after their page was drawn (point 7 above).
**CodeRabbit's reading of the pull request: 8 points and 2 notes on the design, all small. Taken (9):** "Available
now" is switched off inside the hold's own step, so that a later switch-off cannot end a period she began after
the hold was lifted (a point and a note); a failed try that is asked for again after another try lifted the hold
answers "passed", not "no tries left"; staff's two pages say "On hold" only while the hold is in effect (not while
the face check is switched off); the phone apps read the screen again only when she is back from the check (an
Android phone's browser tab answers at once); `scripts/stand-in-check.ts` switches the face check on for its run;
the Identity Check Notice, the Terms, the Privacy Policy and three summaries now say "within 90 days, whichever
ends first"; two sentences for the lawyer were wrong (the later call is one of the ten; a host who fails can try
again after 24 hours without a person). **Not taken (1):** a try that passed in one hold and is asked for again
in the next answers "Done" (the same as Astra's point 6: it needs a lost answer and two new reports within the
same moments).

Where: `src/lib/safety/hold.ts` (the hold), `stand-in-rules.ts` (the window), `stand-in.ts`, `reports.ts` (placing
it), `face-check.ts` and `new-id.ts` (lifting it), `stand-in-money.ts` (taking it back), `auto-pause.ts`; the gates
in `src/lib/booking/bookings.ts`, `now.ts`, `now-slide.ts`, `emails.ts`, `src/lib/membership/join.ts`,
`src/lib/call-page/results.ts`, `src/lib/app-door/now.ts`; her box in `src/components/hold-box.tsx`,
`src/lib/app-door/hold.ts` and `mobile/src/hosting/hold-box.tsx`; the page `src/app/face-check/page.tsx`;
`drizzle/0161_stand_in_hold.sql`; `src/legal/documents/terms-of-service/2026-12-26.ts`,
`privacy-policy/2026-12-26.ts`.

## What this cannot stop, said plainly

- **A customer who lies gets up to 3 minutes free,** with any host, each time. Today he can get a whole call free.
- **A customer who notices late pays.** Sam talks for ten minutes before he is sure it is not Maya: he is charged as
  usual. His report still sets off Maya's face check and counts toward the hold.
- **Two customers who lie together put a host on hold.** It costs her one face check and one more at her next
  call, and nothing else.
- **A creator who works with her manager passes every check** and hands the camera over afterwards. No check at the
  door stops that; only customers who notice do.

## What is not built, and why (kept up to date)

- **A host on hold who never does the check and has no booked call** stays on hold, and her members keep paying
  for months in which they cannot book her. Nothing ends it by itself. Staff see the mark "On hold" on her line and
  can pause her account by hand, which gives her members their unused money back. Whether a hold should end a
  membership's month after some days is question 4 of the lawyer's section 126, and the founder's to decide.
- **A hold placed while staff's switch has the face check off.** None is placed then (point 10 of "Part 3 as
  built"), and none is placed afterwards for the reports of that time until another report comes.
- **A reminder to a host who stays on hold.** She gets the one email, and the box stays on her pages. (Fewer
  emails, plans/140.)
- **Pages that hide every button a hold makes useless.** Her member still sees "Book a call with my membership"
  and finds no time on her page; an invited person still sees "Join" and is told she is not taking calls; she
  still sees "Invite" and is told the same (Astra's point, not taken: see "Part 3 as built").
- **The phone apps' own face-check screen.** As at the door of a call, the apps open the website's page for the
  check: Amazon's check runs in a browser.
- **A way for staff to clear a new ID that waits for their eye while no report is open.** The mark stays, because
  nobody has compared the new picture, and it changes nothing for her until a report of this kind opens. Then she
  cannot enter her calls until staff press "I compared: it is her" on that report; staff are emailed with it, and
  its card says "The host did the ID check again: compare by eye."
- **A report that opens in the very moment a host enters a call** does not stop that entry: she is asked at the
  call after. (Astra's point; the gap was there before this plan.)
- **An email to staff when Stripe does not answer during a face check.** She is told to try again; an outage
  passes by itself.
- **No email to the host about the money of one call.** The call's page shows her the reason once the app has let
  the money go or given it back (point 15 above). Whether that is enough is question 11 of the lawyer's section 126.
- **Left out on purpose, from Astra's reading:** a second, surprise face check at one of her following four calls
  (it bothers honest hosts more than it stops a creator who cooperates with her manager); five face checks after a
  hold (the founder: "that is too much"; it is one); "2 minutes or 20% of the
  booked time" (the founder chose 3 minutes); "only when the customer pressed End call now" (decision 1 counts the
  time together instead).
- **Not proposed:** a limit on how often one customer can get a call free this way. If it is misused, the simplest
  rule would be "once in 90 days per customer". It needs the founder's yes.
- **Still open from plans/62 before any real face check:** an Amazon account, one try with a real face, the
  restricted Stripe key tied to the live site's outgoing addresses (Render gives a fixed set of address ranges for
  its region, and Stripe's key accepts ranges; both read on 25 December 2026), and how long Stripe keeps an ID
  picture.
