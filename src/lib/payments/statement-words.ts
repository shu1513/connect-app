/**
 * The words of a host's yearly statement (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3j): the
 * page /host/statement and the file for a spreadsheet that it offers. Each sentence is the English it was before
 * it moved here, out of the page and out of ./statement.ts.
 *
 * **Only the website says these.** The statement names memberships, a project's contributions and tips, which the
 * phone stores do not allow in the apps. So this file lives beside the statement's sums and not in src/lib/home
 * (the folder the apps' bundler reads), its area, "statement", is not one the apps carry, and no file of the door
 * for the phone apps reads it (./statement.test.ts holds all three).
 *
 * Nothing here is agreed to by a press: the page has no tick and no button that accepts anything. So the lines
 * that say what the statement is and is not ("It is not a tax form.") are in this area with the rest.
 *
 * What goes into a blank: `{app}`, the app's name; `{year}`, the year as four digits; `{amount}`, money as it is
 * written everywhere ("$12.34"); a country's name; a day or a month as the date helper writes it. "<b>…</b>":
 * words the page stresses. A label that another sentence names in quotation marks ("Sent to me", "Given back")
 * is written there as it stands in `columns`; `{earnings}` is the heading of the earnings part of the Hosting
 * page, read from where that page reads it (the area "hosting"), so that it stands once.
 *
 * Sentences only. The functions that pick and fill one are in ./statement.ts.
 */
