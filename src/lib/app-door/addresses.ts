/**
 * Everything the phone app can ask the server, one line for each operation
 * (plans/45-phone-apps/20-the-whole-journey.md, "The build, file by file").
 *
 * An operation is an address under /api/app and the way it is asked. One file can hold two: the
 * report address answers its form (GET) and takes the report (POST). Each line says whether the
 * operation only READS or CHANGES something, whatever the way it is asked: a touched notification
 * asks where it leads with a POST, and only reads.
 *
 *   a read    names the app's own reader that takes its answer (a file in mobile/src/lib and a
 *             function in it), or "picture" for the one that answers with a picture.
 *             scripts/app-sweep-check.ts asks every read, before and after things about a
 *             project and a tip happen, and nothing a phone is told may change.
 *   a change  names the check script that plays it. The sweep sends none of them.
 *
 * addresses.test.ts holds this list against the folder src/app/api/app, both ways round. So a new
 * address cannot be merged without a line here, and a new read cannot be left out of the sweep.
 *
 * A plain list: nothing here is read by the server or by the app.
 */
export type AppOperation = {
  /** The address under /api/app, written as its folder is. */
  path: string;
  method: "GET" | "POST";
  does: "read" | "change";
  /** For a read: "<file in mobile/src/lib>:<function>", or "picture". */
  reader?: string;
  /** For a change: the script in scripts/ that plays it (without ".ts"). */
  playedBy?: string;
};

const read = (path: string, reader: string, method: "GET" | "POST" = "GET"): AppOperation => ({ path, method, does: "read", reader });
const change = (path: string, playedBy: string): AppOperation => ({ path, method: "POST", does: "change", playedBy });

