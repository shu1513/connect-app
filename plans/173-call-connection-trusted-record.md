# Plan 173: "Call connection" shows the trusted record

**The founder, 23 December 2026**, on the table under "Call connection" in a refund request: "I don't understand how
to read this." Then: "my confusion was that instead of having just this [the row of grades], we have As Sam's own
browser or As maya's browser", and "there could be a hacker thing where a hacker adjust his own browser to say the
other person's browser has bad connection". And, once told that a trusted record already exists: "we can just do the
table show that trusted record, with one row per person and no "As Sam's browser" wording".

**Built on 23 December 2026**, website and phone apps, with one change to the plan as first written: a call without a
trusted record falls back to the devices' own reports (the founder, the same day: "I rather show the browsers'
reports in that case than having nothing").

## Today: two records of the same call

Maya is the host and Sam the customer.

1. **The browsers' reports** (table `quality_notes`). During a call each person's browser or phone tells our server
   how good its own connection is and how good the other person's is. This is what the table under "Call connection"
   shows today, which is why each person has two rows ("As Maya's own browser reported it", "As Sam's browser reported
   it"). A person who tampers with their own browser can make it report anything, about themselves or about the
   other person.
2. **The trusted record** (table `quality_member_grades`, plan 77). A small program of ours sits silently in every
   call, and the video service tells it each person's grade directly. Neither person can change it. The app already
   goes by this record, and only by this one, when it answers a refund request by itself. Today only the founder sees
   it, on the page of reports.

So the two people are shown the record that can be faked, and the app decides by the one that cannot.

## The change

The table shows the trusted record, one row per person:

```
Call connection (i)

Connection quality             Excellent  Good  Poor  Lost  Unknown
Maya                           30:00      —     —     —     —
Sam                            20:00      —     7:00  3:00  —

Maya: connected from Dec 23, 8:45:00 PM until Dec 23, 9:15:00 PM.
Sam: connected from Dec 23, 8:45:00 PM until Dec 23, 9:15:00 PM.
```

- **The table.** One table for both people in place of one per person. The columns stay. No row says whose browser.
- **When each was connected.** These lines stay, under the table, with the person's name first. They come from the
  video service's own messages, as today, so they are trusted too. (Mine: kept, because a person who left early shows
  up as "Unknown" time in the table, and the line says why.)
- **No trusted record.** When our program saved nothing for a call (it could not join, or the founder's switch was
  "Off"), the table shows what each person's own device reported about its own connection, still one row per person,
  and a line over it says so: "Reported by the two devices." (The founder: rather this than nothing. Mine: each
  person's OWN device, never what the other person's device said about them, so that nobody can report a bad
  connection for somebody else; and the line that says where it is from.) The first line behind the "i" then reads
  "Approximate times, as each person's own device reported them." Only when there is neither does the box say "No
  connection reports; quality unknown." and draw no table.
- **The "i".** Its first line becomes "Approximate times, as the video service reported them." The other two stay:
  "A missing report does not show that a connection worked." and "Nothing here shows whose fault a problem was, or
  what was said or seen on the call."
- **The sentence over it** stays as the founder wrote it: "For a connection issue, the app checks "Call connection":
  if it clearly shows that Maya's connection was bad, you can get a refund without Maya's approval." It is now
  exactly true: the table is the record the app decides by. (Changed by the founder on 24 December 2026: "For a
  connection issue, if "Call connection" clearly shows that Maya's connection was bad, you get an automatic refund.")
- **What is saved with a request.** The record a customer looked at is saved with the request, so that the host and
  the founder later see exactly what the customer saw. That stays; what is saved now holds the trusted record. A
  request saved before this change has none, and shows the devices' own reports like any call without one.
- **"The record changed, look again."** A customer who looked at the record and sends a request is asked to look
  again if the record changed in between. That now goes by what is shown: while there is a trusted record, a late
  report from a browser changes nothing and asks nobody to look again.
- **The phone apps** show the same table. What they are sent changes shape, so the apps need a new build.

## What does not change

- The rule by which the app answers by itself (plan 77), and everything about money.
- Who may open the record: the customer before asking about the connection; after a request about the connection,
  the customer and the host; the founder always.
- The founder's page of reports.
- The browsers go on sending their reports, and they are still saved: they are the table of a call without a trusted
  record. While a call has one, nobody is shown them and nothing decides by them.

## For the lawyer (goes into `docs/for-the-lawyer.md`, section 42, in the same change)

- Point 17's last question (the sentence names a table that is not the record the app decides by) is settled.
- New: the customer and the host are now shown the record of the silent program. Until now it was only used for the
  app's own answer and shown to the founder. Does the Privacy Policy say plainly enough that both people see it?
- New: where there is no trusted record, the table is what each person's own device reported, and says "Reported by
  the two devices." The sentence over it still says the app checks "Call connection"; for such a call the app never
  answers by itself. Is that plain enough?

## Where

- `src/lib/refunds/requests.ts` (`loadSummary`): the trusted record is read with the summary, so the mark of "what the
  customer was shown" covers it. `src/lib/quality-member/save.ts` (`loadServerRecord`) already reads it.
- `src/lib/call-page/refund-words.ts` (`recordWords`), `src/app/calls/[id]/results/refund-request.tsx`
  (`QualityRecord`): the one table and the lines.
- For the apps: `src/lib/app-door/types.ts` (`AppRefundRecord`), `src/lib/app-door/refund.ts`,
  `mobile/src/lib/refund-rules.ts`, `mobile/src/results/refund-box.tsx`.
- No change to the database.

## Checks

- Unit tests of the words (`refund-words.test.ts`) and of the apps' guard (`mobile/src/lib/refund-rules.test.ts`).
- `scripts/app-refunds-check.ts`, `scripts/refunds-check.ts`, `scripts/auto-refund-check.ts` on a private database: a
  call with a trusted record shows one row per person; a call without one shows the one line; a browser's report
  that says "the host was poor" changes nothing in the table.
- Real pictures of the box for the founder, before the merge.
