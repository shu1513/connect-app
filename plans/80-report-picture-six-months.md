# Plan 80: the picture sent with a report is kept 6 months, not 30 days

**Status:** Built with this plan, in one pull request. Written 3 December 2026 by the builder
(Fable), from the code as it is on `main` after pull request 220 and from what the founder
decided that day. Nothing changes in the database's tables.

## For the founder: what this is

Maria, a customer, has a call with Tom, a host. Something goes wrong, and Maria sends a
report with one still picture of the call. Staff look at it and close the report.

Until now the picture was deleted 30 days after the report was closed. But Maria's bank can
still dispute the payment for that call for about four months. By then the picture, which
shows what happened, was gone.

From now on the picture is deleted **6 months after the report is closed**. Everything else
stays as it is: only staff see the picture, no machine compares it with a face, a report can
have one picture, and the report itself stays after the picture is gone.

## What the founder decided (3 December 2026)

1. **6 months after the report is closed**, in place of 30 days. The founder first asked about
   one year. The advice was 6 months: it covers the bank's dispute time with room to spare and
   has a reason that can be named. One year was thought harder to defend in the United Kingdom
   and the European Union, because the picture shows a person who never agreed to it and the
   law there allows keeping it only as long as it is needed. The founder chose 6 months.

## The builder's choices (the founder can change any of them)

- A. **"6 months" means six calendar months, not 180 days.** A report closed on 1 March loses
  its picture on 1 September, at the same time of day. The screens and the documents say
  "6 months", and the clean-up counts the same way. A report closed on 31 August loses its
  picture on the last day of February, since February has no 31st.
- B. **The pictures that are there today follow the new time too.** A picture whose report was
  closed three weeks ago now stays until six months after that closing. Nothing that was
  already deleted comes back.
- C. **The copy of messages kept with a report is left as it is.** The task named it as a
  second thing to move from 30 days to 6 months. Reading the code showed that it was never on
  30 days: it is kept as long as the report itself, and the Privacy Policy says so ("A copy of
  messages kept with a report: for as long as the report is kept"). So it already outlasts
  the picture, and the evidence of one report already stays together. Giving it a deletion
  after 6 months would be a new, shorter rule that nobody asked for.
- D. **The documents state the new time and nothing more.** No sentence about bank disputes
  was added to them: today the documents say that only Connect's staff see the picture, and
  whether it may ever be shown to a bank is a question for the lawyer (see below).
- E. **The new versions are named 2026-12-04.** A document cannot have two versions that take
  effect on one day, and the review's versions took 3 December. The versions' days are counted
  in the world clock (UTC), where it was already 4 December when this was built, so the new
  versions are in effect at once. All documents are still drafts.

## What changes

1. **The clean-up.** `deleteOldReportPictures` deletes a picture when its report was closed
   six calendar months ago or longer. The number is `REPORT_PICTURE_MONTHS = 6` in
   `src/lib/safety/report-words.ts`. The database counts the months forward from the day
   and time the report was closed, in UTC.
2. **The words on the screens**, which are built from that number:
   - the reporter's page of the report: "It is deleted 6 months after we close the report."
     (before a picture is added, and after);
   - staff's card of the report: "It is deleted 6 months after the report is closed".
   The phone apps say no time: their button leads to the website's page.
3. **Two documents get a new draft version, 2026-12-04:**
   - the Privacy Policy: the short version at the top, and the line of the table in section 7;
   - the Terms of Service, section 7.2.
   A new version of the Terms asks everyone to accept the Terms again, as every new version
   of them does. The other six documents do not name the time.
4. **For the lawyer:** a new point in `docs/for-the-lawyer.md` (section 43) and a dated note
   under the older question about 30 days; a dated note under the sentence in the review
   (`docs/legal/lawyer-review-2026-12-03.md`, section 34) that called 30 days defensible.
5. **Tests and the check script** say 6 months: `report-words.test.ts`, `registry.test.ts`,
   `scripts/report-picture-check.ts`. The README's line about that script too.

## Not part of this plan

- A "keep this, there is a case" mark, and a clean-up that leaves a picture alone while a
  refund request, a report or a bank dispute is open. The review asks for them; the founder
  has not.
- How long refund texts are kept.
- Showing the picture to a bank in a dispute. Nothing sends it anywhere today.

## How it is checked

- The unit tests (`npm test`), the type check, lint and a build.
- `scripts/report-picture-check.ts` against the running app, with fixed days: 31 days after
  the closing the picture is still there; a minute short of six months it is still there and
  staff can load it; at six months to the minute it is gone and the report stays; and a report
  closed on 31 August loses its picture on 28 February, not a day later.

## What Astra found (3 December 2026)

Astra (gpt-6.2-astra, high effort) read the first build. Three points, all taken:

1. The first build counted six months back from "now". At the end of a month that ran a day or
   more late: a report closed on 31 August would have lost its picture on 1 March. Now the
   months are counted forward from the closing.
2. The check script used the same counting as the code it checked, so it could not have seen
   that. It now uses fixed days, the end of a month among them.
3. A sentence in the lawyer file said the picture "stays six times as long". It now says what
   is true: after the closing it stays six months, not 30 days.