export const STATEMENT_WORDS = {
  /** The name on the browser's tab. */
  title: "Yearly statement",
  back: "← Hosting",
  heading: "Your statement for {year}",

  /**
   * Where she was based, in a year in which she moved to another country. One move is one whole sentence. A year
   * with two moves or more is said as a list is: the first stay with what follows, each stay in the middle, and
   * the last stay with the country she is in from then on. `{day}`: a day without its year, "14 March".
   */
  basedOne: "Based in {from} until {day}, in {to} from then.",
  basedStart: "Based in {country} until {day}, {rest}",
  basedMiddle: "in {country} until {day}, {rest}",
  basedEnd: "in {country} until {day}, in {last} from then.",

  /** What the statement is and is not, in a box over the table. */
  notice:
    "<b>This is a summary for your own records. It is not a tax form.</b> You are responsible for reporting your own earnings. All amounts are in US dollars. Each amount is counted in the month it was written into {app}'s books, by the clock in UTC; that can be a little after your customer's bank moved the money, and it is not the day your own bank paid you.",
  /** The same box for a host with an amount in another money than US dollars (plans/182, part 12): it names no money, each amount does. */
  noticeMoney:
    "<b>This is a summary for your own records. It is not a tax form.</b> You are responsible for reporting your own earnings. Each amount is in the currency shown with it. Each amount is counted in the month it was written into {app}'s books, by the clock in UTC; that can be a little after your customer's bank moved the money, and it is not the day your own bank paid you.",

  /** Before the row of years to choose from. */
  year: "Year:",
  download: "Download {year} as a file for a spreadsheet",
  keepCopy: "To keep a copy of this page, print it or save it as a PDF from your browser.",

  // The table, on the page and in the file: its first column's heading, the nine columns, and the last row.
  month: "Month",
  columns: {
    paidCents: "Paid by customers",
    givenBackCents: "Given back (refunds)",
    paidByConnectCents: "Carried by {app}",
    feesCents: "{app}'s fees",
    tipFeesCents: "Payment fees on tips",
    shareCents: "My share",
    sentCents: "Sent to me",
    takenBackCents: "Taken back or paid back",
    collectionChargesCents: "Collection charges",
  },
  yearRow: "Year {year}",

  // What "Paid by customers" was paid for, on the page and in the file.
  paidForHeading: "What customers paid for",
  paidFor: {
    call: "Calls paid by card",
    membership: "Membership months",
    contribution: "Contributions to my project",
    tip: "Tips, as the customers paid them (the payment fee is part of it)",
  },
  /** One line of that list on the page: what it was paid for, and the amount. (In the file the two are two cells.) */
  paidRow: "{what}: {amount}",

  // What each column means: folded on the screen, written out on a printed page.
  columnsMean: "What the columns mean",
  means: {
    paidCents: "<b>Paid by customers:</b> what was charged to your customers. A member's month is counted when the member paid it. A tip is counted as the customer paid it; its payment fee is part of that.",
    /** `{december}`, `{january}`: the two months by their names. */
    givenBackCents: "<b>Given back:</b> refunds, in the month the refund was written into our books. A payment of {december} given back in {january} is in two different years.",
    paidByConnectCents:
      "<b>Carried by {app}:</b> what {app} paid itself after you had collected your share. Two things are in it: a refund of a contribution or a tip that {app} once gave from its own money without touching your share (such a refund now lowers your share, and you owe that part back), and what {app} decided not to take back from you of a share you owed back (after a refund, or after a bank dispute that was lost), in the month it decided so. If {app} later takes such a decision off its books again (the bank decided for you after all, say), that shows as a minus.",
    feesCents: "<b>{app}'s fees:</b> the fee on calls, memberships and contributions: Stripe's payment processing fee and {app}'s fee for hosting together. A fee we returned with a refund is taken off again, so a month can show a minus.",
    tipFeesCents: "<b>Payment fees on tips:</b> the card payment fee that is part of what your customers paid for tips.",
    shareCents:
      "<b>My share:</b> what you earned, after refunds. For a member's month it is counted as the calls happen, or when unused time runs out, so it can fall in a later month than the payment. (If your earnings wait in your own Stripe account, a member's month is counted whole in the month the member paid it.) A refund of a call lowers it, also when {app} then does not take the money back from you. A refund of a contribution or a tip lowers it in the same way (one that {app} once paid from its own money did not; that is in \"Carried by {app}\"). These columns are a record of the year, not a balance: what is still owed to you, or by you, is on your Hosting page under \"{earnings}\".",
    sentCents: "<b>Sent to me:</b> what {app} sent to your payout account when you collected, after the collection charge. Nothing is taken off here for money that went back later.",
    /** `{lastDay}`, `{secondDay}`: the last day of a year and the second day of the next, without their years ("31 December", "2 January"). `{january}`: that month by its name. */
    takenBackCents:
      "<b>Taken back or paid back:</b> what went back from you after it had been sent: a share taken back out of a transfer (after a lost bank dispute, or after a refund {app} gave once you had collected), or what you paid back to {app} yourself. (If your earnings wait in your own Stripe account, also a share that was taken out of that account after a lost bank dispute, before you had collected it.) It is counted in the month {app} wrote it into its books, which can be later than the day the money moved (a payment you made on {lastDay} and we recorded on {secondDay} is in {january}).",
    collectionChargesCents: "<b>Collection charges:</b> the charge taken for each collection, yours or one {app} started for you. It is already off \"Sent to me\".",
  },
  /** The last line of that list: what no column holds. */
  notIncluded: "<b>Not included:</b> the payment itself that a customer's bank took back in a dispute (it is not in \"Given back\"). If you had one, ask us for the amounts.",

  // Said by the file only.
  /** The file's first line. The labels it names stand in single quotation marks there, so that a spreadsheet reads the line as one cell. */
  fileNote:
    "{app}: summary of {year} for your own records. Not a tax form. US dollars. Counted by the day each line was written into {app}'s books, in UTC. A payment a customer's bank took back in a dispute is not in 'Given back'. 'Sent to me' is what was sent; what went back from you afterwards (taken back out of a transfer, or paid back by you) is in 'Taken back or paid back', in the month {app} recorded it.",
  /** The file's first line for a host with an amount in another money than US dollars (plans/182, part 12): the money stands on a line of its own over each part. */
  fileNoteMoney:
    "{app}: summary of {year} for your own records. Not a tax form. Each part's amounts are in the currency named on the line above it. Counted by the day each line was written into {app}'s books, in UTC. A payment a customer's bank took back in a dispute is not in 'Given back'. 'Sent to me' is what was sent; what went back from you afterwards (taken back out of a transfer, or paid back by you) is in 'Taken back or paid back', in the month {app} recorded it.",
  /** Over the file's second list. */
  filePaidFor: "Paid by customers in {year}, by what it was paid for",
} as const;

export type StatementWords = typeof STATEMENT_WORDS;
