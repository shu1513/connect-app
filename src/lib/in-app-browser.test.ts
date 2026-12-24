import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { googleNote, inAppBrowser } from "./in-app-browser";

// plans/73-google-in-app-browsers.md: which browsers are built into another app, and what the note says.
// The first two names are the real ones of src/lib/visits/rules.test.ts; the rest are written in the shape the apps send.

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID_WV = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A.240205.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36";

const BUILT_IN: [app: string | null, name: string][] = [
  ["Instagram", `${IPHONE} Mobile/15E148 Instagram 356.0.0.31.90 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 664279115)`],
  ["TikTok", `${ANDROID_WV} trill_370403 TikTok BytedanceWebview/d8a21c6`],
  ["Instagram", `${ANDROID_WV} Instagram 356.0.0.45.90 Android (34/14; 420dpi; 1080x2400; Google/google; Pixel 8; shiba; shiba; en_US; 664280013)`],
  ["Threads", `${IPHONE} Mobile/15E148 Barcelona 356.0.0.31.90 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 664279115)`],
  ["Facebook", `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/489.0.0.60.107;FBBV/664279115;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5;FBRV/0]`],
  ["Facebook", `${ANDROID_WV} [FB_IAB/FB4A;FBAV/489.0.0.60.107;]`],
  ["Messenger", `${IPHONE} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/480.0.0.39.107;FBBV/664279115;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBLC/en_US;FBOP/5]`],
  ["Messenger", `${ANDROID_WV} [FB_IAB/Orca-Android;FBAV/480.0.0.39.107;]`],
  // Messenger on Android can write its mark in capital letters; it is not to be taken for Facebook.
  ["Messenger", `${ANDROID_WV} [FB_IAB/MESSENGER;FBAV/480.0.0.39.107;]`],
  ["TikTok", `${IPHONE} Mobile/15E148 musical_ly_37.4.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US isDarkMode/0 WKWebView/1 BytedanceWebview/d8a21c6`],
  // TikTok on an iPhone can carry "Safari/": the app's mark is asked before anything about Safari.
  ["TikTok", `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1 musical_ly_37.4.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US BytedanceWebview/d8a21c6`],
  ["Snapchat", `${IPHONE} Mobile/15E148 Snapchat/13.20.0.41 (like Safari/8619.2.8.10.9, panda)`],
  ["LinkedIn", `${IPHONE} Mobile/15E148 [LinkedInApp]/9.30.1234`],
  ["Pinterest", `${IPHONE} Mobile/15E148 [Pinterest/iOS]`],
  ["X", `${IPHONE} Mobile/15E148 Twitter for iPhone/10.70`],
  // An app that is not on the list: only the general mark gives it away.
  [null, `${IPHONE} Mobile/15E148`],
  // WeChat writes "MicroMessenger". It is not Messenger, so the note says "this app".
  [null, `${IPHONE} Mobile/15E148 MicroMessenger/8.0.54(0x18003633) NetType/WIFI Language/zh_CN`],
  [null, `${ANDROID_WV} MMWEBID/2585 MicroMessenger/8.0.54.2760(0x28003633) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64`],
  [null, ANDROID_WV],
];

const ORDINARY = [
  `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`,
  "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  `${IPHONE} CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`,
  `${IPHONE} FxiOS/133.0 Mobile/15E148 Safari/605.1.15`,
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
];

describe("a browser built into another app", () => {
  it("is found, with the app's name when the app is on the list", () => {
    for (const [app, name] of BUILT_IN) expect(inAppBrowser(name), name).toEqual({ app });
  });

  it("an ordinary browser is not one, and neither is no name at all", () => {
    for (const name of ORDINARY) expect(inAppBrowser(name), name).toBeNull();
    for (const name of ["", null, undefined]) expect(inAppBrowser(name)).toBeNull();
  });
});

describe("the note in the Google button's place", () => {
  it("names the app, or says \"this app\", and never says more than \"may not work\"", () => {
    expect(googleNote({ app: "Instagram" }, "signup").lead).toBe("Google sign-in may not work inside Instagram.");
    expect(googleNote({ app: null }, "login").lead).toBe("Google sign-in may not work inside this app.");
  });

  it("points to the email form and to Safari or Chrome, on both pages", () => {
    const signup = googleNote({ app: "TikTok" }, "signup").how;
    const login = googleNote({ app: "TikTok" }, "login").how;
    expect(signup.startsWith("Use your email above. Or open this page in Safari or Chrome: ")).toBe(true);
    expect(login.startsWith("Sign in with your email above. If you joined with Google, open this page in Safari or Chrome: ")).toBe(true);
    for (const how of [signup, login]) expect(how.endsWith('choose "Open in browser", or copy the link and paste it there.')).toBe(true);
  });

  it("never sends anyone to \"Forgot password?\": that path loses the page the person was heading for", () => {
    for (const page of ["login", "signup"] as const) expect(JSON.stringify(googleNote({ app: "Instagram" }, page))).not.toMatch(/password/i);
  });

  it("the forms take the note's words from here, and both pages read the browser's name", () => {
    const source = (path: string) => readFileSync(path, "utf8");
    const forms = source("src/components/auth-forms.tsx");
    // The note's sentences are with the sign-in pages' own (src/lib/home/sign-in-words.ts), so that they are said in the page's language.
    expect(forms).toContain("googleNote(found, page, words, usePageLanguage())");
    for (const key of ["copyLink", "notCopied", "copied", "googleAnyway"]) expect(forms, key).toContain(`words.${key}`);
    for (const page of ["src/app/login/page.tsx", "src/app/signup/page.tsx"]) expect(source(page), page).toContain('inAppBrowser((await headers()).get("user-agent"))');
  });
});
