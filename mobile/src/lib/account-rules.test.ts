import type { AppAccount, AppHostingPhoto } from "../../../src/lib/app-door/types";
import { calendarStart, isAccount, isLanguages, languageChosen, NOT_KNOWN, saidAfterStep, startZone, subscribeStart } from "./account-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ownPhoto = (over: Partial<AppHostingPhoto> = {}): AppHostingPhoto => ({
  title: "Your photo",
  locked: null,
  intro: "You can add a photo. Hosts you ask for a call see it beside your name.",
  id: null,
  from: ["You have no photo yet. Hosts see the first letter of your name."],
  consent: { title: "Before your photo is checked", words: "Do you agree to that?", agree: "I agree", no: "Not now" },
  upload: { label: "Upload a picture (JPEG, PNG or WebP, up to 10 MB)", fromPictures: "Choose from your pictures", fromCamera: "Take a picture" },
  instagram: null,
  remove: null,
  after: null,
  elsewhere: [],
  ...over,
});

const account = (over: Partial<AppAccount> = {}): AppAccount => ({
  details: {
    title: "Your details",
    email: "Email: hana@example.test. To change your email address, write to support@connect.example.",
    name: { label: "Your name", value: "Hana", min: 2, max: 50 },
    zone: { label: "Your time zone (used for the times in your emails)", saved: "America/New_York", zones: ["America/New_York", "Europe/Berlin", "UTC"], common: [{ zone: "America/New_York", name: "Eastern Time (New York, Toronto)" }, { zone: "Europe/Berlin", name: "Central Europe (Paris, Berlin, Madrid, Rome)" }] },
    save: "Save",
  },
  photo: { title: "Your photo", onHosting: null, own: ownPhoto(), open: "Add, change or remove your photo" },
  ratings: { title: "Your ratings", words: "After a call, each person rates the other.", lines: ["As a host: not enough ratings yet", "As a customer: ★ 4.6 from 5 ratings"] },
  identity: { title: "Your ID", confirmed: false, words: "Not confirmed. Confirm who you are with a photo of your ID and a selfie.", button: "Confirm who you are", small: "They never see your ID or the name on it." },
  password: { title: "Password", current: "Current password", next: "New password (at least 12 characters)", min: 12, max: 128, button: "Change password", wrong: "Your current password is not right.", changed: "Your password was changed. Your other devices have been signed out.", notKnown: "We could not tell whether your password was changed." },
  notifications: { title: "Notifications", words: "Reminders are up to you.", reminders: { label: "Email me a reminder before my calls", also: "This also controls call and request reminders on your phones.", on: true }, save: "Save" },
  blocked: { title: "People you have blocked", none: "Nobody. You can block someone from a request or a call's page.", list: [], unblock: "Unblock" },
  close: "To close your account, write to support@connect.example.",
  ...over,
});

