/**
 * What the list "Hosts I follow" says, on the website's page and in the phone apps
 * (plans/45-phone-apps/17-contacts-and-following.md; plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2f): its heading, a followed host's row, a follower's choice of emails with its hours, the buttons, the
 * empty list, and what is said once after a step.
 *
 * Not here: what only the website's page says (the tick for a host's diary and the sentence about each kind of
 * email: the area "following-web", src/lib/follows/following-web-words.ts, which the apps never read), what the
 * server refuses with (the area "following-refusals", src/lib/follows/refusal-words.ts), the Follow button on a
 * host's page (./host-words.ts), and the emails themselves. The names of the hours are not here: the reader's own
 * device writes them (./day-names.ts).
 *
 * Sentences only. The functions that pick and fill one stand below the list.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { hourSaid } from "./day-names";
import type { Language } from "./languages";
import { partsOf, say } from "./say";

export const FOLLOWING_WORDS = {
  title: "Hosts I follow",
  none: "You do not follow anyone yet.",
  findHost: "Find a host",
  available: "Available now",
  /** Only a copy of the app from before 20 December 2026 shows it, beside "Available now". */
  callNow: "Call now",
  notTaking: "Not taking calls at the moment.",
  /** The reader's own device writes the moment where the mark stands. "Go to the call" follows as a link. */
  nextCall: "My next call: <when></when>.",
  goToCall: "Go to the call",
  /** A followed host whose name may not be shown, because it holds an email address: as a heading. */
  namelessHost: "A host",

  // A follower's choice of emails about one host (plans/31), while such emails are switched on for the whole site.
  emailsAbout: "Emails about {name}",
  /** The same over the choice about a host whose name may not be shown. */
  emailsAboutNameless: "Emails about this host",
  whenAvailable: "When they are available now",
  /** The website's row of the two hours: a list to choose from stands where each mark is. */
  hours: "only between <from></from> and <to></to>",
  /** In both lists, in place of an hour. */
  anyTime: "any time",
  /** The phone apps write the two hours on a line each, with the way to change it under each. */
  hourFrom: "only between: {hour}",
  hourTo: "and: {hour}",
  changeFrom: "Change the first hour",
  changeTo: "Change the second hour",
  closeList: "Close the list",
  save: "Save",
  unfollow: "Unfollow",
  /** What the website's "Unfollow" says when the mouse rests on it. */
  unfollowHint: "Stop following {name}",
  /** Said to someone who has switched these emails off for their own account, while they are on for everyone. "Switch them on" follows as a link. */
  accountOff: "<b>Emails about hosts are switched off for your account</b>, so none are sent whatever is ticked.",
  switchOn: "Switch them on",
  /** The phone apps' own sentence about how many of these emails a person can get: the apps have one kind of email only. Both numbers are the website's. */
  appEmailNote: "You can get an availability email from a host no more than once every {hours, plural, one {# hour} other {# hours}}, and no more than {perDay, plural, one {# email} other {# emails}} about hosts you follow in any 24 hours.",
  /** After the sentence about how many emails there can be. `{zone}`: the time zone's own key, written with spaces ("America/New York"). */
  ownZone: "The hours are in your own time zone ({zone}).",
  /** The same for someone who never chose a zone. */
  ownZoneUnknown: "The hours are in your own time zone.",
  /** The way from this list to the other one, by that list's own title. */
  toContacts: "People I have talked to",

  // What a step answers. "Follow" and "Unfollow" answer with no sentence (the founder, 21 December 2026): the button that changes says it.
  choicesSaved: "Your choice of emails was saved.",
  /** After the one question on the results of a call: "Email you when Anna is available now?" */
  askedOnline: 'Done. You get an email when they are available now, no more than one every {hours, plural, one {# hour} other {# hours}}. You can choose hours, or switch it off, under "Hosts I follow".',
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",
  /** The phone apps, when a step was sent and no answer came. */
  notKnown: "We could not tell whether that was done. Look at what the screen shows now before you try again.",
} as const;

