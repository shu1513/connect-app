# A bad connection that refunds itself: proposed wording

**Taken into the documents on 3 December 2026.** The versions 2026-12-03 of the documents in
`src/legal/documents/` now carry this wording, reworked in places (see
`docs/legal/lawyer-review-2026-12-03.md`). This file is kept as the record of what was proposed;
where the two differ, the document is right.

Written on 3 December 2026 by the planner, for plan 77 (`plans/77-bad-connection-refund.md`,
"The agreements and the law"). **Nothing here is in force, and none of it was written or checked
by a lawyer.** It is proposed wording for four of the documents in `src/legal/documents/`, for a
lawyer to read and correct. The feature itself is planned, not built.

**Why it is here and not in the app.** A change to one of these documents is a new version, and
a new version sends every account back to the welcome step to accept again. That should happen
once, on purpose, together with the other changes that are waiting
(`docs/legal/end-call-now-proposed-wording.md`, `docs/legal/messages-proposed-wording.md`).

The open questions behind this wording are in `docs/for-the-lawyer.md`, section 42.

**Which words are needed when** (plan 77, "The agreements and the law", point 7). Before the
switch goes to "record only": sections 1 (a) and (b), 2 and 5 below, because from then on the
connection exists. Before it goes to "on": sections 1 (c) and (d), 3 and 4 as well, because from
then on the app decides about money.

**Two rules for whoever writes about this feature, in these documents or anywhere else:**

- Say what Connect does, never what can never happen. "It is set up so that no sound and no
  picture of your call is sent to it" is true. "No sound or picture ever reaches our server" is a
  promise about every future fault of our program and of the video service, and a broken
  promise of that kind is what regulators and courts punish.
- Never keep the connection a secret. It is not shown in the call because it is not a person,
  but every document below says plainly that it is there.

## 1. Privacy Policy

**(a) Section 2.2, the point "Connection grades", replaced by:**

> - **Connection grades:** during a call we receive, every few seconds, a grade of how good your
>   connection and the other person's is ("excellent", "good", "poor", "lost"), with a score
>   beside it. The grades reach us in two ways: your browser or app tells us, and the video
>   service tells our server directly. For the second, our server is connected to the call's
>   room for as long as the call lasts. This connection is not a person. It is not shown on the
>   call screen, it cannot be seen or heard, and it sends nothing into the call. It is set up so
>   that the video service sends it no sound and no picture of your call, and it has no means of
>   playing or keeping either. A grade says nothing about what was said or shown.

**(b) Section 2.4 ("What we do not collect")** stays as it is: "We do not record or listen to
calls." Both halves stay true with this feature.

**(c) The table of purposes, the row about connection grades, replaced by:**

> | Receive connection grades and attendance, keep them for refund requests and disputes, and decide a refund request by them (section "A decision made without a person") | To perform our contract with you (working out what a call costs); our legitimate interest in settling disputes fairly |

**(d) A new section, placed with the rights a person has:**

> **A decision made without a person.** When a customer asks for a refund and gives the
> connection as the reason, our app looks at the video service's grades of that call. If they
> show that the host's connection was "poor" or "lost" for at least a quarter of the time the
> two were in the call together, and for at least 2 minutes, while the customer's own
> connection was "good" or "excellent", the app decides at once that the call is not charged.
> No person at Connect takes part. Both people are told at once, with the record the decision
> rests on. The app never refuses a refund by itself: every other request is answered by the
> host.
>
> If such a decision was made about a call of yours, you can ask for a person at Connect to
> look at it, tell us why you think it is wrong, and get that person's answer. Write to
> [contact address] within 14 days of the notice. We answer within 30 days.

**(e) How long we keep things:** no change. Connection grades of a call: 60 days after the call.

## 2. Terms of Service

**In section 7, after the sentence that a grade of each person's connection is recorded:**

> During a call our server is connected to the call's room to receive the video service's
> grades of each person's connection, as the Privacy Policy describes. This connection is not
> shown in the call and is set up to receive no sound and no picture of it. By starting or
> joining a call you agree to this.

## 3. Payment Terms

**Section 9.3 ("Refunds for a bad connection"), a paragraph added:**

> Where you ask for a refund because of the connection, and the video service's record shows
> that the host's connection was "poor" or "lost" for at least a quarter of the time you two
> were in the call together, and for at least 2 minutes, while your own connection was "good" or
> "excellent", we may decide at once, without the host and without a person at Connect, that
> the call is not charged. You are told at once, with the record. In every other case the host
> answers your request, as section 9.2 says. That includes a call in which the trouble was your
> own connection, or both connections at the same moments, and the host's connection alone was
> not bad for as long as this paragraph asks: whoever ended the call, the host then decides
> whether to charge in full, charge less or charge nothing. For this decision the video
> service's record, as we received it, is what counts.

("May", not "will": the feature has a switch, and the app decides only when every charge of the
call is still on hold.)

(The sentence about the customer's own connection was added on 3 December 2026 at the founder's
wish: "if the reason is that the customer has poor connection, not the host, then it is the
host's discretion", and "this should be in the agreement for the customer". The Payment Terms
in force already say it in other words: section 9.2, "The host's decision is theirs to make",
and section 9.3, "A bad connection on your own side is normally not a reason for a refund.")

## 4. Host Agreement

**(a) Section 2.6 ("Equipment"), a sentence added:**

> A good connection during a call is your part. You can test yours on the site before a call.

**(b) Section 8.3 ("When we decide instead of you"), a point added to the list, and three
paragraphs after it:**

> - a customer asks for a refund because of the connection, and the video service's record
>   shows that your connection was "poor" or "lost" for at least a quarter of the time you two
>   were in the call together, and for at least 2 minutes, while the customer's connection was
>   "good" or "excellent".
>
> In that last case our app decides by itself, at once, and no person at Connect takes part.
> The whole call is then not charged: you earn nothing from it, including time added during it
> and booked time the customer did not use. You are told at once, with the record.
>
> The grades are the video service's own measurement of each person's connection. For this
> decision the video service's record, as we received it, is what counts.
>
> Within 14 days of the notice you can ask for a person at Connect to look at the decision,
> and tell us why you think it is wrong. We answer within 30 days. If that person finds that the
> record was wrong, we pay you what you would have earned from that call. The customer is not
> charged again. Our app takes no other step against you by itself because of these grades.

## 5. One line on the screen, before a call

Not a document, but part of the same decision (plan 77, "The agreements and the law", point 1).
On the page from which a person enters a call, on the website and in the phone apps:

> During the call Connect may measure how good each person's connection is. No sound or picture
> of your call is sent to Connect.

("May measure", since 3 December 2026; it first said "measures". The line is shown whenever the
switch is not "off", also for a call during which the hidden member's program happens not to
run; it has to be true then too. The founder left the choice to the builder.)