describe("the Account screen's answer", () => {
  it("a whole answer is taken: someone with no host profile, a host, a locked photo, a confirmed ID, people blocked", () => {
    expect(isAccount(account())).toBe(true);
    expect(isAccount(account({ photo: { title: "Your photo", onHosting: "Your photo is on your Hosting page.", own: null, open: null } }))).toBe(true);
    expect(isAccount(account({ photo: { title: "Your photo", onHosting: null, own: ownPhoto({ locked: `Your photo was removed by ${APP_NAME}, and you cannot choose another one.`, upload: null }), open: null } }))).toBe(true);
    expect(isAccount(account({ photo: { title: "Your photo", onHosting: null, own: ownPhoto({ id: "photo-1", from: ["Uploaded ", { time: "2026-11-29T18:00:00.000Z" }, "."], remove: "Remove", after: "Your photo stays as it is until a new one has passed the check." }), open: "Add, change or remove your photo" } }))).toBe(true);
    expect(isAccount(account({ identity: { title: "Your ID", confirmed: true, words: "Confirmed.", button: null, small: "…" } }))).toBe(true);
    expect(isAccount(account({ blocked: { title: "People you have blocked", none: null, list: [{ id: "user-1", name: "Maya Hours" }], unblock: "Unblock" } }))).toBe(true);
    // An account with no time zone saved yet.
    expect(isAccount(account({ details: { ...account().details, zone: { ...account().details.zone, saved: null } } }))).toBe(true);
    // With the second switch, "Email me calendar invitations for my calls" (plans/145, part 1); a server from before it sends none, as above.
    expect(isAccount(account({ notifications: { ...account().notifications, calendar: { label: "Email me calendar invitations for my calls", on: false } } }))).toBe(true);
  });

  it("an answer that is not whole is treated as not reached", () => {
    for (const broken of [null, [], "x", {}, { error: { code: "not_signed_in" } }, { ...account(), close: "" }, { ...account(), close: undefined }]) expect(isAccount(broken)).toBe(false);
    const whole = account();
    // A server from before the short list of time zones (plans/96) sends none: the screen is still read.
    expect(isAccount({ ...whole, details: { ...whole.details, zone: { ...whole.details.zone, common: undefined } } })).toBe(true);
    for (const part of [
      { details: null },
      { details: { ...whole.details, email: "" } },
      { details: { ...whole.details, name: { ...whole.details.name, value: 3 } } },
      { details: { ...whole.details, name: { ...whole.details.name, max: "50" } } },
      { details: { ...whole.details, zone: { ...whole.details.zone, zones: [] } } },
      { details: { ...whole.details, zone: { ...whole.details.zone, zones: "UTC" } } },
      { details: { ...whole.details, zone: { ...whole.details.zone, common: [{ zone: "UTC" }] } } },
      { details: { ...whole.details, zone: { ...whole.details.zone, saved: undefined } } },
      { ratings: { ...whole.ratings, lines: "As a host" } },
      { ratings: { ...whole.ratings, lines: [""] } },
      { identity: { ...whole.identity, confirmed: "yes" } },
      { identity: { ...whole.identity, words: "" } },
      { notifications: { ...whole.notifications, reminders: { ...whole.notifications.reminders, on: "on" } } },
      { notifications: { ...whole.notifications, reminders: null } },
      { notifications: { ...whole.notifications, calendar: null } },
      { notifications: { ...whole.notifications, calendar: { label: "", on: true } } },
      { notifications: { ...whole.notifications, calendar: { label: "Email me calendar invitations for my calls", on: "on" } } },
      { blocked: { ...whole.blocked, list: [{ id: "", name: "Maya" }] } },
      { blocked: { ...whole.blocked, list: [{ name: "Maya" }] } },
      { blocked: { ...whole.blocked, list: "nobody" } },
      { blocked: { ...whole.blocked, unblock: "" } },
    ]) expect(isAccount({ ...whole, ...part })).toBe(false);
  });

  it("the photo is either a host's sentence or the person's own photo part: never both, never neither", () => {
    const whole = account();
    expect(isAccount({ ...whole, photo: { title: "Your photo", onHosting: null, own: null, open: null } })).toBe(false);
    expect(isAccount({ ...whole, photo: { title: "Your photo", onHosting: "", own: null, open: null } })).toBe(false);
    expect(isAccount({ ...whole, photo: { title: "Your photo", onHosting: "Your photo is on your Hosting page.", own: ownPhoto(), open: null } })).toBe(false);
    // A photo part that is not whole (no words for the yes that is asked before the first photo).
    expect(isAccount({ ...whole, photo: { title: "Your photo", onHosting: null, own: { ...ownPhoto(), consent: null }, open: null } })).toBe(false);
    expect(isAccount({ ...whole, photo: { title: "Your photo", onHosting: null, own: ownPhoto(), open: 3 } })).toBe(false);
  });

  it("the password form is only taken with both labels, both limits, its button and its three sentences", () => {
    const whole = account();
    for (const part of [{ current: "" }, { next: "" }, { min: "12" }, { max: null }, { min: 200 }, { button: "" }, { wrong: "" }, { changed: undefined }, { notKnown: "" }, { notKnown: undefined }]) expect(isAccount({ ...whole, password: { ...whole.password, ...part } })).toBe(false);
  });
});

