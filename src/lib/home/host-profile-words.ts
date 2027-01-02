/**
 * "My host profile" on the Hosting page, with the two rules a host sets under it, "Save rule" and "Who can ask me
 * for a call" (the area "host-profile", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3d): where her
 * page stands, "Based in", the profile's form (her name, her handle, "About me", the languages she can hold a call
 * in, her price, her country when she applies), hiding her page, and what each step answers with. The website's
 * Hosting page and the phone apps' two Hosting screens say them.
 *
 * Not here: what a step is refused with (the area "host-profile-refusals"), and what she agrees to by saving a
 * price or a cancelling rule (the area "host-profile-terms"); both are the server's to say
 * (src/lib/profiles/host-profile-refusals.ts, host-profile-terms.ts). The names of the 51 languages and of the
 * countries are no sentences. "Close the list" is the apps' own word (./app-words.ts) and the small "Save" under
 * "Who can ask me for a call" is the Following page's (./following-words.ts).
 *
 * Sentences only; the functions that fill one stand in src/lib/profiles/host-profile-said.ts, or in the apps'
 * screens.
 *
 * In this folder, importing nothing, because the phone app reads it too.
 */
export const HOST_PROFILE_WORDS = {
  title: "My host profile",

  // Where a profile stands.
  /** Short (the founder, 27 December 2026): the steps above it say what the page waits for. */
  pending: "Your page is not public yet.",
  // A declined page stays declined until staff change it: an edit no longer sends it back for another look (plans/62-stand-in-hosts.md, decision 26).
  declined: "Your profile was not approved and is not public. Contact support if you think this is a mistake.",
  suspended: "Your profile has been suspended and is not public. Contact support if you think this is a mistake.",
  approvedHidden: "Your page is ready, but hidden by you. Nobody can find it.",
  /** Her page's address follows, as a link, as after `approvedPublic` (plans/188-unlisted-page.md; "unlisted" is the founder's word). */
  approvedUnlisted: "Your page is unlisted:",
  /** Her page's address follows, as a link: written out, so that what she reads is what the link gives. */
  approvedPublic: "Your page is public:",
  /** On the website, under a declined or suspended profile. `{reason}`: what a person on staff typed, as they typed it. */
  reason: "The reason: {reason}",
  /** In the phone apps, in place of what a person on staff typed when a profile was declined or suspended (plans/45, decision 6a). */
  reasonElsewhere: "The reason is in the email we sent you, and on the website.",
  /** Where a host is told her own handle: as an address ("/@handle", the address of her page since 28 December 2026), never as a bare "@handle", which would read like a social media account. */
  address: "My {app} address: /@{handle}",
  /** Beside the field of her page's address, while she types: whether the address in it can still be had. One word each. */
  addressFree: "Free",
  addressTaken: "Taken",
  /** The same on the apps' form, where nothing can be typed over it. */
  addressFixed: "My {app} address: /@{handle}. It cannot be changed.",
  /** The one line under "My host profile" on the apps' Hosting screen: her name, her address, her country. */
  summary: "{name} · My {app} address: /@{handle} · {country}",
  // ("Country", not "Based in": the founder, 1 January 2027. The names of the two sentences stayed.)
  basedIn: "Country: {country}",
  /** For a host who can neither change her country at once nor start a move. */
  basedInFixed: "Country: {country} (to change it, write to support)",

  // The form.
  /** The label of her name on the form she applies with. */
  nameApply: "Display name (what people see)",
  name: "Display name",
  handle: "Handle (the address of my page: /@my_handle)",
  handleHint: "3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.",
  about: "About me (up to {max, plural, one {# character} other {# characters}})",
  languages: "Languages I speak",
  /** The line the website's list of languages folds behind. `{most}`: the most she can choose. */
  languagesChoose: "Languages I speak (choose 1 to {most})",
  /** What opens the list in the phone apps. */
  languagesOpen: "Choose (up to {most})",
  languagesNone: "You have not chosen your languages yet. Tick the ones you can hold a call in, so people know they can talk with you.",
  /**
   * She types her price per hour (plans/194, part 2; the founder, 30 December 2026). The label names no lowest
   * price: a price that is too low or too high gets a red line under the field (`priceAtLeast`, `topPrice`).
   */
  priceLabel: "Price per hour, in US dollars",
  /** The same for a price in Australian dollars (plans/182). */
  priceLabelAud: "Price per hour, in Australian dollars",
  /** The same for a price in any other money of a host's country (plans/189): `{money}` is "euros". */
  priceLabelOwn: "Price per hour, in {money}",
  /** Under the field while she types. `{amount}`: her hourly price divided by 60, "$1.67". */
  pricePerMinute: "{amount} per minute",
  /** Under it, only for a typed price that cannot be divided by four to the cent ($99.99). `{amount}`: "$100.00". */
  priceTakenAs: "Taken as {amount} per hour.",
  /** The red line under the field for a price that is too low, the sentence the server refuses it with. `{amount}`: "$4.00". */
  priceAtLeast: "Your price must be at least {amount} per hour.",
  /**
   * The red line for a price that is too high, the sentence the server refuses it with. A host the founder gave a
   * higher top price than everyone's also reads it under her field, for her own top price (plans/48).
   */
  topPrice: "Your price can be up to {amount} per hour.",
  countryAsk: "Which country are you in?",
  /** The first line of the list of countries, while none is chosen. */
  countryChoose: "Choose my country",
  /**
   * Under the list of countries of someone who was given a guess (country-guess.ts). True whatever she chooses
   * afterwards: the website keeps it there, the app takes it away once she has chosen another country.
   */
  countryGuessed: "We guessed your country from your device's time zone or your network. Please check that the country shown is the one you live in.",
  countryHint:
    "For now, hosts can only be paid in these countries. Choose carefully: your payout account is opened for this country. Until your first request or booking you can change it at once; after that a change needs a new payout account at Stripe. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
  create: "Create my host profile",
  save: "Save profile",

  // Said by the phone apps only.
  /** The phone app asks once more before it sends an application: the two things that cannot be put right by her afterwards. */
  createAsk: "Create your host profile?",
  handleForGood: "Your handle cannot be changed later. Your country can be changed at once only until your first request or booking; after that a change needs a new payout account at Stripe.",
  notYet: "Not yet",
  /** What opens a list of countries. */
  choose: "Choose",
  /** On the apps' Hosting screen: the way to the form. */
  change: "Change my profile",
  backToHosting: "Back to Hosting",

  // The grey words on a row of the Hosting page, which say what is set now (plans/183-hosting-rows-open-in-place.md).
  /** On "My host profile". `{price}`: her price per hour, "$80.00" (plans/194, part 2). */
  rowPrice: "{price} per hour",
  /** On "Who can ask me for a call". */
  rowAnyone: "Anyone",
  rowConfirmed: "ID confirmed only",

  // The three ways her page can stand (plans/188-unlisted-page.md). "Unlisted" is the founder's word (28 December
  // 2026): her page opens with its address, and she is in no search. One line says how it stands, "My page: Public",
  // with a small grey "Change" beside it; that opens three radio buttons, each with what it does, and "Save" (the
  // founder, 28 December 2026: a bar of three words made it too easy to switch).
  /** Before the three choices. */
  visLabel: "My page",
  /** How her page stands now, in one line. */
  visStands: "My page: {state}",
  /** The small grey word beside it, which opens the three choices. */
  visChange: "Change",
  visPublic: "Public",
  visUnlisted: "Unlisted",
  visHidden: "Hidden",
  visPublicLine: "Anyone can find me in search.",
  // (The second sentence is the founder's wish, 28 December 2026: say that a search for her handle does not find her.)
  visUnlistedLine: "Only people with my link can find me. A search for my handle does not find me.",
  // (No word about who can still open it: the phone apps are sent these words, and they never name a membership.
  // The website says its own line here, `hiddenPageLine` of the area "host-membership-web": the founder, 1 January 2027.)
  visHiddenLine: "Nobody can find my page. Calls already booked still happen.",
  /** The button under the three, shown only while her choice is another than the saved one. Not "Save profile": that button stands right above. */
  visSave: "Save",
  // The button from before the bar: only an installed copy of the phone apps from before 28 December 2026 shows it.
  hide: "Hide my profile (calls already booked still happen)",
  stopHiding: "Stop hiding my profile",

  // What each step answers with.
  saved: "Your host profile was saved.",
  nowHidden: "Your profile is now hidden. Calls already booked still happen.",
  nowShown: "Your profile is no longer hidden.",
  nowPublic: "Your page is now public.",
  nowUnlisted: "Your page is now unlisted. It opens with its link and is not in the search.",
  cancelRuleSaved: "Your cancelling rule was saved. It applies to calls created from now on.",
  verifiedOn: "Saved. From now on, only people who have confirmed their ID can ask you for a call.",
  verifiedOff: "Saved. Anyone can ask you for a call again.",

  // The two rules a host sets. (What the cancelling rule says is agreed wording: the area "host-profile-terms".)
  cancelSave: "Save rule",
  verifiedTitle: "Who can ask me for a call",
  /**
   * The row's title asks and this answers (the founder, 31 December 2026; before: "Only people who have confirmed
   * their ID can ask me for a call."). The grey line that stood under it ("Stripe checks a photo ID and a selfie. You
   * see only the result. Requests already waiting stay.") went the same day, on his word.
   */
  verifiedLabel: "Only people who have confirmed their ID.",
} as const;