/**
 * The 24 hours a follower can choose between, by name: "12 am", "1 am", up to "11 pm"; in another language as that
 * language writes an hour (./day-names.ts). `own`: what the reader's browser or phone calls its own language
 * ("es-MX"), when known: where that is the reader's language, the hours are written that device's own way.
 */
export const hourNames = (language: Language, own?: string | null) => Array.from({ length: 24 }, (_, hour) => ({ hour, label: hourSaid(hour, language, true, own) }));

/** "Emails about Maya", or the sentence for a host whose name may not be shown (`name` null). */
export function emailsAboutSaid(words: typeof FOLLOWING_WORDS, name: string | null, language: string): string {
  return name === null ? words.emailsAboutNameless : say(words.emailsAbout, { name }, language);
}

/** "The hours are in your own time zone (America/New York)." The zone is left out for someone who never chose one. */
export function ownZoneSaid(words: typeof FOLLOWING_WORDS, timeZone: string | null, language: string): string {
  return timeZone ? say(words.ownZone, { zone: timeZone.replace(/_/g, " ") }, language) : words.ownZoneUnknown;
}

/**
 * The phone apps' two sentences about these emails, one after the other: how many there can be, and whose clock the
 * hours are on. `numbers`: the website's own two (src/lib/follows/rules.ts, `EMAILS`), handed in because this folder
 * reads nothing outside itself.
 */
export function appEmailNoteSaid(words: typeof FOLLOWING_WORDS, timeZone: string | null, numbers: { perHostHours: number; perDay: number }, language: string): string {
  return `${say(words.appEmailNote, { hours: numbers.perHostHours, perDay: numbers.perDay }, language)} ${ownZoneSaid(words, timeZone, language)}`;
}

/** A sentence with stressed words in it as plain words, for a screen that draws it plainly. */
export function plainSaid(sentence: string): string {
  return partsOf(sentence).map((part) => (typeof part === "string" ? part : part.text)).join("");
}

/** The row of the two hours as it is drawn: each list to choose from with the words that stand before it (they are its label), and the words after the last. */
export type HoursRow = { lists: Array<{ list: "from" | "to"; words: string }>; after: string };

function rowOf(sentence: string): HoursRow {
  const lists: HoursRow["lists"] = [];
  let words = "";
  for (const part of partsOf(sentence)) {
    if (typeof part === "string") words += part;
    else if (part.mark === "from" || part.mark === "to") {
      lists.push({ list: part.mark, words: bare(words) });
      words = "";
    } else words += part.text;
  }
  return { lists, after: bare(words) };
}

/** The words of one place in the row. An unseen sign left over where a waiting sentence begins or ends with a list (`fromTheLeft`) is no words: it would be drawn as an empty box. */
const bare = (words: string): string => (/^[\s\u2066-\u2069]*$/.test(words) ? "" : words.trim());

/**
 * "only between [the first hour] and [the second hour]", cut where the two lists stand. A translator moves the two
 * marks to where they belong in their language. A sentence that does not hold each of the two lists exactly once is
 * not drawn (a form with a list missing could not be sent): the English one is, in its place.
 */
export function hoursRow(words: typeof FOLLOWING_WORDS): HoursRow {
  const row = rowOf(words.hours);
  const sound = row.lists.length === 2 && row.lists[0].list !== row.lists[1].list;
  return sound ? row : rowOf(FOLLOWING_WORDS.hours);
}

/**
 * For a copy of the phone app from before plans/171, piece 2f, which writes each hour after a label of its own
 * ("only between: 9 am", "and: 5 pm"): the words before the first hour and before the second. Where a language puts
 * no words before one of them, or the second hour first, such a copy is handed the English two.
 */
export function hourLabels(words: typeof FOLLOWING_WORDS): { between: string; and: string } {
  const [first, second] = hoursRow(words).lists;
  if (first.list !== "from" || first.words === "" || second.words === "") {
    const [between, and] = rowOf(FOLLOWING_WORDS.hours).lists;
    return { between: between.words, and: and.words };
  }
  return { between: first.words, and: second.words };
}
