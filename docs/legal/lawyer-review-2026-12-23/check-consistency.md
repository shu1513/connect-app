# Check: the seven new versions read against each other

Written on 23 December 2026 by a checker helper, not by a licensed lawyer. I read the five
writers' logs, the seven new versions and the Face Check Notice in full, and the differences to
the versions before. I changed no document. Each finding gives the place, what is wrong, and
the fix as text to paste. "Current" text is quoted as it stands; where it runs over two lines
in the file I wrote it as one.

Short names: Terms = Terms of Service 2026-12-23; PT = Payment Terms 2026-12-23; HA = Host
Agreement 2026-12-23; PP = Privacy Policy 2026-12-25; CR = Community Rules 2026-12-23;
ICN = Identity Check Notice 2026-12-23; FCN = Face Check Notice 2026-12-03.

There are 20 findings: 1 to 6 matter most, 7 to 13 are middling, 14 to 20 are small.

---

## 1. The Identity Check Notice and the Privacy Policy say different things about what Stripe does with face data

**Where:** ICN section 4 and section 6a; PP section 4.3, the Stripe row.

**What is wrong.** The Privacy Policy now says: "For the identity check, Connect and Stripe are
each independent controllers: Stripe handles your information under its own privacy policy
(stripe.com/privacy) as well as working for us, and uses it to run and improve its identity and
fraud services." The notice, which is the written consent for face data, still says: "Neither
Connect, nor Stripe or AWS on our behalf, uses the measurements of your face for anything but
the identity check and the face check of section 3a", and in 6a: "They act for us." A reader of
the notice is told Stripe only acts for Connect; a reader of the policy is told Stripe also
acts for itself and improves its own services. The writer of the small documents saw this and
left it for the lead.

**Fix.** The notice is the consent, so a lawyer should settle the final words. To make the two
agree now:

ICN section 4, add at the end, after "unless you agree or the law requires it.":

> Stripe is also responsible in its own right for what it collects in the check, under its own
> privacy policy and the notice it shows you before the check, and uses it to run and improve
> its identity and fraud services (the Privacy Policy, section 4.3).

ICN section 6a. Current:

> They act for us.

New:

> AWS acts for us. Stripe acts for us and is also responsible in its own right (section 4).

## 2. Payment Terms: the card permission for a call now stands under "2.2a", but the new bold sentence covers only "this section 2.2"

**Where:** PT sections 2.2 and 2.2a.

**What is wrong.** The new sentence says: "You agreed to this section 2.2 when you accepted
these terms. Pressing the button applies it to that call, whether or not you opened the fold."
But that sentence, and the whole paragraph "A call now with no fixed length (section 4a) is
different" with its three permissions (ask the bank during the call, charge after the call),
stand after the heading "2.2a Your cards". Read strictly, the permission for a call now is in
2.2a, and the sentence that makes it binding names 2.2 only. A call now is the charge with
nothing held beforehand, so this is the permission most likely to be argued about. (The order
is old; the new bold sentence is what makes it matter.)

**Fix.** Move one paragraph; change no word. Cut the whole clause that begins

> 2.2a **Your cards.** The page "Your cards" in your account lists the cards saved there:

and ends

> An account keeps up to 5 cards. A card that has expired is removed by itself.

and paste it after the line

> **You confirm that the card is yours, or that its owner allows you to use it for this.**

so that it stands right before "2.3". Then everything about what a card may be used for is in
2.2, and 2.2a is only the list of cards. Every pointer stays right (PT 2.2, 4a.3 and 6.6;
PP 2.2 and section 3).

If the lead would rather not move text, the smallest fix is this. Current:

> **You agreed to this section 2.2 when you accepted these terms.

New:

> **You agreed to sections 2.2 and 2.2a when you accepted these terms.

## 3. Host Agreement 19.1: "section 20" and "section 21.2" now lead to the Host Agreement's own sections

**Where:** HA section 19.1 (an old clause; the pointer is broken, not new).