describe("the \"Language\" row and its screen (plans/171)", () => {
  it("takes an answer with no row (nothing to choose) and one with a whole row; refuses half a row", () => {
    expect(isAccount(account())).toBe(true);
    expect(isAccount(account({ language: { title: "Sprache", name: "Deutsch", change: "Ändern" } }))).toBe(true);
    for (const half of [{ title: "Language", name: "English" }, { title: "Language", name: "", change: "Change" }, "English", null]) expect(isAccount(account({ language: half as never }))).toBe(false);
  });

  const languages = (list: unknown) => ({ title: "Language", languages: list });
  it("the list of languages: each with its code and its own name, none twice, at most one in effect", () => {
    expect(isLanguages(languages([{ code: "en", name: "English", chosen: false }, { code: "de", name: "Deutsch", chosen: true }, { code: "pt-BR", name: "Português (Brasil)", chosen: false }, { code: "zh-Hans", name: "简体中文", chosen: false }]))).toBe(true);
    expect(isLanguages(languages([{ code: "en", name: "English", chosen: false }]))).toBe(true);
    expect(isLanguages(languages([]))).toBe(false);
    expect(isLanguages(languages([{ code: "en", name: "English", chosen: true }, { code: "en", name: "English", chosen: false }]))).toBe(false);
    expect(isLanguages(languages([{ code: "en", name: "English", chosen: true }, { code: "de", name: "Deutsch", chosen: true }]))).toBe(false);
    expect(isLanguages(languages([{ code: "German", name: "Deutsch", chosen: false }]))).toBe(false);
    expect(isLanguages(languages([{ code: "de", name: "", chosen: false }]))).toBe(false);
    expect(isLanguages(languages([{ code: "de", name: "Deutsch" }]))).toBe(false);
    expect(isLanguages({ languages: [{ code: "en", name: "English", chosen: true }] })).toBe(false);
    expect(isLanguages(null)).toBe(false);
  });

  it("the language a choice put in effect is read from its answer, and only a language's code", () => {
    expect(languageChosen({ language: "de" })).toBe("de");
    expect(languageChosen({ language: "pt-BR" })).toBe("pt-BR");
    expect(languageChosen({ language: "Deutsch, bitte" })).toBeNull();
    expect(languageChosen({})).toBeNull();
    expect(languageChosen(null)).toBeNull();
  });
});

describe("the time zone the list starts on", () => {
  const accepted = ["America/New_York", "Europe/Berlin", "UTC"];
  it("is the saved one", () => {
    expect(startZone("Europe/Berlin", "UTC", accepted)).toBe("Europe/Berlin");
  });
  it("is, for an account with none, the phone's own if the server accepts it, and otherwise New York, as on the website", () => {
    expect(startZone(null, "Europe/Berlin", accepted)).toBe("Europe/Berlin");
    expect(startZone(null, "Mars/Olympus", accepted)).toBe("America/New_York");
    expect(startZone(null, null, accepted)).toBe("America/New_York");
    // A saved zone the server no longer accepts is treated like none.
    expect(startZone("Mars/Olympus", "UTC", accepted)).toBe("UTC");
  });
});

describe("what the screen says after a step", () => {
  it("is the server's sentence: what was done, or why it was refused", () => {
    expect(saidAfterStep({ ok: true, data: { said: "Your details were saved." } })).toBe("Your details were saved.");
    expect(saidAfterStep({ ok: false, code: "not_valid", message: "Your name must be 2 to 50 characters long." })).toBe("Your name must be 2 to 50 characters long.");
    expect(saidAfterStep({ ok: false, code: "paused", message: "Your account is paused." })).toBe("Your account is paused.");
  });
  it("is \"we could not tell\" when no answer came, or one that cannot be read: never \"saved\", never \"try again\"", () => {
    expect(saidAfterStep({ ok: false, code: "unreachable", message: `Cannot reach ${APP_NAME}.` })).toBe(NOT_KNOWN);
    expect(saidAfterStep({ ok: true, data: {} })).toBe(NOT_KNOWN);
    expect(saidAfterStep({ ok: true, data: { said: "" } })).toBe(NOT_KNOWN);
    expect(saidAfterStep({ ok: true, data: { said: 3 } })).toBe(NOT_KNOWN);
    expect(NOT_KNOWN).toBe("We could not tell whether that was saved. Look at what the screen shows now.");
  });
});