export const APP_OPERATIONS: AppOperation[] = [
  // Opening, and the last step of signing up.
  read("start", "opening-rules:isStart"),
  // What the sign-up form shows above its button (plans/112-sign-up-on-one-page.md). The account itself is made by the login tool's own address.
  read("sign-up", "where-rules:isSignUpStep"),
  read("welcome", "where-rules:isWelcome"),
  change("welcome", "app-door-check"),

  // The home page, search, a host's page, photos.
  read("home", "home-rules:isHome"),
  change("suggestions/[step]", "app-home-check"),
  read("search", "host-rules:isSearch"),
  read("hosts/[handle]", "host-rules:isHostPage"),
  change("hosts/[handle]/[step]", "app-hosts-check"),
  change("hosts/[handle]/visit", "visits-check"),
  change("hosts/[handle]/wait", "app-hosts-check"),
  change("hosts/[handle]/wait/stop", "app-hosts-check"),
  change("hosts/[handle]/wait/hide-now", "app-home-check"),
  read("photos/[id]", "picture"),

  // Asking for a call, the ID check, a host's requests.
  read("hosts/[handle]/book", "book-rules:isBookSummary"),
  change("hosts/[handle]/book", "app-booking-check"),
  read("bookings/[id]", "book-rules:isBooking"),
  change("bookings/[id]/[step]", "app-booking-check"),
  read("identity", "book-rules:isIdentity"),
  change("identity/start", "app-booking-check"),
  read("requests", "book-rules:isRequests"),

  // Calls: the list, a call's page, the room, during the call, after it.
  read("calls", "call-rules:isCalls"),
  read("calls/[id]", "call-rules:isCallPage"),
  change("calls/[id]/[step]", "app-calls-check"),
  // "Propose another time" with every time that works (plans/131, part 3): the form for a booked call, and a proposal's own screen.
  read("calls/[id]/move", "proposal-rules:isMoveForm"),
  change("calls/[id]/move", "app-proposals-check"),
  read("proposals/[id]", "proposal-rules:isProposal"),
  change("proposals/[id]/[step]", "app-proposals-check"),
  read("calls/[id]/room", "room-rules:isRoom"),
  read("calls/[id]/live", "room-rules:isLive"),
  change("calls/[id]/quality", "app-during-check"),
  change("connection-test", "app-connection-check"),
  read("calls/[id]/ended", "room-rules:isEndedScreen"),
  read("calls/[id]/results", "results-rules:isResults"),
  read("calls/[id]/refund", "refund-rules:isRefund"),
  read("calls/[id]/refund/[step]", "refund-rules:isRefundLook"),
  change("calls/[id]/refund/[step]", "app-refunds-check"),

  // Reports.
  read("report", "room-rules:isReportForm"),
  change("report", "app-room-check"),
  change("report/saved/[reference]/block", "app-conversations-check"),
  change("report/saved/[reference]/picture", "app-room-check"),

  // "Available now".
  read("now", "now-rules:isNow"),
  change("now/[step]", "app-now-check"),
  read("hosts/[handle]/now", "book-rules:isBookSummary"),
  change("hosts/[handle]/now", "app-now-check"),

  // Notifications.
  change("phones", "app-notices-check"),
  change("phones/end", "app-notices-check"),
  read("phones/notice", "phone-notice-rules:isNoticeOpened", "POST"),

  // Memberships, the member's side and the host's.
  read("memberships", "membership-rules:isMembershipList"),
  read("memberships/[id]", "membership-rules:isMembership"),
  change("memberships/[id]/[step]", "app-membership-check"),
  read("hosts/[handle]/member-book", "membership-rules:isMemberBook"),
  change("hosts/[handle]/member-book", "app-membership-check"),
  read("host/membership", "host-membership-rules:isHostMembership"),
  read("host/membership/change", "host-membership-rules:isHostOfferChange"),
  change("host/membership/change", "app-host-membership-check"),
  change("host/membership/members/[id]/[step]", "app-host-membership-check"),

  // Hosting: the profile, accounts, the photo, the payout account, hours.
  read("hosting", "hosting-rules:isHosting"),
  change("hosting/[step]", "app-hosting-check"),
  change("hosting/accounts/[id]/[step]", "app-hosting-check"),
  change("hosting/photo", "app-hosting-check"),
  change("hosting/photo/[step]", "app-hosting-check"),
  change("hosting/intro/[step]", "app-intro-video-check"),
  read("hosting/payouts", "hosting-rules:isPayouts"),
  change("hosting/payouts/start", "app-hosting-check"),
  read("hosting/calendar", "calendar-rules:isCalendar"),
  change("hosting/calendar/[step]", "app-calendar-check"),

  // A host's money: earnings, money owed back, bank disputes.
  read("hosting/earnings", "earnings-rules:isEarnings"),
  change("hosting/earnings/collect", "app-earnings-check"),
  read("hosting/owed/[id]", "owed-rules:isOwed"),
  change("hosting/owed/[id]/object", "app-owed-check"),
  read("hosting/disputes/[id]", "dispute-rules:isDispute"),
  change("hosting/disputes/[id]/choose", "app-disputes-check"),

  // Contacts, following, messages.
  read("contacts", "people-rules:isContacts"),
  change("contacts/[key]/[step]", "app-people-check"),
  // Her notes for each call with one person (plans/164-we-talked.md, part 4).
  read("contacts/[key]/notes", "people-rules:isCallNotes"),
  // A customer's newest videos, for the host he books (plans/166-a-customers-videos-for-his-host.md, part 2): the row with its pictures.
  read("customer-videos", "customer-videos-rules:isCustomerVideos"),
  // A host's reminders on her calendar (plans/159-reminders-on-the-calendar.md, part 3): whom one can be about, and "Save", "Remove", "Done".
  read("reminders/[step]", "home-rules:isReminderPeople"),
  change("reminders/[step]", "check-in-app-check"),
  // The home row "… requested and got an automatic refund" (plans/177, part 1): a look at it, and its "×".
  change("refund-notices", "app-home-check"),
  // The home row "… has new openings" (plans/191, rule 3): its "×".
  change("room-back", "app-home-check"),
  read("following", "people-rules:isFollowing"),
  // "My cards" (plans/121-saved-cards.md).
  read("cards", "book-rules:isCards"),
  change("cards/[id]/[step]", "app-booking-check"),
  change("following/[key]/[step]", "app-people-check"),
  read("hosting/followers", "people-rules:isFollowers"),
  // "Insights" (plans/161-post-results.md, part 4): her followers day by day, her requests, and how each post did.
  read("hosting/insights", "insights-rules:isInsights"),
  // The two small signals of the home feed (plans/161, R1 and R2): posts that were on the screen, and a press on a host's name.
  change("posts/seen", "app-posts-check"),
  change("posts/[id]/pressed", "app-posts-check"),
  // A host's new videos (plans/103-new-videos-as-posts.md, part 3). The videos themselves come with a host's page and with home.
  read("feed", "post-rules:isFeedMore"),
  change("posts/[id]/hidden", "app-posts-check"),
  // A host's short text posts (plans/144-text-posts-by-hosts.md, part 4). The posts themselves come with her page and with home.
  change("posts/text", "app-posts-check"),
  change("posts/text/[id]/delete", "app-posts-check"),
  read("conversations", "conversation-rules:isConversations"),
  change("conversations", "app-conversations-check"),
  read("conversations/count", "conversation-rules:isConversationCount"),
  read("conversations/[id]", "conversation-rules:isConversation"),
  change("conversations/[id]/[step]", "app-conversations-check"),
  change("conversations/alerts", "app-conversations-check"),
  // Connect's own messages, the kinds that are always about a call (plans/142-what-waits-is-on-top.md, rule D).
  read("messages", "conversation-rules:isConnectMessages"),
  change("messages/shown", "app-conversations-check"),

  // The account page.
  read("account", "account-rules:isAccount"),
  change("account/[step]", "app-account-check"),
  // The "Language" screen behind the row of that name (plans/171-the-app-in-your-language.md, piece 1c).
  read("account/language", "account-rules:isLanguages"),
  change("account/language", "language-check"),
  change("account/photo", "app-account-check"),
  change("account/photo/remove", "app-account-check"),
  change("account/accounts/[id]/disconnect", "app-account-check"),
  // A person's own slide "Show my newest videos to hosts I book" (plans/166, part 2), on the photo screen or a host's accounts screen.
  change("account/accounts/[id]/host-videos", "app-customer-videos-check"),
  // "My calendar": connecting a Google Calendar from inside the app, asking what the try came to, and "Unlink"
  // (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md).
  change("account/google-calendar/[step]", "calendar-connect-check"),
  change("account/outlook-calendar/[step]", "calendar-connect-check"),
  change("account/apple-calendar/[step]", "calendar-connect-check"),

  // Deleting one's own account (behind the founder's switch, born off).
  read("account/delete", "delete-rules:isDeleteAccount"),
  change("account/delete", "app-delete-check"),
];

/** How an operation is named in a list or a message: "GET hosts/[handle]". */
export const operationName = (operation: Pick<AppOperation, "path" | "method">) => `${operation.method} ${operation.path}`;