**What is wrong.** 19.1 means sections of the Terms of Service, and its first words name them
("Sections 20, 21 and 22.4 of the Terms of Service apply"). But it goes on: "your right to opt
out within 30 days as section 20 says" and "section 20 (arbitration) does not apply to you, and
disputes are for the courts in section 21.2". The Host Agreement has its own section 20 ("How
to reach us") and its own 21.2 ("The customer pays you, in your name"). This is the clause on
arbitration and courts for hosts.

**Fix.** Current:

> and your right to opt out within 30 days as section 20 says.

New:

> and your right to opt out within 30 days as section 20 of the Terms of Service says.

Current:

> section 20 (arbitration) does not apply to you, and disputes are for the courts in section 21.2 unless the law of your country gives you the right to sue at home.

New:

> section 20 of the Terms of Service (arbitration) does not apply to you, and disputes are for the courts in section 21.2 of the Terms of Service unless the law of your country gives you the right to sue at home.

## 4. Host Agreement still says "an instant call" in two money rules; every other document says "a call now"

**Where:** HA sections 4.2 and 8.1.

**What is wrong.** The Payment Terms writer replaced "an instant call" everywhere, because a
paid instant call with a chosen length no longer exists. The Host Agreement still has: "(for an
instant call, the time you were both connected)" in 4.2 and "(for an instant call, only for
time you were both there)" in 8.1. Both are rules about what a host is paid. The same thing
has two names, and "instant call" is defined nowhere.

**Fix.** HA 4.2. Current:

> (for an instant call, the time you were both connected)

New:

> (for a call now, the time you were both connected)

HA 8.1. Current:

> (for an instant call, only for time you were both there)

New:

> (for a call now, only for time you were both there)

## 5. Privacy Policy states as fact two emails that are not sent today; the Terms hedge them

**Where:** PP section 3, two rows of the table; Terms 15.4a and 15.4b.

