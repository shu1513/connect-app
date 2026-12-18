import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS, emailWords, tidiedName } from "./account-words";
import { APP_NAME } from "@/lib/home/app-name";

const source = (path: string) => readFileSync(path, "utf8");

describe("the account page, as the website and the app both say it", () => {
  it("the sentences the website's account page has always shown, to the letter", () => {
    expect([ACCOUNT_WORDS.title, ACCOUNT_WORDS.detailsTitle, ACCOUNT_WORDS.name, ACCOUNT_WORDS.zone, ACCOUNT_WORDS.save]).toEqual(["Your account", "Your details", "Your name", "Your time zone (used for the times in your emails)", "Save"]);
    expect(emailWords("hana@example.test", "support@connect.example")).toBe("Email: hana@example.test. To change your email address, write to support@connect.example.");
    expect([ACCOUNT_WORDS.saved, ACCOUNT_WORDS.nameWrong, ACCOUNT_WORDS.zoneWrong]).toEqual(["Your details were saved.", "Your name must be 2 to 50 characters long.", "Please choose your time zone from the list."]);
    expect(ACCOUNT_WORDS.ratingsTitle).toBe("Your ratings");
    expect(ACCOUNT_WORDS.ratings).toBe(
      "After a call, each person rates the other. You never see what one particular person gave you, only your averages. A rating starts to count a week after the call. Each person counts once, with their first rating of you. An average appears once five people's ratings count, and then moves three people at a time. It is worked out from the most recent people who rated you, up to about fifty, so it says how your calls are now.",
    );
    expect([ACCOUNT_WORDS.asHost, ACCOUNT_WORDS.asCustomer, ACCOUNT_WORDS.notEnough]).toEqual(["As a host:", "As a customer:", "not enough ratings yet"]);
    expect([ACCOUNT_WORDS.idTitle, ACCOUNT_WORDS.idConfirmed, ACCOUNT_WORDS.idNot, ACCOUNT_WORDS.idButton]).toEqual(["Your ID", "Confirmed.", "Not confirmed.", "Confirm who you are"]);
    expect(ACCOUNT_WORDS.idWhy).toBe("with a photo of your ID and a selfie. Hosts need it, and some hosts only take calls from people who have done it.");
    expect(ACCOUNT_WORDS.idSmall).toBe("Hosts you ask for a call can see that your ID is confirmed. They never see your ID or the name on it.");
    expect([ACCOUNT_WORDS.passwordTitle, ACCOUNT_WORDS.passwordCurrent, ACCOUNT_WORDS.passwordNew, ACCOUNT_WORDS.passwordButton]).toEqual(["Password", "Current password", "New password (at least 12 characters)", "Change password"]);
    expect([ACCOUNT_WORDS.passwordWrong, ACCOUNT_WORDS.passwordChanged]).toEqual(["Your current password is not right.", "Your password was changed. Your other devices have been signed out."]);
    expect(ACCOUNT_WORDS.noticesTitle).toBe("Notifications");
    expect(ACCOUNT_WORDS.notices).toBe("Emails about things that happen (a request for a later time that was accepted, a cancellation, money, a report) are always sent. Reminders are up to you.");
    expect([ACCOUNT_WORDS.reminders, ACCOUNT_WORDS.remindersSaved]).toEqual(["Email me a reminder before my calls", "Your notification choice was saved."]);
    // The second switch (plans/145-calls-in-your-own-calendar, part 1).
    expect(ACCOUNT_WORDS.calendar).toBe("Email me calendar invitations for my calls");
    expect([ACCOUNT_WORDS.blockedTitle, ACCOUNT_WORDS.blockedNone, ACCOUNT_WORDS.unblock, ACCOUNT_WORDS.unblocked]).toEqual(["People you have blocked", "Nobody. You can block someone from a request or a call's page.", "Unblock", "Unblocked. You can have calls with each other again."]);
    expect(ACCOUNT_WORDS.close("support@connect.example")).toBe("To close your account, write to support@connect.example.");
    expect(ACCOUNT_LIMITS).toEqual({ nameMin: 2, nameMax: 50, passwordMin: 12, passwordMax: 128 });
  });

  it("a name is tidied the same way at sign-up and at a later change, and must then be 2 to 50 characters long", () => {
    expect(tidiedName("  Hana   Sato \n")).toBe("Hana Sato");
    expect(tidiedName(`${APP_NAME} Security:\nyour payouts are on hold`)).toBe(`${APP_NAME} Security: your payouts are on hold`);
    expect(tidiedName("Al")).toBe("Al");
    expect(tidiedName("a".repeat(50))).toBe("a".repeat(50));
    for (const refused of ["", "A", " A  ", "a".repeat(51), " \n ", "Hana\0Sato"]) expect(tidiedName(refused), JSON.stringify(refused)).toBeNull();
  });

  it("the two sentences only the app says: the same switch rules the reminders on a person's phones; and a new password with no clear answer", () => {
    expect(ACCOUNT_WORDS.remindersAlso).toBe("This also controls call and request reminders on your phones.");
    expect(ACCOUNT_WORDS.passwordNotKnown).toBe("We could not tell whether your password was changed. If you are asked to sign in, try the new password first, then the old one.");
  });

  it("the website's files read these sentences from here, so the two cannot drift apart", () => {
    const page = source("src/app/account/page.tsx");
    // Every sentence the page itself shows. (What a form answers, and the app's own sentence, are read elsewhere.)
    // The words of each calendar service (Google Calendar, Outlook) are read where the two services stand side by
    // side, for the page and the app alike; the page shows what that hands it.
    const ofAService = Object.keys(ACCOUNT_WORDS).filter((key) => /^(calendar|outlook)(Connect|Connected|UnlinkAsk|Stopped|SaidNo|NotConnected|NotOpened)$/.test(key));
    expect(ofAService.length).toBe(14);
    const services = source("src/lib/calendar/services.ts");
    for (const key of ofAService) expect(services, key).toContain(`ACCOUNT_WORDS.${key}`);
    expect(source("src/lib/calendar/connections.ts")).toContain("ACCOUNT_WORDS.calendarAgain");
    // Apple's Calendar (part 5) is no such service; its words are read beside them.
    const ofApple = Object.keys(ACCOUNT_WORDS).filter((key) => key.startsWith("apple"));
    expect(ofApple.sort()).toEqual(["appleNotOpened", "appleStopped", "appleSubscribe", "appleSubscribed", "appleUnlinkAsk", "appleUnlinked"]);
    for (const key of ofApple) expect(source("src/lib/calendar/connections.ts") + source("src/lib/app-door/account.ts"), key).toContain(`ACCOUNT_WORDS.${key}`);
    const readElsewhere = ["emailLead", "emailChange", "remindersAlso", "passwordNotKnown", "unblocked", "passwordCurrent", "passwordNew", "passwordButton", "passwordWrong", "passwordChanged", "calendarAgain", ...ofAService, ...ofApple];
    const onThePage = Object.keys(ACCOUNT_WORDS).filter((key) => !readElsewhere.includes(key));
    expect(onThePage.length).toBe(Object.keys(ACCOUNT_WORDS).length - readElsewhere.length);
    for (const key of onThePage) expect(page, key).toContain(`ACCOUNT_WORDS.${key}`);
    // The website no longer says the line about the email address (the founder, 15 December 2026). The app's answer still
    // carries it, because installed apps look for it; the app does not show it either.
    expect(page).not.toContain("emailWords(");
    expect(page).toContain("minLength={ACCOUNT_LIMITS.nameMin} maxLength={ACCOUNT_LIMITS.nameMax}");
    // The password form runs in the browser, and reads its words and limits from the same file.
    const form = source("src/components/auth-forms.tsx");
    for (const key of ["passwordCurrent", "passwordNew", "passwordButton", "passwordWrong", "passwordChanged"]) expect(form, key).toContain(`ACCOUNT_WORDS.${key}`);
    expect(form).toContain("minLength={ACCOUNT_LIMITS.passwordMin} maxLength={ACCOUNT_LIMITS.passwordMax}");
    // What "Unblock" answers.
    expect(source("src/app/report/actions.ts")).toContain("ACCOUNT_WORDS.unblocked");
    // The steps the forms share with the app.
    const actions = source("src/app/account/actions.ts");
    expect(actions).toContain("steps.saveDetails(user.id");
    expect(actions).toContain("steps.saveReminders(user.id");
    expect(actions).toContain("steps.saveCalendarEmails(user.id");
    // The app's own sentence is said by nobody on the website.
    for (const file of [page, form, actions]) for (const key of ["remindersAlso", "passwordNotKnown", "calendarNotOpened"]) expect(file).not.toContain(key);
    // What a try at connecting a calendar answers, for the website's return and the app's question alike.
    // (Read where the two services stand side by side; connecting says the words of the service that was pressed.)
    const connecting = source("src/lib/calendar/connections.ts");
    for (const key of ["saidNo", "notConnected"]) expect(connecting, key).toContain(`words.${key}`);
  });

  it("\"Your calendar\" (plans/145, part 3): a button, a line with \"Unlink\", and no sentence that explains", () => {
    expect(ACCOUNT_WORDS.yourCalendarTitle).toBe("Your calendar");
    expect(ACCOUNT_WORDS.calendarConnect).toBe("Connect Google Calendar");
    expect(ACCOUNT_WORDS.calendarConnected).toBe("Connected to Google Calendar.");
    expect(ACCOUNT_WORDS.calendarUnlink).toBe("Unlink");
    expect(ACCOUNT_WORDS.calendarUnlinkAsk).toBe("Unlink Google Calendar?");
    expect(ACCOUNT_WORDS.calendarStopped).toBe("Your Google Calendar is no longer connected.");
    // Outlook, in the same words (plans/145, part 4).
    expect(ACCOUNT_WORDS.outlookConnect).toBe("Connect Outlook");
    expect(ACCOUNT_WORDS.outlookConnected).toBe("Connected to Outlook.");
    expect(ACCOUNT_WORDS.outlookUnlinkAsk).toBe("Unlink Outlook?");
    expect(ACCOUNT_WORDS.outlookStopped).toBe("Your Outlook calendar is no longer connected.");
    // Apple's Calendar (plans/145, part 5).
    expect(ACCOUNT_WORDS.appleSubscribe).toBe("Subscribe in Apple Calendar");
    expect(ACCOUNT_WORDS.appleSubscribed).toBe("Subscribed in Apple Calendar.");
    expect(ACCOUNT_WORDS.appleUnlinkAsk).toBe("Unlink Apple Calendar?");
    expect(ACCOUNT_WORDS.appleStopped).toBe("Your Apple Calendar is no longer connected.");
    expect(ACCOUNT_WORDS.appleUnlinked("Creator Blvd")).toBe('Now remove "Creator Blvd" in Apple\'s Calendar too.');
    expect(ACCOUNT_WORDS.calendarAgain).toBe("Connect again");
    expect(ACCOUNT_WORDS.calendarSaidNo).toBe("You did not connect Google Calendar. Nothing was changed.");
    expect(ACCOUNT_WORDS.calendarNotConnected).toBe("Google Calendar was not connected. Nothing was changed. Please try again.");
    expect(ACCOUNT_WORDS.calendarNotOpened).toBe("Google's page could not be opened on this phone. Nothing was changed. Please try again.");
    // The founder's rule of 17 December 2026: the two sentences the plan first had under the button are on no screen.
    const everywhere = [source("src/app/account/page.tsx"), source("src/lib/app-door/account.ts"), Object.values(ACCOUNT_WORDS).filter((words) => typeof words === "string").join(" ")].join(" ");
    for (const piece of ["adds your booked calls", "cannot see anything else", "under the apps that have access"]) expect(everywhere, piece).not.toContain(piece);
  });

  it("the page still writes its own sentence around the link to the ID check, in these pieces", () => {
    const page = source("src/app/account/page.tsx");
    for (const piece of ['{ACCOUNT_WORDS.idNot}{" "}', '<Link href="/identity"', "{ACCOUNT_WORDS.idButton}", "{ACCOUNT_WORDS.idWhy}"]) expect(page).toContain(piece);
  });

  it("says nothing about a project, a contribution, a diary, a tip, a membership, or hosts a person follows", () => {
    const all = [...Object.values(ACCOUNT_WORDS).map((words) => (typeof words === "function" ? words("support@connect.example") : words)), emailWords("hana@example.test", "support@connect.example")].join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat", "membership", "follow"]) expect(all, word).not.toContain(word);
  });

  it("the website's own lists of contributions and tips, and its switch for followed hosts, stay written in its page", () => {
    const page = source("src/app/account/page.tsx");
    for (const piece of ["Projects you support", "Tips you gave", "Email me about hosts I follow, where I asked for it", "so there is no password here.", "FACEBOOK_WORDS.passwordNote"]) expect(page).toContain(piece);
  });
});

describe("the app's door for the account page", () => {
  const door = source("src/lib/app-door/account.ts");
  const imports = door.split("\n").filter((line) => line.startsWith("import "));

  it("reads nothing of a contribution, a tip, a project, a membership or the emails about followed hosts", () => {
    for (const line of imports) for (const place of ["contributions", "projects", "membership", "follows"]) expect(line, line).not.toContain(`@/lib/${place}`);
    for (const reader of ["supportedBy", "tipsBy", "stateOf", "membershipsOf", "followEmailsOf", "setFollowEmails", "pausedReason"]) expect(door, reader).not.toContain(reader);
  });

  it("has no step for the emails about followed hosts", () => {
    const steps = source("src/app/api/app/account/[step]/route.ts");
    expect(steps).toContain('step !== "details" && step !== "reminders" && step !== "calendar" && step !== "unblock"');
    expect(steps).not.toContain("setFollowEmails");
  });
});