describe("\"Your calendar\" on the Account screen (plans/145, part 3)", () => {
  const part = { title: "Your calendar", line: null, connect: "Connect Google Calendar", unlink: null, notOpened: "Google's page could not be opened on this phone. Nothing was changed. Please try again." };

  it("takes an answer with none, and each way the part can stand", () => {
    expect(isAccount(account())).toBe(true);
    expect(isAccount(account({ yourCalendar: part }))).toBe(true);
    expect(isAccount(account({ yourCalendar: { ...part, line: "Connected to Google Calendar.", connect: null, unlink: { label: "Unlink", ask: "Unlink Google Calendar?" } } }))).toBe(true);
    expect(isAccount(account({ yourCalendar: { ...part, line: "Your Google Calendar is no longer connected.", connect: "Connect again" } }))).toBe(true);
    expect(isAccount(account({ yourCalendar: { ...part, line: "Your Google Calendar is no longer connected.", connect: null } }))).toBe(true);
  });

  it("refuses a part that is not whole", () => {
    for (const broken of [null, "x", {}, { ...part, title: "" }, { ...part, notOpened: undefined }, { ...part, line: "" }, { ...part, connect: 1 }, { ...part, unlink: {} }, { ...part, unlink: { label: "Unlink", ask: "" } }, { ...part, unlink: undefined }]) {
      expect(isAccount({ ...account(), yourCalendar: broken })).toBe(false);
    }
  });

  it("opens Google's own sign-in page for connecting, and no other", () => {
    const tryId = "1b4e28ba-2fa1-41d2-883f-0016d3cca427";
    const google = "https://accounts.google.com/o/oauth2/v2/auth?client_id=x&state=app.abc";
    expect(calendarStart({ url: google, tryId })).toEqual({ url: google, tryId });
    for (const url of ["http://accounts.google.com/o/oauth2/v2/auth", "https://accounts.google.com.example.test/o/oauth2/v2/auth", "https://user:pw@accounts.google.com/", "https://example.test/?next=https://accounts.google.com/", "connect://account", "", null, 7]) {
      expect(calendarStart({ url, tryId })).toBeNull();
    }
    for (const broken of [null, "x", {}, { url: google }, { url: google, tryId: "" }, { said: "Something." }]) expect(calendarStart(broken)).toBeNull();
  });

  it("takes Outlook's button beside Google's, and refuses one that is not whole (part 4)", () => {
    const outlook = { connect: "Connect Outlook", notOpened: "Microsoft's page could not be opened on this phone. Nothing was changed. Please try again." };
    expect(isAccount(account({ yourCalendar: { ...part, outlook } }))).toBe(true);
    expect(isAccount(account({ yourCalendar: { ...part, connect: null, line: "Connected to Outlook.", unlink: { label: "Unlink", ask: "Unlink Outlook?" }, outlook: { ...outlook, connect: null } } }))).toBe(true);
    for (const broken of [null, "x", {}, { ...outlook, connect: 1 }, { ...outlook, connect: "" }, { ...outlook, notOpened: "" }]) expect(isAccount({ ...account(), yourCalendar: { ...part, outlook: broken } })).toBe(false);
  });

  it("takes Apple's button, and hands the phone only the list's own address on our own server (part 5)", () => {
    const apple = { connect: "Subscribe in Apple Calendar", notOpened: "Apple's Calendar could not be opened on this phone. Nothing was changed. Please try again." };
    expect(isAccount(account({ yourCalendar: { ...part, apple } }))).toBe(true);
    for (const broken of [null, "x", {}, { ...apple, connect: 1 }, { ...apple, notOpened: "" }]) expect(isAccount({ ...account(), yourCalendar: { ...part, apple: broken } })).toBe(false);
    const secret = "a".repeat(43);
    const list = `webcal://creatorblvd.com/api/calendar/feed/${secret}`;
    expect(subscribeStart({ url: list }, "https://creatorblvd.com")).toBe(list);
    expect(subscribeStart({ url: `webcal://localhost:3450/api/calendar/feed/${secret}` }, "http://localhost:3450")).toBe(`webcal://localhost:3450/api/calendar/feed/${secret}`);
    // Not another site's, not an ordinary web address, not a kind the phone does not know, and nothing but the list.
    for (const url of [`webcal://example.test/api/calendar/feed/${secret}`, `https://creatorblvd.com/api/calendar/feed/${secret}`, `webcals://creatorblvd.com/api/calendar/feed/${secret}`, `webcal://creatorblvd.com@example.test/api/calendar/feed/${secret}`, `webcal://creatorblvd.com/api/calendar/feed/${secret}/more`, `webcal://creatorblvd.com/api/calendar/feed/short`, `webcal://creatorblvd.com/account`, "", null, 7]) {
      expect(subscribeStart({ url }, "https://creatorblvd.com")).toBeNull();
    }
    expect(subscribeStart({ url: list }, "")).toBeNull();
    expect(subscribeStart(null, "https://creatorblvd.com")).toBeNull();
  });

  it("opens Microsoft's own sign-in page for Outlook, and never one service's page for the other", () => {
    const tryId = "1b4e28ba-2fa1-41d2-883f-0016d3cca427";
    const microsoft = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=x&state=app.abc";
    const google = "https://accounts.google.com/o/oauth2/v2/auth?client_id=x&state=app.abc";
    expect(calendarStart({ url: microsoft, tryId }, "outlook")).toEqual({ url: microsoft, tryId });
    expect(calendarStart({ url: google, tryId }, "outlook")).toBeNull();
    expect(calendarStart({ url: microsoft, tryId }, "google")).toBeNull();
    for (const url of ["http://login.microsoftonline.com/common/oauth2/v2.0/authorize", "https://login.microsoftonline.com.example.test/", "https://user:pw@login.microsoftonline.com/"]) expect(calendarStart({ url, tryId }, "outlook")).toBeNull();
  });
});