**What is wrong.** Neither email is sent while Connect has no postal address (I checked:
`NO_ADDRESS_YET` in `src/lib/waits/rules.ts`, and "Nothing is written while there is no postal
address" in `src/lib/profiles/quiet-host-email.ts`). The Terms say so: "and, where we send one,
an email" (15.4a) and "we may send you an email" (15.4b). The Privacy Policy says flatly: "(a
message in your account, a notification on your phone, and an email)" and "Email a host in the
United States who has not used their account for 45 days, once". The Privacy Policy writer
names this in the log (point 4).

**Fix.** PP section 3, the row that begins "Tell you when a host has a time open". Current:

> (a message in your account, a notification on your phone, and an email)

New:

> (a message in your account, a notification on your phone and, where we send one, an email)

PP section 3, the row about a quiet host. Current:

> | Email a host in the United States who has not used their account for 45 days, once, about taking calls again (an advertising email) |

New:

> | Where we send it: email a host in the United States who has not used their account for 45 days, once, about taking calls again (an advertising email) |

## 6. Face Check Notice: a call now is said to start "at once" and "with no further step", but a host with an open report must pass a face check first

**Where:** Terms 7.1a; HA 4.12; against FCN section 1 and HA 2.7.

**What is wrong.** The Face Check Notice says: "you are asked for a face check before you enter
each call you host." The new clauses say, for a call now: "the other person sees and hears you
from that moment, with no further step" (Terms 7.1a) and "you are in the call at once, with
your camera and microphone on" (HA 4.12). The code asks for the face check at every entry, a
call now included (`faceCheckAtEntry` in `src/lib/video/enter.ts`). So for such a host the new
sentences are not true.

**Fix.** HA 4.12, add after "(Terms of Service, section 7.1a).":

> If a face check is asked of you (section 2.7), it comes first.

Terms 7.1a, add after "Your browser or phone still asks for its own permission the first time.":

> A host who is asked for a face check before a call (section 7.6) does that check first.

One thing the words cannot fix: a call now is over if one person is not in it a minute after it
starts (PT 4a.1), so a host who must do a face check may lose the call. That is for the app.

---

## 7. Host Agreement 13.7a promises that a host is told "the rule it is about"; the two small documents, and the app, say less

**Where:** HA 13.7a; CR "What we do about it"; Copyright Policy section 6.

**What is wrong.** HA: "You are told on your own page, beside the post or where you write, with
the rule it is about; no email is sent." The other two were narrowed on purpose: "for a host's
text post that we took down, in a line beside it on the host's own page". In the app a post
hidden by reports reads "Not shown. Our team is looking at this post." (`src/lib/posts/words.ts`),
which names no rule. Text posts are switched off, but the sentence should be true on the day
they are switched on.

**Fix.** HA 13.7a. Current:

> You are told on your own page, beside the post or where you write, with the rule it is about; no email is sent.

New:

> You are told on your own page, beside the post or where you write; for a post we took down, the line there names the rule it is about. No email is sent.

## 8. The introduction video and connecting YouTube: one document hedges, three state them as fact

**Where:** HA 2.1a and 13.6 (hedged); Terms 13.2a, PP 2.1, 4.1 and 4.5, Copyright Policy
section 2 (stated as fact); Terms 4.9 (the list of features that may be off).

**What is wrong.** "Connect your YouTube" is built and switched off (it needs `YOUTUBE_SIGN_IN`
set to "on"), and the introduction video needs a connected channel. The Host Agreement says so:
"or may not have opened it to Connect yet" and "Where the Service offers it, you may choose one
video". The Terms say flatly: "A host's introduction video starts by itself, without sound, when
the host's page opens". The list in Terms 4.9 names text posts and Facebook, but not these.
Emails about hosts you follow are switched off too (the founder keeps their address empty) and
are in no list either.

**Fix.** One change covers all documents. Terms 4.9. Current:

> (for example a host's project and contributions to it, tips, memberships, messages, suggested hosts, text posts, signing in with Facebook)

New:

> (for example a host's project and contributions to it, tips, memberships, messages, suggested hosts, text posts, signing in with Facebook, connecting a YouTube channel, videos shown from a connected account, a host's introduction video, emails about hosts you follow)

And Terms 13.2a. Current:

> A host's introduction video starts by itself, without sound, when the host's page opens;

New:

> Where a host's page has an introduction video, it starts by itself, without sound, when the page opens;

## 9. Moving a booked call: the Payment Terms give limits that the Host Agreement leaves out

**Where:** HA 4.10a; PT 6.6.

**What is wrong.** PT 6.6 begins "Where the Service offers it" (the phone apps cannot move a
call yet) and ends: "A call booked with membership time can move only within the same
membership month. A call now, and a call paid partly with member time and partly by card
(section 10.7), cannot be moved." HA 4.10a says without limit: "You or the customer can propose
other times for a booked call". The limits are in the code (`whyNotMovable` in
`src/lib/booking/move-call.ts`).

**Fix.** HA 4.10a. Current:

> 4.10a **Moving a booked call.** You or the customer can propose other times for a booked call, and the other one chooses. The call keeps its price and its length.

New:

> 4.10a **Moving a booked call.** Where the Service offers it, you or the customer can propose other times for a booked call, and the other one chooses. The call keeps its price and its length. A call now, and a call paid partly with member time and partly by card, cannot be moved, and a call booked with membership time can move only within the same membership month (Payment Terms, section 6.6).

## 10. "Not offered in the Connect apps for phones" is true only while a founder's switch is off

**Where:** PT section 11, the two opening sentences; HA section 11, the opening sentence;
against Terms 4.9.

**What is wrong.** PT: "They are not offered in the Connect apps for phones." HA: "and not in
the Connect apps for phones." The app has a switch "Tips in the apps" (`appTips` in
`src/lib/safety/switches.ts`; it starts off). The day the founder turns it on, both sentences
are untrue. Terms 4.9 already says it the safe way ("on the website and not in an app" as
something that may be so). The Host Agreement writer raised the same doubt.

**Fix.** PT section 11. Current:

> They are not offered in the Connect apps for phones.

New:

> They may be offered on the website only, and not in the Connect apps for phones.

