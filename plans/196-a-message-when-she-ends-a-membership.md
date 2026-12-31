# Plan 196: a message when she ends a membership

**The problem.** Maya ends Sam's membership with "End membership". Sam gets one email: "Your membership with Maya
Lopez has ended: the host ended it." It reads cold, and Maya has no way to say a kind word or a reason.

**The founder (30 December 2026), in his words:**

- 'should "End membership" have an optional message in the confirmation step? I feel that it would soften the blow.'
- 'I think "Your membership with Maya Lopez has ended." plus the host's message is sufficient. no need for "the host
  ended it."'
- "Build it"

(First numbered 195; another session took 195 for the message that goes with an invitation, the same day. That plan
set the pattern this one follows: the same box, the same length, the same filter, the same quotation marks.)

## What stands now

1. **The question holds one optional box.** In "Are you sure you want to end Sam Carter's membership?", between the
   sentence and the two buttons: "Add a message to Sam Carter (optional)" (the invitation's own hint). Left empty,
   everything works as before. At most 300 characters, as the message of an invitation.
2. **Sam's email.** "Your membership with Maya Lopez has ended." and, when she wrote something, under it
   "“Sam, thank you for these weeks. …” – Maya Lopez": her words on one line, in quotation marks, signed with her
   name, as the words of an invitation stand in its email. The rest stays (not charged again, coming member calls
   cancelled, unused time paid back). No second email.
3. **Sam's own membership page, on the website and in the apps.** It said "Ended: the host ended it." It says
   "Ended." and, when she wrote something, her words under it, signed with her name.
4. **Maya's own email.** It said "Sam Carter's membership with you has ended: the host ended it." It says "Sam
   Carter's membership with you has ended."
5. **The word filter of messages (plan 60) reads her words before anything ends.** With a word that is not allowed,
   or more than 300 characters, nothing is ended and the row says so: "The membership was not ended. Your message
   has words that Creator Blvd does not allow. Please take them out and try again." While the founder's switch "No
   messages between hosts and customers" is on, an ending with words is refused in the same way; without words it
   works.
6. **The phone apps.** Where the server sends the box with its question, "End membership" opens the question in
   place, where the red button stood, with the box, "End membership" and "Not yet" (as the question before an
   invitation: no box over the screen, plan 172). It takes no press in its first moments, so the second press of a
   double press is not a "yes". After a refusal it stays, with what she typed. An app from before this change asks
   in its little box and ends without a message.

Only her own "End membership" changes. Every other ending (a bank dispute, the 14 days, a closed or paused account,
a block) keeps its sentence, and carries no words of hers. Taking an invitation back with the same button carries
none either: the invited person is not written to by her.

## How it is kept

- A new column on the membership, `ended_note` (migration 0177), holds her words. It is written in the same step
  that ends the membership, so words are never kept for a membership that did not end.
- The saved reason stays "the host ended it", word for word (`ENDED_BY_HOST`): the founder's page shows it, and now
  her words beside it. Only what Sam and Maya READ changed.
- When Maya or Sam deletes their account, her words are emptied (as the words of an invitation are).

## Whose decision is what

**The founder's:** an optional message in the confirmation step; Sam's email is "Your membership with Maya Lopez has
ended." plus her message; no "the host ended it."

**The builder's (told to the founder):** the hint, the length and the filter are the invitation's; her words are
shown as the words of an invitation are; the same change on Sam's page and in Maya's own email; a refused message is
said in the row and ends nothing; in the apps the question opens in place; the founder's page shows her words; no
message box on "Pause after this month" (not asked).

## Not built, and why

- **Sam cannot answer from the email.** He can write to Maya on the Messages page as before.
- **No new email and no new notice on Home**: the founder wants fewer emails (plan 140), and the email about the
  ending is already sent.
- **What she typed is not kept in the box after a refusal on the website.** The page is drawn again with the
  sentence about the refusal; she types it again. (The apps keep it.)
- **Other languages**: the new sentences are English until the founder says "translate" (plan 171).
- **The apps show the box only after a new app build.** Until then a host on a phone ends without a message; Sam
  reads her words in the apps without a new build, because they come as a line from the server.

## For the lawyer

`docs/for-the-lawyer.md`, section 148.

## Checks

- Unit tests: the message's own rules (`src/lib/membership/end-message.test.ts`), the two emails with and without
  her words, the member's line, the question the apps are sent, the apps' own reading of the box.
- `scripts/membership-journey-check.ts` (the website's button: a refused word, then an ending with words and what
  her page then says) and `scripts/app-host-membership-check.ts` (the apps' address: the box in the question, a
  refused word, one that is too long, an ending with words, his email and hers).
- Real pictures of the box, of Sam's email and of Sam's page.
