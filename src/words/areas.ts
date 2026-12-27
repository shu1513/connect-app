/**
 * The areas: which object of English sentences belongs to which translation file
 * (plans/171-the-app-in-your-language.md). `account` here means `src/words/<language>/account.json`.
 *
 * An area is added here in the same change that makes its sentences translatable. The server asks
 * for an area's sentences by its name through `words`, so a name and its English object can never
 * be paired wrongly at one of the many places that use them; and `npm run words:waiting` walks
 * this list to say what a round of translating has to write.
 *
 * An object listed here holds sentences and nothing else that is text: every text in it is handed
 * out for translating. A word the code itself reads (a key such as "recording", a state's name)
 * is kept out of it, or it would come back as "Aufnahme" and the code would no longer know it.
 *
 * For the server only (it reads the disk through src/lib/words.ts): never import it from a file
 * that runs in a browser or in the phone app.
 */
import { ACCOUNT_WEB_WORDS } from "@/lib/account/account-web-words";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { DOOR_WORDS } from "@/lib/app-door/door-words";
import { APP_WORDS } from "@/lib/home/app-words";
import { FACEBOOK_WORDS } from "@/lib/facebook-sign-in";
import { FOLLOWING_WEB_WORDS } from "@/lib/follows/following-web-words";
import { FOLLOW_REFUSALS } from "@/lib/follows/refusal-words";
import { FOLLOWING_WORDS } from "@/lib/home/following-words";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { HOST_WORDS } from "@/lib/home/host-words";
import type { Language } from "@/lib/home/languages";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { PHONE_QUESTION_WORDS } from "@/lib/home/phone-question-words";
import { WAY_WORDS } from "@/lib/home/on-the-way";
import { OPEN_TIMES_WORDS } from "@/lib/home/open-times-words";
import { PAYMENT_LINE_WORDS } from "@/lib/home/payment-line";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { WELCOME_WORDS } from "@/lib/home/welcome-words";
import { ZONE_WORDS } from "@/lib/home/zone-list";
import { SIGN_IN_EMAILS } from "@/lib/sign-in-emails";
import { WAIT_REFUSALS } from "@/lib/waits/refusal-words";
import { wordsIn } from "@/lib/words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { SEARCH_WORDS } from "@/lib/home/search-words";
import { SUGGESTED_WORDS } from "@/lib/home/suggested-words";
import { FRONT_WORDS } from "@/lib/profiles/front-words";
import { HOME_WORDS } from "@/lib/home/home-words";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { REQUEST_PAGE_WORDS } from "@/lib/home/request-words";
import { REQUEST_REFUSALS } from "@/lib/booking/request-refusals";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { NOW_CARD_TERMS_WORDS } from "@/lib/home/now-card-terms-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { CALL_REFUSALS } from "@/lib/payments/refusal-words";
import { WE_TALKED_WORDS } from "@/lib/home/we-talked";
import { MORE_TIME_WORDS } from "@/lib/extend/more-time-words";
import { MORE_TIME_TERMS } from "@/lib/extend/more-time-terms";
import { MORE_TIME_REFUSALS } from "@/lib/extend/refusal-words";
import { RECEIPT_WORDS } from "@/lib/home/receipt-words";
import { TIP_WORDS } from "@/lib/contributions/tip-words";
import { TIP_TERMS_WORDS } from "@/lib/contributions/tip-terms-words";
import { TIP_REFUSALS } from "@/lib/contributions/tip-refusals";
import { ROOM_WORDS } from "@/lib/home/room-words";
import { ROOM_REFUSALS } from "@/lib/video/refusal-words";
import { ENDED_WORDS } from "@/lib/home/ended-words";
import { END_NOW_TERMS_WORDS } from "@/lib/home/end-now-terms-words";
import { AFTER_CALL_WORDS } from "@/lib/home/after-call-words";
import { ENDED_REFUSALS } from "@/lib/call-page/ended-refusals";
import { BECOME } from "@/lib/profiles/become-words";
import { SHARE_LINK_WORDS } from "@/lib/home/share-link-words";
import { TIME_WORDS } from "@/lib/home/time-words";
import { LIST_WORDS } from "@/lib/home/list-words";
import { PERSON_WORDS } from "@/lib/home/person-words";
import { ID_CHECK_WORDS } from "@/lib/home/id-check-words";
import { ID_CHECK_REFUSALS, ID_CHECK_TERMS } from "@/lib/safety/identity-words";
import { AGREEMENT_REFUSALS } from "@/legal/refusal-words";
import { STATEMENT_WORDS } from "@/lib/payments/statement-words";
import { HOST_REQUEST_REFUSALS } from "@/lib/booking/host-request-refusals";
import { HOST_RECEIPT_WORDS } from "@/lib/call-page/host-receipt-words";
import { HOST_CANCEL_TERMS } from "@/lib/call-page/host-cancel-terms";
import { MOVE_CALL_WORDS, MOVE_TERMS_WORDS, PROPOSAL_PAGE_WORDS } from "@/lib/booking/proposal-words";
import { PROPOSAL_REFUSALS } from "@/lib/booking/proposal-refusals";
import { PROPOSE_FORM_WORDS } from "@/lib/home/propose-draft";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { HOST_TERMS } from "@/lib/profiles/host-terms-words";
import { HOSTING_REFUSALS } from "@/lib/profiles/hosting-refusals";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { HOST_PROFILE_TERMS } from "@/lib/profiles/host-profile-terms";
import { HOST_PROFILE_REFUSALS } from "@/lib/profiles/host-profile-refusals";
import { ACCOUNTS_WORDS } from "@/lib/home/accounts-words";
import { ACCOUNTS_TERMS } from "@/lib/profiles/accounts-terms";
import { ACCOUNTS_REFUSALS } from "@/lib/profiles/accounts-refusals";
import { INTRO_VIDEO_WORDS } from "@/lib/intro/intro-words";
import { VIDEO_WORDS } from "@/lib/posts/video-words";
import { HOURS_WORDS } from "@/lib/home/hours-words";
import { HOURS_TERMS } from "@/lib/booking/hours-terms";
import { HOURS_REFUSALS } from "@/lib/booking/hours-refusals";
import { HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { KEPT_TIME_WORDS } from "@/lib/home/kept-time-words";
import { KEPT_TIME_REFUSALS } from "@/lib/booking/kept-refusals";
import { FEWER_HOURS_REFUSALS, FEWER_HOURS_TERMS, FEWER_HOURS_WORDS } from "@/lib/booking/fewer-hours-words";
import { HOST_REQUESTS_WORDS } from "@/lib/home/host-requests-words";
import { HOST_REQUEST_TERMS } from "@/lib/booking/host-request-terms";
import { INVITE_PAGE_WORDS } from "@/lib/home/invite-words";
import { INVITE_REFUSALS } from "@/lib/booking/invite-refusals";
import { AVAILABLE_NOW_WORDS } from "@/lib/home/available-now-words";
import { AVAILABLE_NOW_TERMS } from "@/lib/booking/available-now-terms";
import { AVAILABLE_NOW_REFUSALS } from "@/lib/booking/available-now-refusals";
import { PHOTO_PART_WORDS } from "@/lib/home/photo-words";
import { PHOTO_TERMS } from "@/lib/profiles/photo-terms";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { COUNTRY_CHANGE_WORDS } from "@/lib/home/country-words";
import { GETTING_PAID_WORDS } from "@/lib/home/getting-paid-words";
import { FEE_TERMS } from "@/lib/payments/fee-terms";
import { PAYOUT_REFUSALS } from "@/lib/payments/payout-refusals";
import { COUNTRY_REFUSALS } from "@/lib/profiles/country-refusals";
import { COUNTRY_TERMS } from "@/lib/profiles/country-terms";
import { EARNINGS_BOX_WORDS, EARNINGS_TERMS } from "@/lib/payments/earnings-box-words";
import { EARNINGS_WEB_WORDS } from "@/lib/payments/earnings-web-words";
import { EARNINGS_REFUSALS } from "@/lib/payments/collect-refusals";
import { HOME_HOST_WORDS } from "@/lib/home/home-host-words";
import { REMINDER_WORDS } from "@/lib/home/reminder-words";
import { REMINDER_REFUSALS } from "@/lib/people/reminder-refusals";
import { CALLS_PAUSE_REFUSALS, CALLS_PAUSE_WORDS } from "@/lib/missed-calls/pause-words";
import { HOST_CALENDAR_WORDS } from "@/lib/home/host-calendar-words";
import { DATED_NOTE_REFUSALS, DATED_NOTES_WORDS } from "@/lib/people/dated-note-words";
import { PEOPLE_WORDS } from "@/lib/home/people-words";
import { NOTES_WORDS } from "@/lib/home/notes-words";
import { NOTE_REFUSALS } from "@/lib/people/note-refusals";
import { FEED_WORDS } from "@/lib/home/feed-words";
import { INSIGHTS_WORDS } from "@/lib/home/insights-words";
import { TEXT_POST_WORDS } from "@/lib/home/text-post-words";
import { APP_PIECES_WORDS } from "@/lib/home/app-pieces-words";
import { POST_REFUSALS } from "@/lib/posts/post-refusals";
import { CONNECTION_REFUSALS } from "@/lib/connection/refusal-words";
import { REFUND_TERMS, REFUND_WORDS } from "@/lib/home/refund-words";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";
import { CONNECTION_TERMS, CONNECTION_WORDS } from "@/lib/connection/words";
import { MEMBERSHIP_REFUSALS } from "@/lib/membership/refusal-words";
import { MEMBERSHIP_TERMS } from "@/lib/membership/terms-words";
import { MEMBERSHIP_REASONS } from "@/lib/membership/reason-words";
import { FOURTEEN_DAYS_REFUSALS, FOURTEEN_DAYS_TERMS } from "@/lib/membership/fourteen-days-words";
import { MEMBERSHIP_APP_WORDS } from "@/lib/home/membership-app-words";
import { MEMBERSHIP_TOTAL_WORDS } from "@/lib/home/membership-total";
import { MEMBER_REFUSALS, MEMBER_TERMS, MEMBERSHIP_WEB_WORDS, MEMBERSHIP_WORDS } from "@/lib/membership/member-sentences";
import { DISPUTE_TITLES } from "@/lib/home/dispute-titles";
import { DISPUTE_EMAIL, DISPUTE_EMAIL_TERMS } from "@/lib/disputes/email-words";
import { OWED_TERMS, OWED_WORDS } from "@/lib/disputes/owed-words";
import { DISPUTE_TERMS, DISPUTE_WORDS } from "@/lib/disputes/page-words";
import { DISPUTE_REFUSALS, OWED_REFUSALS } from "@/lib/disputes/refusal-words";
import { DISPUTE_WEB_WORDS } from "@/lib/disputes/web-words";
import { MESSAGES_WORDS } from "@/lib/home/messages-words";
import { MESSAGES_TERMS } from "@/lib/conversations/terms-words";
import { MESSAGE_REFUSALS } from "@/lib/conversations/refusal-words";
import { PROJECT_REFUSALS } from "@/lib/projects/refusal-words";
import { PROJECT_TERMS } from "@/lib/projects/terms";
import { PROJECT_DIARY_WORDS, PROJECT_WORDS } from "@/lib/projects/words";
import { CONTRIBUTION_REFUSALS } from "@/lib/contributions/contribution-refusals";
import { CONTRIBUTION_TERMS } from "@/lib/contributions/contribution-terms-words";
import { CONTRIBUTION_WORDS } from "@/lib/contributions/contribution-words";
import { TIP_PAGE_WORDS } from "@/lib/contributions/tip-page-words";
import { DIARY_NEWS_WORDS } from "@/lib/diary/news-words";
import { DELETE_ACCOUNT_REFUSALS, DELETE_ACCOUNT_TERMS, DELETE_ACCOUNT_WORDS } from "@/lib/profiles/delete-words";
import { DELETE_ACCOUNT_WEB_TERMS } from "@/lib/profiles/delete-web-terms";
import { PAUSED_ACCOUNT_TERMS } from "@/lib/safety/paused-words";
import { EMAIL_CHOICES_WORDS } from "@/lib/notifications/unsubscribe-words";
import { HOST_MEMBERSHIP_REFUSALS, HOST_MEMBERSHIP_TERMS, HOST_MEMBERSHIP_WEB_WORDS, HOST_MEMBERSHIP_WORDS } from "@/lib/membership/host-sentences";
import { HOST_MEMBERSHIP_APP_WORDS } from "@/lib/home/host-membership-app-words";
import { INSIGHTS_MEMBERS_WORDS } from "@/lib/posts/member-words";
import { INSIGHTS_WEB_WORDS } from "@/lib/posts/insights-web-words";
import { MEMBER_BOOK_APP_WORDS } from "@/lib/home/member-book-app-words";
import { MEMBER_BOOK_PAGE, MEMBER_BOOK_REFUSALS, MEMBER_BOOK_TERMS } from "@/lib/membership/book-sentences";
import { MEMBER_RECEIPT_WORDS, MEMBER_TIME_TERMS, MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { REPORT_PAGE_WORDS, REPORT_REFUSALS, REPORT_TERMS } from "@/lib/safety/report-sentences";
import { BLOCKING_WORDS, BLOCK_REFUSALS, BLOCK_TERMS } from "@/lib/safety/block-sentences";
import { BLOCK_WEB_TERMS } from "@/lib/safety/block-web-terms";
import { FACE_CHECK_REFUSALS, FACE_CHECK_TERMS, FACE_CHECK_WORDS } from "@/lib/safety/face-sentences";
import { SAFETY_APP_WORDS } from "@/lib/home/safety-app-words";
import { EMAIL_FRAME } from "@/lib/email-frame-words";
import { PHONE_NOTICE } from "@/lib/notifications/phone-words";
import { PHONE_NOTICE_APP_WORDS } from "@/lib/home/phone-notice-app-words";
import { CALENDAR_ENTRY_WORDS } from "@/lib/calendar/entry-words";
import { SHARE_WORDS } from "@/lib/share-link";
import { REFUND_EMAIL, REFUND_EMAIL_TERMS } from "@/lib/refunds/email-sentences";
import { PAYOUT_EMAIL, PAYOUT_EMAIL_TERMS } from "@/lib/payments/payout-email-words";
import { TIMES_EMAIL, TIMES_EMAIL_TERMS } from "@/lib/booking/times-email-words";
import { MEMBERSHIP_EMAIL, MEMBERSHIP_EMAIL_TERMS } from "@/lib/membership/email-sentences";
import { TAKEBACK_EMAIL, TAKEBACK_EMAIL_TERMS } from "@/lib/disputes/takeback-email-words";
import { BOOKING_EMAIL, BOOKING_EMAIL_TERMS } from "@/lib/booking/email-words";
import { CONTRIBUTION_EMAIL, CONTRIBUTION_EMAIL_TERMS } from "@/lib/contributions/contribution-email-words";
import { FOLLOW_EMAIL } from "@/lib/follows/email-words";
import { WAIT_EMAIL, WAIT_EMAIL_TERMS } from "@/lib/waits/email-words";
import { QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS } from "@/lib/profiles/quiet-host-email-words";
import { SAFETY_EMAIL, SAFETY_EMAIL_TERMS } from "@/lib/safety/email-words";
import { PROFILE_EMAIL, PROFILE_EMAIL_TERMS } from "@/lib/profiles/email-words";

export const AREAS = {
  /** The account page, as the website and the phone apps both say it. */
  account: ACCOUNT_WORDS,
  /** What only the website's account page says: memberships, projects, tips. */
  "account-web": ACCOUNT_WEB_WORDS,
  /** What only the phone apps say, on their own screens (the website never reads this area; the apps carry its files with them). */
  app: APP_WORDS,
  /** What an iPhone says in its own box when it asks for the camera and the microphone (a build that names languages hands it each translation: mobile/app.config.js). */
  "phone-questions": PHONE_QUESTION_WORDS,
  /** What the door for the phone apps says when it refuses a request. */
  door: DOOR_WORDS,
  /** "Also sign in with Facebook", on the account page. */
  facebook: FACEBOOK_WORDS,
  /** The foot of every page. */
  frame: FRAME_WORDS,
  /** "45 minutes", "1 hour 30 minutes", "2 days". */
  lengths: LENGTH_WORDS,
  /** Someone who chose a time on a host's page and is not signed in. */
  "on-the-way": WAY_WORDS,
  /** The money line of a call in a list: "Charged $40.00, $10.00 held". Only the server says it. */
  "payment-line": PAYMENT_LINE_WORDS,
  /** Sign up, sign in, forgot and new password, "check your email". */
  "sign-in": SIGN_IN_WORDS,
  /** The three emails of signing up and signing in. */
  "sign-in-emails": SIGN_IN_EMAILS,
  /** Small things many screens say alike: the countdown, "ago", a person's average, a card's name. The phone apps say them too. */
  small: SMALL_WORDS,
  /** The last step of signing up, and "we have updated our terms". */
  welcome: WELCOME_WORDS,
  /** The names of the time zones, and the words of the list they are chosen from. The phone apps say them too. */
  zones: ZONE_WORDS,
  /** The visitor's front page of the website (piece 2b). Only the website says it. */
  front: FRONT_WORDS,
  /** A host as a card in a list: her price, "Available now", her languages (piece 2b). The phone apps say them too. */
  "host-card": HOST_CARD_WORDS,
  /** Finding a host: the search page and its box, the apps' Search screen, what a search answers (piece 2b). The phone apps say them too. */
  search: SEARCH_WORDS,
  /** "Suggested hosts" on the home page (piece 2b). The phone apps say them too. */
  suggested: SUGGESTED_WORDS,
  /** A host's public page, for someone who looks at it (piece 2e). The phone apps say it too. */
  "host-page": HOST_WORDS,
  /** The month calendar of a host's open times, wherever it is drawn (piece 2e). The phone apps say it too. */
  "open-times": OPEN_TIMES_WORDS,
  /** The list "Hosts I follow" and a follower's choices (piece 2f). The phone apps say it too. */
  following: FOLLOWING_WORDS,
  /** What only the website's Following page says: the tick for a host's diary, the sentence about each kind of email (piece 2f). */
  "following-web": FOLLOWING_WEB_WORDS,
  /** What the server refuses with when someone follows a host or saves a choice of emails (piece 2f). Only the server says it. */
  "following-refusals": FOLLOW_REFUSALS,
  /** "Notify me when a time opens": the small week and its list (piece 2f). The phone apps say it too. */
  notify: NOTIFY_WORDS,
  /** What the server refuses with when someone saves hours for "Notify me" (piece 2f). Only the server says it. */
  "notify-refusals": WAIT_REFUSALS,
  /** The home page of someone who is signed in, without its calendar: the greeting, the next call, "Upcoming calls", "My requests", the green row, "Hosts I follow" (piece 2c). The phone apps say them too. */
  home: HOME_WORDS,
  /** The request box under a chosen time, and the booking screens it leads to (piece 2g). The phone apps say it too. */
  booking: BOOKING_WORDS,
  /** What a person agrees to about the card by pressing the box's button (piece 2g): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "card-terms": CARD_TERMS_WORDS,
  /** What the server refuses with when someone asks a host for a call, at a time or right now (piece 2h). Only the server says it. */
  "booking-refusals": BOOKING_REFUSALS,
  /** "My cards": the cards a person keeps in their account for calls (piece 2h). The phone apps say it too. */
  cards: CARDS_WORDS,
  /** The page of one request for a call, for its customer and its host: where it stands, "Cancel request", the card step (piece 2i). The phone apps say it too. */
  request: REQUEST_PAGE_WORDS,
  /** What the server refuses a step on a request with, and why a request ended before it was sent (piece 2i). Only the server says it. */
  "request-refusals": REQUEST_REFUSALS,
  /** "My calendar" on the home page: its arrows, blocks, key, list view and box, and "Nothing booked this week" (piece 2d). The phone apps say it too. */
  "home-calendar": HOME_CALENDAR_WORDS,
  /** "Call now", as a customer reads it: the button and the price on her page, the box, the points, the wait while it rings for her (piece 2j). Only the server says it. */
  "call-now": CALL_NOW_WORDS,
  /** What a person agrees to about the card by pressing "Call now" (piece 2j): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "now-card-terms": NOW_CARD_TERMS_WORDS,
  /** One call's page before the call, and the lists of calls: the step to confirm the card, the countdown, cancelling, "Past calls" (piece 2k). The phone apps say it too. */
  call: CALL_WORDS,
  /** What the server refuses with when a card is confirmed for a call or a call is cancelled (piece 2k). Only the server says it. */
  "call-refusals": CALL_REFUSALS,
  /** "We talked 7 times · Since March" and "Last time Dec 2" (piece 2k). The phone apps say it too. */
  "we-talked": WE_TALKED_WORDS,
  /** More time during a call, in the bar of the call's screen: the customer's choices, where a request stands, the host's question and its two buttons (piece 2m). Only the server says it. */
  "more-time": MORE_TIME_WORDS,
  /** What more time costs and how it is paid, which a person agrees to by pressing a button of that bar (piece 2m): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "more-time-terms": MORE_TIME_TERMS,
  /** What the server refuses with when a customer asks for more time or the host answers (piece 2m). Only the server says it. */
  "more-time-refusals": MORE_TIME_REFUSALS,
  /** The receipt of each payment of a call, and the one line about its money, on the page after a call: what was held, charged, still to be taken, given back (piece 2o). A receipt of member time is not in it yet; what only a host reads of hers is the area "host-receipt". Only the server says it. */
  receipt: RECEIPT_WORDS,
  /** The tip after a call: the box that asks, the small link that opens it, and the line of a tip on the call's results, for its customer and its host (piece 2p). Only the website says it: the phone apps show nothing of a tip. */
  tip: TIP_WORDS,
  /** What a person agrees to before the card step of a tip (piece 2p): an area of its own, so that a round of translating can leave it out. Only the website says it. */
  "tip-terms": TIP_TERMS_WORDS,
  /** What the server refuses a tip with: an amount too small or too large, a call a tip cannot be given for (piece 2p). Only the server says it, and only to the website. */
  "tip-refusals": TIP_REFUSALS,
  /** The waiting room and the call room, for a call's customer and its host alike: the check before entering, the clock, the stage and its buttons, the chat, leaving, and when a call that is paid for afterwards ends (piece 2l). The phone apps say it too. */
  room: ROOM_WORDS,
  /** What the server refuses with when someone asks to enter a call's room (piece 2l). Only the server says it. */
  "room-refusals": ROOM_REFUSALS,
  /** "End call now": the button, the screen after the press, and what the call's page says about the money of a call ended with it (piece 2n). The phone apps say it too. */
  ended: ENDED_WORDS,
  /** What a person agrees to by pressing "Yes, end the call": the question that says what the press costs (piece 2n). An area of its own, so that a round of translating can leave it out. Only the server says it. */
  "end-now-terms": END_NOW_TERMS_WORDS,
  /** The one page after a call: the stars, "Next call with …", the follow box, how the call ended, where its record stands (piece 2n). Only the server says it. */
  "after-call": AFTER_CALL_WORDS,
  /** What the server refuses with when a call is ended too early or a rating is not taken (piece 2n). Only the server says it. */
  "ended-refusals": ENDED_REFUSALS,
  /** The public page "Become a host": what hosting is, its four steps, who can be a host, the common questions with the fees (piece 3b). Its button reads "Start", a sentence of its own; only the name on the browser's tab is the front page's "Become a host". Only the website says it. */
  become: BECOME,
  /** "Share my link": the button, the website's small menu and what stands beside the button after a press (piece 3b). The sentence that is copied with her link is not in it: it is the area "share". The phone apps say the button's words too. */
  "share-link": SHARE_LINK_WORDS,
  /** Hours and stretches of time inside a host's sentences: "midnight", "2 more hours and 30 minutes", "8 weeks" (piece 3a). The names of days, hours and months are the device's and are not here. The phone apps say it too. */
  time: TIME_WORDS,
  /** Several names said in a row: "Sam and Priya", "Sam, Priya and Leo" (piece 3a). The phone apps say it too. */
  lists: LIST_WORDS,
  /** What a person is called where a name cannot be said ("this customer", "The other person"), beside the stand-ins part 2 already has, and the heading "My notes with Sam" (piece 3a). The phone apps say it too. */
  person: PERSON_WORDS,
  /** The identity check, "Verify who I am", for a host and a customer alike: its page, the two pages Stripe sends a person back to, and the line a host reads where a button would be until she has passed (piece 3g). Its name, "Confirm who I am", is the request box's word (the area "booking"). The phone apps say it too. */
  "id-check": ID_CHECK_WORDS,
  /** What a person agrees to before an identity check is started: the sentence above the button, the box that is ticked, the button itself (piece 3g). An area of its own, so that a round of translating can leave it out. The Identity Check Notice itself stays English. Only the server says it. */
  "id-check-terms": ID_CHECK_TERMS,
  /** What the server refuses with when a check cannot be started, and when a host's step needs a passed check (piece 3g). Only the server says it. */
  "id-check-refusals": ID_CHECK_REFUSALS,
  /** What the server refuses with when a page showed a legal document in a version that is no longer the one due (piece 3g, for the identity check; applying to host and the face check throw it too). Only the server says it. */
  "agreement-refusals": AGREEMENT_REFUSALS,
  /** A host's yearly statement: the page, its table, what each column means, and the words of the file for a spreadsheet (piece 3j). It names memberships, a project's contributions and tips, so only the website says it: the phone apps never carry it. */
  statement: STATEMENT_WORDS,
  /** What the server refuses with when a host answers a request for a call, yes or no (piece 3k). Only the server says it. */
  "host-request-refusals": HOST_REQUEST_REFUSALS,
  /** What only a host reads of her money on the page after a call: what she earned, and in a receipt the fee rows, her share and her payout (piece 3k). "Host's share", the founder's view of the same receipt, and a member's month are not in it. Only the server says it. */
  "host-receipt": HOST_RECEIPT_WORDS,
  /** What a host is told about her pay before she cancels a member's call, which she agrees to by pressing the box's button (piece 3k): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "host-cancel-terms": HOST_CANCEL_TERMS,
  /** "Propose another time" on a waiting request, and the page of one proposal, for the host who sends it and the customer who chooses from it (piece 3p). Only the server says it. */
  proposal: PROPOSAL_PAGE_WORDS,
  /** "Propose another time" for a call that is already booked: the lines on the call's page, the page on which either of its two people proposes, and what the one who chooses reads (piece 3p). Only the server says it. */
  "move-call": MOVE_CALL_WORDS,
  /** What the one who chooses agrees to by pressing the button under a time for a booked call: the call moves, and everything else stays the same (piece 3p). An area of its own, so that a round of translating can leave it out. Only the server says it. */
  "move-terms": MOVE_TERMS_WORDS,
  /** What the server refuses with when someone proposes other times, answers a proposal or moves a booked call (piece 3p). Only the server says it. */
  "proposal-refusals": PROPOSAL_REFUSALS,
  /** What the form of "Propose another time" says by itself: the line of one marked time, the question before its screen is left, and what the apps' screens say with nothing from the server to show (piece 3p). The phone apps say it too. */
  "propose-form": PROPOSE_FORM_WORDS,
  /** The frame of "Hosting": the head of the website's page with its links, "Getting started" with its steps, what applying answers with, and the rows of the apps' Hosting screen (piece 3c). "My host profile" with where a profile stands, the profile form, the two rules, her accounts and her photo are not in it. The phone apps say it too. */
  hosting: HOSTING_FRAME_WORDS,
  /** What a host agrees to and states when she applies or answers the box at the top of her Hosting page: the tick beside the Host Agreement, "business or private", the box for a new version (piece 3c). An area of its own, so that a round of translating can leave it out. Only the server says it. */
  "host-terms": HOST_TERMS,
  /** What applying to host and that box are refused with, and the two refusals every step of the Hosting page shares: no host profile yet, an account that cannot act (piece 3c). Only the server says it. */
  "hosting-refusals": HOSTING_REFUSALS,
  /** "My host profile" on the Hosting page, with "Save rule" and "Who can ask me for a call": where her page stands, "Based in", the profile's form, hiding her page, what each step answers with (piece 3d). The phone apps say it too. */
  "host-profile": HOST_PROFILE_WORDS,
  /** What a host agrees to by saving a cancelling rule or a price: what a customer who cancels late pays her, and the lowest price for a host whose price was zero (piece 3d). An area of its own, so that a round of translating can leave it out. Only the server says it. */
  "host-profile-terms": HOST_PROFILE_TERMS,
  /** What the server refuses with when a host saves her profile, her price, her cancelling rule or who can ask her, or types a handle (piece 3d). Only the server says it. */
  "host-profile-refusals": HOST_PROFILE_REFUSALS,
  /** "My social media accounts": the list of a person's connected accounts and its buttons, "Connect my Instagram", and what they are told when they come back from the network's sign-in (piece 3e). The small word "Unlink" is the Account page's. The phone apps say it too. */
  accounts: ACCOUNTS_WORDS,
  /** What a person reads under each button before they connect an account: what the other company's screen will ask, and what we read (piece 3e). They go ahead on it, so it is an area of its own that a round of translating can leave out. Only the server says it. */
  "accounts-terms": ACCOUNTS_TERMS,
  /** What the server refuses with when an account is connected, taken away or picked as a heading (piece 3e). Only the server says it. */
  "accounts-refusals": ACCOUNTS_REFUSALS,
  /** A host's intro video: the part on her Hosting page, what "Save" and "Remove" answer, and the video's words on her public page (piece 3e). What the founder reads about it stays English. Only the server says it. */
  intro: INTRO_VIDEO_WORDS,
  /** A host's new videos as posts: the section on her public page with the words of one video, and her slide under a connected account with what a press on it answers (piece 3e). The feed's own words are not in it. Only the server says it. */
  videos: VIDEO_WORDS,
  /** "Available hours": a host's page of her hours, her time off and her choices (time zone, call lengths, notice, how far ahead, the break), without the calendar she paints on and without a time kept for one person (piece 3l). The phone apps say it too. */
  hours: HOURS_WORDS,
  /** What a change of her hours or choices means for requests and calls that are already there, and what the tick "Members only" does (piece 3l): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "hours-terms": HOURS_TERMS,
  /** What the server refuses with when a host saves her hours, her time off or her choices (piece 3l). Only the server says it. */
  "hours-refusals": HOURS_REFUSALS,
  /** The calendar a host paints her available hours on: its blocks and boxes, what a screen reader hears of a block, her hours as plain lines, the people who wait for a time in an hour, and the row about them on her home page (piece 3m). The phone apps say it too. */
  "hours-grid": HOURS_GRID_WORDS,
  /** "A time for one person": a time a host keeps for one past customer, as she reads it on "Available hours" (piece 3n): choosing the person, the day and the time, the list of the times she keeps, and what she is told before she proposes another time. The phone apps say it too. */
  "kept-time": KEPT_TIME_WORDS,
  /** What the server refuses with when a host keeps a time, removes one, or proposes another time in place of a request (piece 3n). Three of them are also the hints under the calendar. Only the server says it. */
  "kept-time-refusals": KEPT_TIME_REFUSALS,
  /** "Fewer hours: what happens to my members": the step that interrupts a save of fewer hours (piece 3n): its frame, what changes in her hours, the choices' names. Only the server says it; the apps are sent it only while memberships are fully on for them. */
  "fewer-hours": FEWER_HOURS_WORDS,
  /** What a choice of that step does to a member, to an invitation or an offer, and to what she still owes: she goes ahead on it by pressing the step's button (piece 3n). An area of its own, so that a round of translating can leave it out. Only the server says it. */
  "fewer-hours-terms": FEWER_HOURS_TERMS,
  /** What a look at that step is refused with (piece 3n). Only the server says it. */
  "fewer-hours-refusals": FEWER_HOURS_REFUSALS,
  /** "Requests for calls": the list of the requests a host has to answer, what she reads about the person who asks, the box "Decline" opens, and her own words with a "no" or with times she proposes (piece 3o). Its buttons "Accept" and "Decline" are the words of more time (the area "more-time"). The phone apps say it too. */
  "host-requests": HOST_REQUESTS_WORDS,
  /** The question a host is asked before she accepts a request, with the call's length, time and price, which she agrees to with a press (piece 3o): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "host-request-terms": HOST_REQUEST_TERMS,
  /** Inviting a person: "Earlier requests" and the invitation after a request that ended, for the host who sends it and the person who is invited, and the box "Invite Sam" with the calendar of her hours (piece 3o). The phone apps say it too. */
  invite: INVITE_PAGE_WORDS,
  /** What the server refuses with when a host proposes or invites under a time zone her calendar no longer has, when a person can no longer be invited, and when the hours she painted to invite would leave her members too little time (piece 3o). Only the server says it. */
  "invite-refusals": INVITE_REFUSALS,
  /** "Available now" as a host reads it: the slide in the top bar and on the apps' home screen, what stands behind its "i", why she cannot switch it on yet, and the box of people asking for a call right now (piece 3q). Its name, "Available now", is a host card's word (the area "host-card"). The phone apps say it too. */
  "available-now": AVAILABLE_NOW_WORDS,
  /** What a host is told about her pay before she takes a call now, which she agrees to by sliding "Available now" on (piece 3q): an area of its own, so that a round of translating can leave it out. Only the server says it. */
  "available-now-terms": AVAILABLE_NOW_TERMS,
  /** What the server refuses with when a host switches "Available now" on (piece 3q). Only the server says it. */
  "available-now-refusals": AVAILABLE_NOW_REFUSALS,
  /** "My photo": the photo part on the Hosting page and the Account page, a host's and anyone else's, the apps' photo screen, and the one sentence a try for a photo answers with (piece 3f). The heading "My photo" on the website's two pages is the Account page's word (the area "account-web"). The phone apps say it too. */
  photo: PHOTO_PART_WORDS,
  /** What a person agrees to before their first photo is checked: the question that names the three companies their picture is sent to, and "I agree" (piece 3f). Only the phone apps ask it. An area of its own, so that a round of translating can leave it out. Only the server says it. */
  "photo-terms": PHOTO_TERMS,
  /** What the server refuses a step on a photo with, and the reasons a file is no picture we can use, which a try keeps in English and its sentence looks up (piece 3f). A project's diary pictures are refused with the same reasons. Only the server says it. */
  "photo-refusals": PHOTO_REFUSALS,
  /** "Getting paid": where a host's payout account at Stripe stands, on the website's Hosting page and on the apps' payouts screen, with the page Stripe sends her back to (piece 3h). The apps carry it. */
  payouts: GETTING_PAID_WORDS,
  /** What setting up a payout account is refused with (piece 3h). Only the server says it. */
  "payout-refusals": PAYOUT_REFUSALS,
  /** A host changes the country she is based in, at once or by a move to another country: the form under "Based in", a move while it is under way, and what each step answers with (piece 3h). The apps carry it. */
  country: COUNTRY_CHANGE_WORDS,
  /** What a host reads before she changes her country, starts a move or cancels one: what the press does to her payout account and to where her earnings go (piece 3h). She goes ahead on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "country-terms": COUNTRY_TERMS,
  /** What a change of country and a move are refused with (piece 3h). Only the server says it. */
  "country-refusals": COUNTRY_REFUSALS,
  /** The fee wording a host reads: the fee in words behind "Fees and how I am paid", the fee worked out for her price, the six countries' own fee, and the money she is paid in (piece 3h). It states what she is charged and when she is paid, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "fee-terms": FEE_TERMS,
  /** "My earnings": the box on the Hosting page and the apps' screen, with what is ready, the lines of what is not ready yet, and the head of her last collection (piece 3i). Its heading is the area "hosting"'s. Only the server says it; the apps are sent each sentence filled in. */
  earnings: EARNINGS_BOX_WORDS,
  /** What only the website's earnings box says: a tip's line and a contribution's, and the two among what the ready amount is made of (piece 3i). The phone apps count such money in under "other earnings", so they never carry this area and no file of their door reads it. */
  "earnings-web": EARNINGS_WEB_WORDS,
  /** What states when and how a host is paid, what waits and why, what "Collect earnings" does and costs, and what her last collection did (piece 3i). She relies on it, and accepts the collection charge by pressing, so it is an area of its own that a round of translating can leave out. Only the server says it. */
  "earnings-terms": EARNINGS_TERMS,
  /** What the server refuses a press of "Collect earnings" with (piece 3i). Only the server says it. */
  "earnings-refusals": EARNINGS_REFUSALS,
  /** A host's half of Home: the links beside "Hosting", the heading of the requests that wait for her, "See all 12 requests", and the box "Follow up" with the people of "Haven't seen lately" (piece 3r). The phone apps say it too. */
  "home-host": HOME_HOST_WORDS,
  /** A host's reminders: the bell of "Remind me to check in", the yellow row "Check in with Sam" on her home page, and the box "Reminder" on her calendar (piece 3r). The phone apps say it too. */
  reminders: REMINDER_WORDS,
  /** What the server refuses a reminder with (piece 3r). Three of them are also said by the box itself before anything is sent. Only the server says it. */
  "reminder-refusals": REMINDER_REFUSALS,
  /** The box of a host who is not taking calls, on her home page and her Hosting page: why, what follows a next miss, "Take calls again" and what the press answers (piece 3r). Only the server says it; the apps draw the box they are sent. */
  "calls-pause": CALLS_PAUSE_WORDS,
  /** What "Take calls again" is refused with (piece 3r). The first of them is also the last paragraph of the box of a host only the app's people can start again. Only the server says it. */
  "calls-pause-refusals": CALLS_PAUSE_REFUSALS,
  /** What only a host reads on "My calendar" of the home page: the block and the box of a time people asked her for and of a time she keeps, her notes for a day, the mark of a reminder, what a finished call earned, and the line over the days with what her calls earned and are still to bring (piece 3s). "You earned $40.00" in a call's row is the area "host-receipt"'s. The phone apps say it too. */
  "host-calendar": HOST_CALENDAR_WORDS,
  /** A host's notes with a date: the small form the phone apps are sent beside her notepad, and what writing and removing one answer with (piece 3s). Only the server says it. */
  "dated-notes": DATED_NOTES_WORDS,
  /** What the server refuses with when a host writes a note with a date (piece 3s). Only the server says it. */
  "dated-note-refusals": DATED_NOTE_REFUSALS,
  /** A host's people: "People I have talked to" with its rows and the page about one person, "My followers" with the line of her followers on "Insights", and a customer's newest videos for his host with his own slide for it (piece 3t). What she reads about managing a membership on that list is part 4 and is not in it. The phone apps say it too. */
  people: PEOPLE_WORDS,
  /** A host's notes about a person and about a call: the page she writes on, with no "Save", the latest note beside a coming call, and her notes for each call of the two (piece 3t). The heading "My notes with Sam" is the area "person". The phone apps say it too. */
  notes: NOTES_WORDS,
  /** What the server refuses with when a host saves a note about a person or about a call (piece 3t). Only the server says it. */
  "notes-refusals": NOTE_REFUSALS,
  /** A host's page "Insights": the graph of her last 30 days with what she talked and earned, the people she talked with, her posts with how each did, the numbers under a post on her own page, and the lines about visits to her page (piece 3u). What names her members or tips waits for part 4. The phone apps carry it for the screen's title while nothing has arrived; the server says the rest. */
  insights: INSIGHTS_WORDS,
  /** The feed of posts on the home page, "New from my hosts", and what stands on every post: when it was written, the "…" at its top right (piece 3u). "Available now", "Call now", "Show more" and "Report" are other areas' sentences. The phone apps carry it for what they say by themselves. */
  feed: FEED_WORDS,
  /** A host's short text posts: the line she writes in, the count beside "Post", "Delete" with its box, and what her own posts say to her (piece 3u). Text posts are switched off; the sentences are ready for when they are not. The phone apps carry it for the count, which they make as she types. */
  posts: TEXT_POST_WORDS,
  /** Why a text post was not posted, and the line in the place of her writing line once posting is stopped for her (piece 3u). Only the server says it. */
  "posts-refusals": POST_REFUSALS,
  /** What the small shared pieces of the phone apps say by themselves: the field that chooses a time or a day, the one button of the little box that tells something, a person's photo for a screen reader, "Show more days" (part 4, piece 4a). Only the phone apps say it. */
  "app-pieces": APP_PIECES_WORDS,
  /** The connection check: the line on the website's page, what is said while a check runs, the four answers with a title and a line each, "Test again", and what only the phone apps say about mobile data and a camera that is off (part 4, piece 4j). Its name, "Test my connection", is the Hosting page's word (the area "hosting"). The phone apps carry it: they say it by themselves. */
  connection: CONNECTION_WORDS,
  /** What the phone apps tell a person about their camera's picture before a check starts and while it runs: it is sent to the video service, nobody sees it, and we do not keep it (piece 4j). The person starts the check on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. The phone apps carry it, unlike the other areas of this kind: they say it before the server is asked anything. The website never says it. */
  "connection-terms": CONNECTION_TERMS,
  /** What the door for the phone apps refuses the start of a connection check with (piece 4j). Only the server says it. */
  "connection-refusals": CONNECTION_REFUSALS,
  /** What a membership's steps refuse with, for a member and for a host alike: inviting, joining and resuming, stopping a renewal, "Cancel now", ending, the offers of less and of more time, the price and the time a host may offer, saving her membership (part 4, piece 4b). Only the server says it; the phone apps are sent the finished sentence. */
  "membership-refusals": MEMBERSHIP_REFUSALS,
  /** What a person agrees to when they join or resume a membership: the six sentences beside the box, and the box they tick (piece 4b). A monthly payment that renews by itself, a hold of 72 hours, how to cancel, and the right to cancel within 14 days: an area of its own that a round of translating can leave out until a lawyer has read it. Its recorded version does not change with a translation. Only the server says it. */
  "membership-terms": MEMBERSHIP_TERMS,
  /** The reasons a membership keeps in the database, as a person reads them: why it ended, why an amount goes back to a member's card, why a member's coming call was cancelled (piece 4b). What is saved stays English; `membershipReasonSaid` looks the sentence up when it is shown. Only the server says it. */
  "membership-reasons": MEMBERSHIP_REASONS,
  /** What a member's own "Cancel within 14 days" is refused with, and what they are told when a request is on record and could not be finished (piece 4b). A right the member has by law: like an area of terms, a round of translating leaves it out until a lawyer has read it. Thrown, so its name ends in "-refusals". Only the server says it. */
  "fourteen-days-refusals": FOURTEEN_DAYS_REFUSALS,
  /** What a member's own page says while their request to cancel within 14 days is on record and a rule stops it for now (piece 4b). The same right by law: an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "fourteen-days-terms": FOURTEEN_DAYS_TERMS,
  /** A member's own membership: its page, the invitation, the card step, resuming and paying a month that did not go through, with their names, headings and buttons, where a membership stands, why it is paused, and what is said when something went wrong (part 4, piece 4b2). What tells about money or about cancelling is the area "member-terms". Only the server says it: the phone apps are sent each sentence filled in. */
  membership: MEMBERSHIP_WORDS,
  /** What a member is told about money and about cancelling: what is charged, held, taken or paid back and when, whether the membership renews, and what each way of cancelling, keeping, answering an offer, resuming and paying does, with the monthly receipts (piece 4b2). A member presses a button on these sentences, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "member-terms": MEMBER_TERMS,
  /** What only the website's pages of a member say: the ways back, the browser tab's titles, an invitation's link that is no longer open, and the card form as the browser draws it (piece 4b2). The door for the phone apps never reads it. */
  "membership-web": MEMBERSHIP_WEB_WORDS,
  /** What a member's own step is refused with, where the step itself refuses: the page was drawn for another month (piece 4b2). Only the server says it. */
  "member-refusals": MEMBER_REFUSALS,
  /** The line under "Not found" on the phone apps' screen of a membership (piece 4b2). Only the phone apps say it. */
  "membership-app": MEMBERSHIP_APP_WORDS,
  /** In the form of a host's membership, while she types its price: "Members pay $160.00 a month. Your regular price for 2 hours is $200.00." (piece 4b2). The website's form and the phone apps' screen both make the line as she types; each is handed the sentences by the server. */
  "membership-total": MEMBERSHIP_TOTAL_WORDS,
  /** The names of two pages about a host's money: the page of one bank dispute and the page of one amount she owes back (piece 4h). The phone apps say them too, as their screens' names while the server's answer is on its way. */
  "dispute-titles": DISPUTE_TITLES,
  /** A bank dispute's own page and the apps' screen: the four facts, the bank's reason, where it stands, what was chosen and what became of the answer to the bank, the box of take-backs, what a payment is called, and the apps' short list and home line (piece 4h). Only the server says it. */
  dispute: DISPUTE_WORDS,
  /** A bank dispute's two choices, "Fight it" and "Give the money back", with what each means, until when a host may choose, and what the dispute means for her money (piece 4h). Her first choice cannot be changed, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "dispute-terms": DISPUTE_TERMS,
  /** What only the website calls a payment a bank dispute or a take-back is about: a tip, and a contribution to her project (piece 4h). The phone apps never name such money, so they do not carry this area and no file of their door reads it. */
  "dispute-web": DISPUTE_WEB_WORDS,
  /** What a press of "Fight it" or "Give the money back" is refused with (piece 4h). Only the server says it. */
  "dispute-refusals": DISPUTE_REFUSALS,
  /** Money a host owes back: the list in her earnings box, the page of one take-back after a refund, and the take-back paragraphs of a bank dispute's page, with why it is owed, the sum, and what became of it (piece 4h). Only the server says it. */
  owed: OWED_WORDS,
  /** What is taken from a host's Stripe balance and from when, that nothing is taken meanwhile, and her way to object, "I think this is wrong" (piece 4h). She relies on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "owed-terms": OWED_TERMS,
  /** What "I think this is wrong" is refused with (piece 4h). Only the server says it. */
  "owed-refusals": OWED_REFUSALS,
  /** A refund after a call: the customer's way to ask, where a request stands, the host's three answers ("Full refund", "Partial refund", "No refund"), "Call connection", the form with which a host gives back, the request's short status in "Past calls", and the row "Sam asked for a refund" on a host's home page (part 4, piece 4f). Only the server says it; the apps draw what they are sent. */
  refund: REFUND_WORDS,
  /** What a person relies on about a refund: who decides and until when, what happens to the money while a request waits, the questions asked once more before an answer that cannot be changed, and the app's own answer with its reason, its evidence and where the evidence comes from (piece 4f). An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "refund-terms": REFUND_TERMS,
  /** What the server refuses a step of a refund with: asking, a host's answer, "no refund", giving back (piece 4f). A few are also drawn before anything is sent. Only the server says it. */
  "refund-refusals": REFUND_REFUSALS,
  /** Messages between two people: the Messages page with its list of conversations and the frame around what the app itself wrote to the person, the page of one conversation, the customer's switch for one host, and what only the phone apps say there (part 4, piece 4e). "Messages", "Message", "Send", "Sending…", "Me", "Open" and "More" are other areas' words. What a person wrote is never translated, and what the app wrote to a person is not in it. The phone apps carry it: they say a few of its sentences by themselves. */
  messages: MESSAGES_WORDS,
  /** What a person is told when the word filter held their message back (piece 4e): their own words were not passed on, and why. An area of its own, so that a round of translating can leave it out until a lawyer has read it. Only the server says it. */
  "messages-terms": MESSAGES_TERMS,
  /** Why a person cannot write in a conversation, and what a message that was not sent is answered with: the limits, too long, a conversation that is not there (piece 4e). An empty message is refused with the sentence of an empty post (the area "posts-refusals"). Only the server says it. */
  "messages-refusals": MESSAGE_REFUSALS,
  /** A host's project as she reads it herself: her page "My project", the page of one post with its pictures, the form a post is written with, the contributions to it, what each step answers with, and the part "My project" on her Hosting page (piece 4k). Only the website says it: the phone apps must never show a project, a diary or a contribution, and no file of their door reads it. */
  project: PROJECT_WORDS,
  /** A project as a visitor reads it: the diary's own page with "Contribute", the project's box on a host's public page, and the box after a call (piece 4k). Only the website says it, like "project". */
  "project-diary": PROJECT_DIARY_WORDS,
  /** What a host is told about the money of her project, what ending it and removing a post do for good, where her pictures are sent, what a move to another country does to it, and what a visitor is told before they contribute (piece 4k): an area of its own, so that a round of translating can leave it out. Only the website says it. */
  "project-terms": PROJECT_TERMS,
  /** What the server refuses a host's step on her project, a post or a picture with (piece 4k). Only the website's pages say it. */
  "project-refusals": PROJECT_REFUSALS,
  /** A contribution to a host's project, as its contributor reads it: the page before paying, the contribution's own page with its card step, its payments and "Stop contributing", the card form, why it ended, and what the page's buttons answer with (part 4, piece 4k). A tip's payment is said with the same sentences. It names contributions and projects, so only the website says it: the phone apps never carry it. */
  contribution: CONTRIBUTION_WORDS,
  /** What a person agrees to, or is told about their money and their rights, when they contribute, and on the page of a contribution or a tip: the summary before paying with the box of a monthly contribution (the wording `CONTRIBUTION_WORDING_VERSION` names), the card step, how long it stays open, what stopping does, whose decision a refund is (piece 4k). An area of its own, so that a round of translating can leave it out until a lawyer has read it. Only the website says it. */
  "contribution-terms": CONTRIBUTION_TERMS,
  /** What the server refuses with when an amount cannot be read, when a contribution or a tip is started, stopped or let go, and when a host refunds one (piece 4k). What only the founder or the helper reads is not in it. Only the website says it. */
  "contribution-refusals": CONTRIBUTION_REFUSALS,
  /** A tip's own pages: the page before the card step with the box that asks once more, the tip's reading of the page it lives on afterwards, and what the host's two buttons on the call's results answer with (piece 4k). The box after a call and a tip's line are the area "tip". Only the website says it: the phone apps never carry it. */
  "tip-page": TIP_PAGE_WORDS,
  /** A project's diary outside the project's own pages: "News from my hosts" on the home page, and what a picture of a diary says to someone who cannot see it (piece 4k). Only the website says it: the phone apps never carry it. */
  "diary-news": DIARY_NEWS_WORDS,
  /** "Delete my account": the name of the website's page and the apps' screen and of the button that leads there, the labels of its form, its ways on, and what the app says when no answer to the press came back (part 4, piece 4i). "Password", "My earnings" and "Your account is deleted. …" are other areas' sentences. Only the server says it; the phone apps are sent each sentence. */
  "delete-account": DELETE_ACCOUNT_WORDS,
  /** What a person goes ahead on when they delete their account: that it cannot be undone, what the press does to their calls, requests, memberships, page and photo, what becomes of a host's earnings and of money owed, what is removed and what is kept and for how long, the box they tick and the button (piece 4i). An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "delete-account-terms": DELETE_ACCOUNT_TERMS,
  /** What only the website says before an account is deleted: what happens to monthly contributions and to a contribution or a tip that is only held, and what becomes of a host's project (piece 4i). The same kind of sentence as "delete-account-terms", so a round of translating can leave it out too. The phone apps must never show such a word: they do not carry it, and no file of their door reads it. */
  "delete-account-web-terms": DELETE_ACCOUNT_WEB_TERMS,
  /** Why a press of "Delete my account for good" deleted nothing: the box, a wrong password or code, too many tries, no password, the founder's switch (piece 4i). Only the server says it. */
  "delete-account-refusals": DELETE_ACCOUNT_REFUSALS,
  /** The page of a paused account: that it is paused, what the person can still do, where to write, and why, with the reasons a pause keeps in the database as a person reads them (the app's own pauses, a rule's title, the check under 18) (piece 4i). What is saved stays English; `pauseReasonSaid` looks the sentence up when it is shown. The person relies on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the website says it. */
  "paused-account-terms": PAUSED_ACCOUNT_TERMS,
  /** A host's own membership as she reads it (piece 4d): the "Membership" part of Hosting with her form and her members, the page that shows a change before it is saved, the membership lines on her list of people, and the few lines only the phone app's host screen says. Sent to the apps by the server, filled in; the apps do not carry it. */
  "host-membership": HOST_MEMBERSHIP_WORDS,
  /** What a host is told about her membership's money and about what her steps do: what members pay and what that leaves her after our fee, what switching it off or changing it does, what pausing, ending and an offer of less or more time do, the warning before she ends one, and what she is told after each step (piece 4d). She goes ahead on it, so it is an area of its own: a round of translating can leave it out until a lawyer has read it. Only the server says it. */
  "host-membership-terms": HOST_MEMBERSHIP_TERMS,
  /** What only the website's pages of a host's membership say: the ways around and the browser tab's title (piece 4d). The door for the phone apps never reads it. */
  "host-membership-web": HOST_MEMBERSHIP_WEB_WORDS,
  /** What a host's own membership step is refused with where the step itself refuses (piece 4d). Only the server says it. */
  "host-membership-refusals": HOST_MEMBERSHIP_REFUSALS,
  /** What the phone apps' two screens of a host's membership say by themselves: the line under "Not found" on each, and "Less time" and "More time" (piece 4d). The apps carry it. */
  "host-membership-app": HOST_MEMBERSHIP_APP_WORDS,
  /** What "Insights" and the lines about visits to her page say about a host's members: "12 members", "$300.00 a month", "3 new members" (piece 4d). Only the server says it. */
  "insights-members": INSIGHTS_MEMBERS_WORDS,
  /** What "Insights" says about tips (piece 4d). Only the website's page reads the area: a phone store does not allow an app to name a tip. (The apps' door says this line, in English, only while the founder's switch for tips in the apps is on.) */
  "insights-web": INSIGHTS_WEB_WORDS,
  /** A member's booking: the summary a member reads before booking a call from their membership's time, its labels and buttons, what the press answers with, and why a booking that waited for its month's payment ended (piece 4c). The phone apps are sent it by the server and never carry it. */
  "member-book": MEMBER_BOOK_PAGE,
  /** What a member agrees to by pressing "Book": what the call uses of their month, that a first booking takes the month's held money, what waiting, leaving and "End call now" cost in member time, the rule for cancelling, and until when the call must end (piece 4c). The booking records the version of these words, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "member-book-terms": MEMBER_BOOK_TERMS,
  /** What a member's booking refuses with, and what a request with member time and the rest by card is refused with where it is made (piece 4c). Only the server says it. */
  "member-book-refusals": MEMBER_BOOK_REFUSALS,
  /** Member time on the screens it shares with everything else: a host's page, "My member time" on the home page, the page of a member's booking, the page of a call, and the two parts of a call paid with member time and by card (piece 4c). The phone apps are sent it by the server and never carry it. */
  "member-time": MEMBER_TIME_WORDS,
  /** What a member is told about money and about cancelling on those screens: what a call with member time costs and what is charged beside it, what cancelling it does and did, that a month's amount is only held, what an invitation costs before joining, and what becomes of time that is not used (piece 4c). An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "member-time-terms": MEMBER_TIME_TERMS,
  /** The receipt of a call paid with member time, for the member and for the host: the one line about its money, what was set aside or used, where time that was not used went, and time given back afterwards (piece 4c). Only the server says it. */
  "member-receipt": MEMBER_RECEIPT_WORDS,
  /** What the phone apps' screen of a member's booking says by itself: "My booking", "Open my booking", and that a booking that was sent may or may not have been made (piece 4c). It names no membership. Only the phone apps say it. */
  "member-book-app": MEMBER_BOOK_APP_WORDS,
  /** A report, as the person who makes it reads it: the links to the form, the form with its reasons, the thank-you with the report's number, the report's own page and the one picture's labels (part 4, piece 4g). "Report", "Report this page" and "Block this person" are other areas' words. A report keeps its reason as a key and its text as it was typed: nothing saved comes from here. Only the server says it; the phone apps are sent each sentence filled in. */
  report: REPORT_PAGE_WORDS,
  /** What a person relies on when they report: who reads it, that a report about a person also blocks, that a report does not change what a call is charged, what the Block button of the report's page can cost, who sees the picture and how long it is kept, and what the report "Someone else took my call" does to the call's money (piece 4g). An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "report-terms": REPORT_TERMS,
  /** What filing a report and adding its picture are refused with (piece 4g). Only the server says it. */
  "report-refusals": REPORT_REFUSALS,
  /** Blocking someone: the box that asks, its buttons, what is said after a block, "Block Sam again", "Report or block Sam", and a host's "Decline and block" of a call now (piece 4g). "Block {name}", "Not now" and "No" are other areas' words. Only the server says it; the phone apps are sent each sentence filled in. */
  block: BLOCKING_WORDS,
  /** What a block does and what it costs, asked before it and said after it: a block costs what cancelling costs (plans/143), so a customer's own call past its free time is charged in full (piece 4g). Agreed wording: an area of its own that a round of translating can leave out until a lawyer has read it. The phone apps are sent these questions, so none of them names a contribution. Only the server says it. */
  "block-terms": BLOCK_TERMS,
  /** The two questions before a block that name a monthly contribution (piece 4g). Agreed wording, like "block-terms". Only the website says it: the phone apps never name a contribution, so they do not carry this area and no file of their door reads it. */
  "block-web-terms": BLOCK_WEB_TERMS,
  /** What a block is refused with (piece 4g). Only the server says it. */
  "block-refusals": BLOCK_REFUSALS,
  /** The face check before a call, on its own page: the page's name, "Start the face check", the tries that are left, "Back to my call" (piece 4g). The Face Check Notice itself is a legal document and stays English. Only the server says it. */
  "face-check": FACE_CHECK_WORDS,
  /** What a host is told before she agrees to a face check, and the box she ticks: what is compared with what and by whom, that nothing of it is kept, and what saying no means (piece 4g). An area of its own that a round of translating can leave out until a lawyer has read it. What is recorded is the version of the Face Check Notice she was shown, never these sentences. Only the server says it. */
  "face-check-terms": FACE_CHECK_TERMS,
  /** What keeps a host out of a call until her face check is done, and what a check is answered with (piece 4g). Only the server says it. */
  "face-check-refusals": FACE_CHECK_REFUSALS,
  /** What the phone apps say by themselves about a report and the face check: the line under "Not found" on the report screen, "The message: …" over the form, and the two buttons before a call that needs a face check (piece 4g). The website's call screen says "Do the face check" from here too. */
  "safety-app": SAFETY_APP_WORDS,
  /** The page behind the "stop these emails" link of an email: which emails, the question, the button and what came of it (piece 4l). Only the website says it. */
  "email-choices": EMAIL_CHOICES_WORDS,
  /** The frame every email shares (part 5, piece 5a): "Hi Sam,", "Hello,", the last lines with where to write and how to stop reminders or follower emails, and the two lines an email adds under a message from the app. Written in the language of the person who receives the email. Only the server says it. */
  "email-frame": EMAIL_FRAME,
  /** What a notification on a person's phone says (part 5, piece 5l): one sentence for each kind, which names nobody, no amount and no time, and what the app shows once a "… has written to you" was touched (that one is answered by the door, in the asker's language). A notification is written in the language of the account it goes to, at the moment it is sent. Nothing in it names a tip, a contribution or a project. Only the server says it: the phone apps never carry it. */
  "phone-notice": PHONE_NOTICE,
  /** What the phone apps say by themselves about notifications (part 5, piece 5m): the little box before the phone itself asks whether notifications are allowed, the name of Android's channel "Calls right now", the sentence for a touched notification that is over, and "Someone is asking for a call now.", which the server sends to a host's phone from here too. Android's two other channels are named with the words "My calls" (the area "call") and "Messages" (the area "frame"). The phone apps carry it. */
  "phone-notice-app": PHONE_NOTICE_APP_WORDS,
  /** A call's entry in a person's own calendar (part 5, piece 5n): its title, "Call with Maya Lopez (Creator Blvd)", and its one sentence. The same two wherever a call reaches a calendar: the file in an email, the "Add to calendar" button, a connected Google or Outlook calendar, the list Apple's Calendar subscribes to. Written in the language of the person whose calendar it is, and kept as written. "your host" and "your customer" in a title are the areas "membership" and "delete-account". Only the server says it. */
  "calendar-entry": CALENDAR_ENTRY_WORDS,
  /** The sentence that is copied with a host's link by "Copy link with a sentence" (part 5, piece 5o): "Book a one-on-one video call with me: …". She posts it for other people, so it is in HER language. Only the website's menu has that line: the phone apps do not carry it. */
  share: SHARE_WORDS,
  /** The emails about a refund (part 5, piece 5e): a customer asked, the reminder to the host, the answer, the app's own answer, a request closed, a refund on its way, member time given back: the first lines, the subjects that name no money, and the lines over a link or over what a person typed. Written in the language of the person who receives the email. What a screen says the same is read from the areas "refund", "refund-terms" and "member-time". Only the server says it. */
  "refund-email": REFUND_EMAIL,
  /** What an email about a refund tells a person about money, a deadline or their rights (piece 5e): until when a host can answer a request and what happens if she does not, what an answer does to the charge, where money or member time goes back to and when the bank shows it, and that no refund is given. An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "refund-email-terms": REFUND_EMAIL_TERMS,
  /** The emails about money that goes to a host (part 5, piece 5h): the subjects and the sentences that state no rule, of "We sent you your earnings", "We could not send you your earnings", "You have $40.00 waiting", "A payment to your bank came back" with the bank's reason, "You can now receive payments", and the email about a price that came down with her top price. Written in the language of the host who receives the email. Only the server says it. */
  "payout-email": PAYOUT_EMAIL,
  /** What those emails tell a host about her money: why the app sent her earnings by itself and after how many days, what was sent, what was not and what is still being checked, the collection charge, when the app tries again, what Stripe pays her bank and in which money, what she must put right at Stripe after her bank sent a payment back, and what her price is now and for which requests (piece 5h). She relies on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "payout-email-terms": PAYOUT_EMAIL_TERMS,
  /** What the app writes to a person about a time a host keeps for them, about times that were proposed, and about a call that moved: a message under "Messages" and its email (part 5, piece 5c). "Maya has kept a time for you", "Everything else stays the same." and a call's length are other areas' sentences. Written in the language of the person who receives it. Only the server says it. */
  "times-email": TIMES_EMAIL,
  /** What those messages tell a person about money, a deadline or a rule: nobody else can ask for a kept time and what booking it costs, until when a proposed time is kept and until when one can be chosen, what became of the old request and its card, and the card hold of a call that moved (piece 5c). An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "times-email-terms": TIMES_EMAIL_TERMS,
  /** The emails about a membership, to a member and to a host (part 5, piece 5d): what each is called, what happened and why (why it is paused, as one whole sentence for each reason), and the line over a link. Written in the language of the person who receives the email. Only the server says it. */
  "membership-email": MEMBERSHIP_EMAIL,
  /** What those emails tell a person about money and time: what is held, taken and paid back and when, what cancelling does, until when an offer can be answered and what follows without an answer, the reminder before a month ends, and the note of "Cancel within 14 days" (piece 5d). Wording a person relies on: an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "membership-email-terms": MEMBERSHIP_EMAIL_TERMS,
  /** What a host and a customer are written about a bank dispute (part 5, piece 5f): the subjects, the sentence that opens each message, what the payment is called as its customer calls it, and where to write. Written in the language of the person who receives the message and its email. What the payment is called as its host calls it, and the bank's reason, are the areas "dispute" and "dispute-web". It names a tip and a contribution: only the server says it, in a message and an email, never the phone apps or their door. */
  "dispute-email": DISPUTE_EMAIL,
  /** What those messages tell a person about their money and their rights: until when a host may choose and what happens if she does not, what is held back while a dispute is open, what its customer cannot start meanwhile, how the bank decided and what that means for the money (piece 5f). An area of its own, so that a round of translating can leave it out until a lawyer has read it. Only the server says it. */
  "dispute-email-terms": DISPUTE_EMAIL_TERMS,
  /** What a host is told, in a message from the app and by email, about money she owes back and money that was taken back: what happened (a dispute was lost, a refund was given, Stripe has taken the money, a refund failed after all), why a message comes again, and the subject lines that only say such a thing (part 5, piece 5g). Written in the language of the host who receives it. Only the server says it; the phone apps never carry it, and no file of their door reads it. */
  "takeback-email": TAKEBACK_EMAIL,
  /** What those messages tell a host about her money and her rights: what she owes and how it is worked out, what is taken from her Stripe balance and from when, until when she can object and what that does, what is not owed any more, and what a person at the app does next (part 5, piece 5g). She relies on these, so they are an area of their own that a round of translating can leave out until a lawyer has read them. Only the server says it. */
  "takeback-email-terms": TAKEBACK_EMAIL_TERMS,
  /** The emails about bookings, requests and reminders (part 5, piece 5b): their subjects and the sentences that say what happened, for each step of a booking, the helper's email about new requests, the reminders before a call and before a request runs out, and the two short emails that carry a calendar file. Each is written in the language of the person who receives it. A request that ended without a call keeps these words as a message on the customer's Messages page. Only the server says it. */
  "booking-email": BOOKING_EMAIL,
  /** What those emails tell a person about money, a deadline, a cancelling rule or their rights (piece 5b): what is held or charged and when, that a hold is not a charge, what goes back to a membership or a card, until when a card can be confirmed and what happens if it is not, what is owed after a call paid for afterwards, until when a host can answer, and that she must pass the identity check before she can accept. An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "booking-email-terms": BOOKING_EMAIL_TERMS,
  /** The emails about a contribution to a host's project and about a tip, for the person who gave and for the host (part 5, piece 5i): most subjects, the news itself, why something ended, and the line over a link. Written in the language of the person who receives the email. Only the website's server and the always-on helper say it: the phone apps never carry it, and no file of their door reads it. */
  "contribution-email": CONTRIBUTION_EMAIL,
  /** What those emails tell a person about their money and their rights (piece 5i): what is held, taken, charged, paid back or owed, and when; until when a payment can be cancelled and how a contribution is stopped; what a contribution or a tip is and does not buy; what a pause or an end does to money. An area of its own, so that a round of translating can leave it out until a lawyer has read it. Only the website's server and the helper say it, like "contribution-email". */
  "contribution-email-terms": CONTRIBUTION_EMAIL_TERMS,
  /** The two emails to a follower (part 5, piece 5k): "Anna is available now" and "Anna wrote in her diary", written in the follower's language. Their greeting and last lines are the frame's. Switched off while there is no postal address. The second names a project's diary: only the server's emails say it, never the phone apps or their door. */
  "follow-email": FOLLOW_EMAIL,
  /** "Maya has a time open" (piece 5k): the message from the app to someone who pressed "Notify me", and its email, written in that person's language and kept as written. The email is not sent while there is no postal address. Only the server says it. */
  "wait-email": WAIT_EMAIL,
  /** The line of that email that says how to stop being told about this host (piece 5k): what the law asks for in an email that offers something for sale. An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "wait-email-terms": WAIT_EMAIL_TERMS,
  /** The one email to a host who has gone quiet (piece 5k): "Your page is still here", written in her language. Not written while there is no postal address. Only the server says it. */
  "quiet-host-email": QUIET_HOST_EMAIL,
  /** The last line of that email (piece 5k): that it is an advertisement, and how to stop such emails, as United States law asks. An area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "quiet-host-email-terms": QUIET_HOST_EMAIL_TERMS,
  /** The emails about safety that a person receives (part 5, piece 5j): a report that was looked at, and the opening of a reminder of the rules. Written for the person who receives them, in their language. Only the server says it. */
  "safety-email": SAFETY_EMAIL,
  /** The same emails where they tell a person about money, a rule, a pause and what it stops, a deadline or their rights: what becomes of a call's money after a report, each rule in short, a paused account and why, the warning about low ratings, the face check before a host's calls, an ID that belongs to another account, and a host who is not taking calls (missed calls, or away). The person relies on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it. */
  "safety-email-terms": SAFETY_EMAIL_TERMS,
  /** The emails about a person's page and account (part 5, piece 5j): a host's page approved, an account taken off a profile, and the subject of "Your country has changed". Written for the person who receives them, in their language. Only the server says it. */
  "profile-email": PROFILE_EMAIL,
  /** The same emails where they tell a person about their rights, what a decision stops or ends, and what deleting does and keeps: a page declined or suspended and why, a page that is not shown, an account closed, and the two emails of an account its owner deleted. The person relies on it, so it is an area of its own that a round of translating can leave out until a lawyer has read it. Only the server says it; it names monthly contributions, so the door of the phone apps never reads it. */
  "profile-email-terms": PROFILE_EMAIL_TERMS,
} as const satisfies Record<string, unknown>;

export type Area = keyof typeof AREAS;

/** The sentences of an area in a language: English where a sentence has no translation that is up to date. */
export function words<Name extends Area>(language: Language, area: Name): (typeof AREAS)[Name] {
  return wordsIn(language, area, AREAS[area]);
}