HA section 11. Current:

> Projects, the diary, contributions and tips are offered only where we have switched them on, and not in the Connect apps for phones.

New:

> Projects, the diary, contributions and tips are offered only where we have switched them on, and may be offered on the website only, not in the Connect apps for phones.

## 11. Privacy Policy 2.4 says "we do not ask for" an address or a phone number; the Host Agreement says we may

**Where:** PP section 2.4; HA 21.10 (new) and 16.2 (old).

**What is wrong.** PP: "We do not ask for your date of birth, your address, your phone number
or your precise location." The new HA 21.10 says a host in Japan must give name, address and
phone number "when a customer asks, or when we ask for a customer, and you allow us to pass
them on to that customer." HA 16.2 says a host gives us, when we ask, "your date and place of
birth, and your address" for tax.

**Fix.** PP 2.4. Current:

> We do not ask for your date of birth, your address, your phone number or your precise location.

New:

> We do not ask for your date of birth, your address, your phone number or your precise location. There are two exceptions, for hosts only: tax details that the law requires us to hold, and, for a host in Japan, the name, address and phone number that Japan's law lets a customer ask for, which we pass on to that customer (the Host Agreement, sections 16.2 and 21.10).

## 12. The refund the Service decides by itself: the Payment Terms give one more condition than the Host Agreement and the Privacy Policy

**Where:** PT 9.3; HA 8.3, last point; PP section 3, "A refund for a bad connection".

**What is wrong.** PT 9.3 adds: "and the record holds both grades for at least nine tenths of
that time". The code has this rule (`src/lib/quality-member/decide.ts`). The other two
documents stop at 'while the customer's connection was "good" or "excellent"'. The same rule is
stated two ways. (Old text in all three; no writer touched it.)

**Fix.** HA 8.3. Current:

> while the customer's connection was "good" or "excellent".

New:

> while the customer's connection was "good" or "excellent", and the record holds both grades for at least nine tenths of that time.

PP section 3. Current:

> while the customer's own connection was "good" or "excellent", the Service decides at once that the call is not charged.

New:

> while the customer's own connection was "good" or "excellent", and the record holds both grades for at least nine tenths of that time, the Service decides at once that the call is not charged.

## 13. Host Agreement 17.8 "What stays" does not name the new clauses that are meant to work after the end

**Where:** HA 17.8.

**What is wrong.** "Sections 2.5, 5.2, 7.4, 7.7, 8, 9, 13 (as far as it says), 15, 16, 18 and 19
stay in force after this agreement ends." New clauses that only matter after the end are
missing: 2.2 (the earlier payout account "stays open at Stripe ... so that a later refund or a
lost bank dispute ... can still be taken back from it"), 2.3 (what we may do in the payout
account), 3.10 (if a court sees it differently) and 21.8 and 21.8a (money that goes back, for
the six countries). The Host Agreement writer raised 2.3 and 21.8.

**Fix.** Current:

> 17.8 **What stays.** Sections 2.5, 5.2, 7.4, 7.7, 8, 9, 13 (as far as it says), 15, 16, 18 and 19 stay in force after this agreement ends.

New:

> 17.8 **What stays.** Sections 2.2 (as far as it is about an earlier payout account), 2.3, 2.5, 3.10, 5.2, 7.4, 7.7, 8, 9, 13 (as far as it says), 15, 16, 18, 19, 21.8 and 21.8a stay in force after this agreement ends.

---

## 14. "Notify me": two names for one button

**Where:** Terms 15.4a; PP 2.2.

**What is wrong.** Terms: 'If you press "Notify me" on a host's page and mark hours'. PP: 'If
you press "Notify me when a time opens" on a host's page'. In the app the link on the page
reads "Notify me when a time opens" and the button that saves the hours reads "Notify me"
(`src/lib/home/wait-hours.ts`).

**Fix.** Terms 15.4a. Current:

> If you press "Notify me" on a host's page and mark hours, you ask us to

New:

> If you press "Notify me when a time opens" on a host's page, mark hours and press "Notify me", you ask us to

