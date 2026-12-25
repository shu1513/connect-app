/**
 * What a change of a host's hours or choices MEANS for requests and calls that are already there, and for her
 * members (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3l; rule 3 of part 3): "They apply to requests
 * made from now on", "Calls already booked still happen", and what the tick "Members only" does to her hours.
 *
 * She goes ahead on these words: a wrong translation would tell her that a booked call is cancelled, or that it is
 * not. So they stand in an area of their own, "hours-terms", which a round of translating can leave out until a
 * lawyer has read them. Only the server says them (the website's page and steps, and the door for the phone apps,
 * which sends them as finished sentences): the apps do not carry them.
 *
 * Sentences only. Imports nothing.
 */
export const HOURS_TERMS = {
  /** Said after "Save" under "My choices": her time zone, her call lengths with their prices, the notice, how far ahead, the break. */
  choicesSaved: "Your calendar settings were saved. They apply to requests made from now on.",
  // Her hours, saved as one set from the calendar she paints on (plans/94), and one stretch changed or removed in a phone app installed before it.
  hoursSaved: "Your hours are saved. Calls already booked still happen.",
  hoursRemoved: "Those hours were removed. Calls already booked in them still happen.",
  hoursChanged: "Those hours were changed. Calls already booked in the old hours still happen.",
  offAdded: "Your time off was added. Calls already booked in it still happen; cancel them yourself if you need to.",
  /** Said after the step "Fewer hours: what happens to my members", when her hours and her choices for them were saved together. */
  cutSaved: "Your hours were changed, and your members were told what you chose for them. Months that have started go on as they are.",
  /** Beside the tick "Members only", in the list of weekly hours of a phone app installed before the calendar. */
  membersHint:
    'Hours marked "Members only" can be booked by your members with their membership time, and by nobody else. They count toward the room you have for members like any other hours.',
} as const;
export type HoursTerms = typeof HOURS_TERMS;
