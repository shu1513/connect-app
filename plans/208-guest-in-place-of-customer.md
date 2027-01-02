# Plan 208: the screens say "guest" in place of "customer"

1 January 2027. Asked for by the founder.

## What the founder asked for

1. "right now we have 2 ratings, as a host, I have my host rating, and my customer rating. the word 'customer'
   doesn't sound good or comfortable to people. I wonder if we have a better way."
2. Shown the choices ("guest", "When I host / When I book", and why not "fan", "member", "caller"), and Astra's
   answer (also "guest"): **"Use 'guest'"**.
3. "I generally don't like the word 'customer' so if there are other places in the app where we have 'customer'
   that we could switch to 'guest', I think that would be helpful".
4. "I will later change 'host' to 'creator'. does that change anything?" Astra then preferred "caller" with
   "guest" second; other creator services mostly say "fan". The builder still leaned to "guest" (the warm word;
   "caller" reads like a call centre; "fan" is wrong for a creator who books another creator). The founder,
   again: **"Use 'guest'"**.
5. "should the legal agreements make clear that 'guest' means 'customer'?" Answered yes, as a point for the
   lawyer (`docs/for-the-lawyer.md`, section 160); the agreements themselves are not changed without his word.

## What is built

**Every sentence a host or a guest reads says "guest"**: on the website, in the phone apps (they are sent the
same sentences), in emails and in phone notifications. About 140 words in 50 files of sentences. Examples:

- The Account page: "As a host:" and "As a guest:". A request for a call now: "As a guest: ★ 4.9 from 12 ratings".
- In place of a name that may not be shown: "A guest", "this guest", "your guest", "the guest".
- Money, as a host reads it: "The guest's card could not be charged for your call", "{amount} is held on the
  guest's card", "Refund to the guest", "The guest's bank is disputing this charge", "Paid by guests" on the
  yearly summary, "whatever card the guest pays with" in the fee line.
- Emails to a host about a bank dispute, a refund request, money owed back, a tip, a face check.
- The pause for low ratings: the warning, the email and the paused page say "your average rating as a guest".
- Beside a call's title: "(you are the guest)". A paused member: "You can still book Maya like any guest."

Only the word changed. Nothing about what the app does, stores or charges changed. The names in the code (the
role `"customer"`, `customerId`, the blank `{customer}` inside a sentence) stay: nobody reads them.

**Translations.** A changed English sentence waits in English in every language until the next "translate" round
(plan 171). Every language is still closed.

## What is not changed, and why (kept up to date)

1. **The legal agreements** (`src/legal/documents/`) and the notes on their versions (`src/legal/versions.ts`):
   they still say "customer". The founder's word is needed, and the lawyer's view (section 160).
2. **What is sent to a bank as evidence in a dispute** (`src/lib/disputes/proof.ts`): "customer" is the bank's
   and Stripe's own word.
3. **Staff's own pages and messages**: the Admin pages, the founder's view of a call's record ("Paid by the
   customer", "Customer time"), the emails and notices to the founder. They were left so that this change stays
   a change of what hosts and guests read. They can follow in a change of their own; it is only words.
4. **Sentences that are saved in the database in English and compared or read apart later**:
   - the reason a request ended ("taken back by the customer", "cancelled by the customer", "the customer's
     account was closed or paused"): the code compares the saved text;
   - "A customer reported that someone else took this call (R-12)…": the report's number is read out of the saved
     sentence; and the two sentences saved with it ("The customer reported that someone else took this call, and
     the two were in it together for 3 minutes or less.").
   Changing these needs the code to know both the old and the new sentence. Two of them are read by a host and a
   guest on a call's page, rarely (a report that someone else took the call).
5. **Two sentences about the law, word for word in a legal document**: "If I host calls, I am the person customers
   will see on them" (the identity check's notice holds it to the letter), and the founder's line "EU rules
   require a business to give customers its real name and a contact address" (any business and its customers).
6. **Lines only a developer reads** (the server's log), Stripe's own "customer record", web addresses such as
   `/api/customer-videos`.
7. **A pause saved before this change keeps its old sentence.** The reason of an automatic pause is saved in
   English when the pause is made and looked up when it is shown. A pause made before this change was saved
   with "as a customer" or "customers told us", which the look-up no longer knows: its reader sees that old
   English sentence, untranslated. No code was added for it, because there are no real accounts yet (Astra
   found this; not taken, for that reason).

## How it was checked

- The unit tests (5,252) pass, with every pinned sentence brought in step; type check and lint pass.
- The sentences pinned in the check scripts (`scripts/*-check.ts`) were brought in step by hand. The check scripts
  themselves were not run: they need the shared test database.
- `npm run words:waiting` still runs.
- The real Account page was opened on the test website, signed in as the test host: it reads "As a host:" and
  "As a guest:".
- Astra (gpt-6.3-astra, effort high) read the change and found three points. Taken: the refund reason "The
  guest, in the United Kingdom or Europe, used a legal right to cancel or to a remedy." still said "customer",
  and a guest and a host read it. Not taken: the two about pauses saved before this change (point 7 above).
- The shared local test database was brought up to date with the migrations on main, to open the page.