## 15. Privacy Policy 4.1 still says a host page can be "not approved"

**Where:** PP 4.1, "A host sees who follows them"; against Terms 4.4 and HA 2.1.

**What is wrong.** "A host page that is hidden, or not approved, is not shown to them." The
Terms and the Host Agreement now say that nobody approves a page: "Nobody at Connect looks at a
host's page before it is shown" and "showing it is not our approval". An old leftover.

**Fix.** Current:

> A host page that is hidden, or not approved, is not shown to them.

New:

> A host page that is not open to everyone is not shown to them.

## 16. Host Agreement 4.7 names only "End call now"

**Where:** HA 4.7; against Terms 7.5, PT 8.1 and the Community Rules.

**What is wrong.** 'end it with "End call now" and report the person on the next screen.' The
other three documents now add that the button reads "End call" in a call now.

**Fix.** Current:

> end it with "End call now" and report the person on the next screen.

New:

> end it with "End call now" (in a call now: "End call") and report the person on the next screen.

## 17. The link in an advertising email: "for good" in one place only

**Where:** PP section 3, the row about a quiet host; against PP 9.1 and Terms 15.4b.

**What is wrong.** The row says "has a link that stops such emails for good". PP 9.1 and Terms
15.4b say "a link that stops such emails". The Privacy Policy writer's log says the form "stops
such emails" was meant everywhere.

**Fix.** PP section 3. Current:

> and has a link that stops such emails for good.

New:

> and has a link that stops such emails.

## 18. Host Agreement 12.5 and 15.5 say "notes"; 15.3 and the Privacy Policy say "notes and reminders"

**Where:** HA 12.5 and 15.5; against HA 15.3 and PP section 6.

**What is wrong.** PP section 6 says that after a block or a closed account the host "can no
longer read or change them", meaning notes and reminders. HA 15.5 says only "your notes about
them", and 12.5 lists only "your own notes". (I did not check in the code that reminders are
hidden after a block; I rely on the Privacy Policy writer's source.)

**Fix.** HA 12.5. Current:

> what customers gave you for a call, your own notes, your members and

New:

> what customers gave you for a call, your own notes and reminders, your members and

HA 15.5. Current:

> you can no longer see that customer's details or your notes about them.

New:

> you can no longer see that customer's details or your notes and reminders about them.

## 19. Identity Check Notice section 1 lists one thing fewer than Host Agreement 2.1

**Where:** ICN section 1; HA 2.1.

**What is wrong.** HA 2.1: "before you can accept a request for a call, switch on "available
now", offer a membership, start a project, or keep or propose a time for someone." ICN: "the
host cannot accept a request for a call, switch on "available now", offer a membership, or
keep or propose a time for someone." Old text in both. (Not checked in the code.)

**Fix.** ICN section 1. Current:

> switch on "available now", offer a membership, or keep or propose a time for someone.

New:

> switch on "available now", offer a membership, start a project, or keep or propose a time for someone.

## 20. Face Check Notice: "Your account is not paused because of it", and the stop after two missed calls

**Where:** FCN section 6; HA 2.7, 17.2a and the new sentence in 19.2.

**What is wrong.** This is old, but the new sentence in HA 19.2 ("a call you do not enter is a
call you were not there for (sections 4.2 and 17.2a)") makes it easier to see. FCN: "Not
passed: ... Your account is not paused because of it." HA 2.7: such a call "is treated as a
call you did not come to". HA 17.2a stops hosting after two booked calls in a row the host was
"not there at all for". A call that had not started is cancelled and does not count. A booked
call that had already started, with the customer waiting, would count as I read the rule
(`judgeCall` in `src/lib/missed-calls/rules.ts`; I read the rule, not every path). Stopped
hosting is not a paused account in the words of the documents, but a host will read it as one.

**Fix.** For the lead to decide. If the rule should stay as it is, HA 17.2a, add after "A call
that was cancelled, a call nobody came to and a "call now" do not count either way.":

> A booked call that you could not enter because a face check was not passed or not taken (section 2.7) counts as missed if the customer was in it.

If such a call should not count, that is a change to the app, and the sentence would say so.

---

## What I checked, and what I found

1. **Pointers.** Every "section N" pointer in the eight documents, by a script and then by
   reading what the target says: 55 pointers that leave their document, and every pointer
   inside a document. All targets exist and say what is claimed, with one exception: HA 19.1
   (finding 3). Pointers without a number ("as the Privacy Policy says", "the Host Agreement
   says for how long") also lead somewhere true, including the host's note "kept with the
   request" (PP 2.3) and "you can object to it as that policy says" (PP 9.2). Every new clause
   number is there once; none is doubled.
2. **Contradictions.** Read side by side: the fee and tip rates, the tip range, holds and
   charges, a call now (6 hours, 30 seconds, one minute, 2 minutes, 15 and 75 minutes), the
   refund times (24 hours, 60 days), blocking and reporting, a moved call, a stopped host and
   her memberships, a paused account, more and less member time, a refund that cannot reach
   the card, tax a law makes Connect collect, the card statement, who sees what about a
   customer and a follower, how long messages, pictures and the mark of an ID are kept,
   accepting a new version, and how hosts are ordered. They agree, apart from findings 1, 4,
   9, 11, 12 and 14 to 19. HA 18.6 matches Terms 17.5.
3. **Switched-off features.** Text posts, suggested hosts, Facebook sign-in, visit counting,
   connected calendars, "one payment for a call now", the invitation email and projects are
   left out or hedged in every document. The words of the hedge differ ("where it offers",
   "where we have switched them on", "where the Service lets hosts write them"), which is not
   a contradiction. Not treated alike: the two emails (finding 5), the introduction video and
   YouTube (finding 8), tips in the phone apps (finding 10).
4. **Facts against the code.** Checked and right: the tip rules (US $2 to US $500, a second
   confirmation from US $100, none after 3 stars or fewer, 2.9% plus 30 cents); the call now
   numbers; "available now" on again within 5 minutes and off 10 minutes before a booked call;
   call lengths 5 to 360 minutes, up to three; shortest notice 10 minutes; 5 saved cards;
   free cancelling choices; the 72 hours and the 7 days of a membership; ratings (7 days, five
   people, then three); two missed calls, 14 days and three customers; "CONNECT*" and "CALL"
   on a card statement; the limits on moving a call; videos as posts (15 newest, 200 letters,
   30 days); a customer's three newest videos kept three hours; the 28 and 35 days of post
   results; the nine tenths rule; where "Block" is shown. Wrong or not true for everyone:
   findings 5, 6, 7 and 10. Not checked: what the card statement shows for most hosts ("shows
   Connect, under the name the Service is shown by", PT 1.1a), which depends on a setting at
   Stripe; and the Privacy Policy's smaller numbers (one hour for a picture, 30 minutes and 7
   days of post counting, 5 followers).
5. **Leftovers and markdown.** The site's own reader (`src/legal/parse.ts`) finds no problem in
   any of the eight documents: no broken table row, no list that lost its dash, no bold that
   never ends, no heading with nothing under it. Leftovers: findings 2, 4, 15, 16 and 17. One
   note with no fix needed: Privacy Policy section 1 says the Service is shown as "Creator
   Blvd", also "on your card statement", while PT 1.1a and HA 21.2 give "CONNECT*" as today's
   short form there; both can be true, but the lead may want to look once.
6. **The Face Check Notice.** Nothing in the new versions contradicts what it says about who
   is asked, what is collected, who does it, how long it is kept, the three tries, or saying
   no in the European Union and the United Kingdom. Two points touch it: a call now (finding
   6) and the stop after missed calls (finding 20). The Stripe sentence of finding 1 concerns
   the Identity Check Notice, not the Face Check Notice. One old difference between the two
   notices, not from this round: FCN section 2 says "Both pictures pass through our server's
   memory", while ICN 3a says the video goes straight to AWS and only the picture from Stripe
   passes through our server.
