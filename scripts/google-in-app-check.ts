/**
 * Testing tool: what stands in the Google button's place inside another app's built-in browser
 * (plans/73-google-in-app-browsers.md). The sign-in page and the sign-up page are read from the
 * running app the way Safari, Instagram on an iPhone, TikTok on an Android phone and a bare
 * built-in browser name themselves, and the page each of them gets is checked:
 *
 *   - Safari gets "Continue with Google" and no note;
 *   - the three built-in browsers get the note (naming Instagram, TikTok, "this app"), "Copy link"
 *     and "Try Google anyway", and no "Continue with Google";
 *   - the note itself says nothing of a password and holds no link to "Forgot password?" (that
 *     path would lose the page the person was heading for), while the sign-in form keeps its own;
 *   - the email form is complete for every one of them, and the links in the form still carry
 *     the page the person was heading for;
 *   - when the app runs without Google's keys there is no button and no note under any name.
 *
 * It only reads two pages. It makes no people, writes nothing and opens no database itself, so
 * there is nothing to remove afterwards. Nothing is asked of Google: the button is only looked
 * at, never pressed, so made-up values for the two keys are enough to show it.
 *
 * It says which of the two cases the running app is in. Run it once for each:
 *   GOOGLE_CLIENT_ID=made-up GOOGLE_CLIENT_SECRET=made-up npx next dev -p 3273
 *   npx tsx scripts/google-in-app-check.ts --app=http://localhost:3273 --google=on
 *
 *   GOOGLE_CLIENT_ID= GOOGLE_CLIENT_SECRET= npx next dev -p 3273
 *   npx tsx scripts/google-in-app-check.ts --app=http://localhost:3273 --google=off
 *
 * Without --google it takes the case it finds. With it, finding the other case is a failure.
 */
const flag = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const BASE = flag("app")?.replace(/\/$/, "") ?? "http://localhost:3000";
const EXPECTED = flag("google");

/** The page a fan was heading for when the site asked for a sign-in. */
const HEADING_FOR = "/h/someone/book";
const CARRIED = `next=${encodeURIComponent(HEADING_FOR)}`;

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const SAFARI = `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`;
const BUILT_IN = [
  { who: "Instagram on an iPhone", inside: "Instagram", agent: `${IPHONE} Mobile/15E148 Instagram 356.0.0.31.90 (iPhone15,2; iOS 18_1; en_US; en; scale=3.00; 1179x2556; 664279115)` },
  { who: "TikTok on an Android phone", inside: "TikTok", agent: "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A.240205.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 trill_370403 TikTok BytedanceWebview/d8a21c6" },
  { who: "a bare built-in browser on an iPhone", inside: "this app", agent: `${IPHONE} Mobile/15E148` },
];

const PAGES = [
  { path: "/login", fields: ["email", "password"], how: "Sign in with your email above. If you joined with Google, open this page in Safari or Chrome:", links: [`href="/signup?${CARRIED}"`, `href="/forgot-password?${CARRIED}"`] },
  { path: "/signup", fields: ["name", "email", "password"], how: "Use your email above. Or open this page in Safari or Chrome:", links: [`href="/login?${CARRIED}"`] },
];

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

/** The page as sent to a browser of this name: what a person would read, without the scripts the page carries. */
async function read(path: string, agent: string) {
  const answer = await fetch(`${BASE}${path}?${CARRIED}`, { headers: { "user-agent": agent }, redirect: "manual" });
  const text = (await answer.text()).replace(/<script\b[\s\S]*?<\/script>/g, "");
  // The note alone: from its own mark to the end of its last button. It stands under the email form
  // (plans/147-sign-up-to-book.md): what works inside another app's browser comes first.
  const noteAt = text.indexOf("data-google-note");
  const lastAt = noteAt < 0 ? -1 : text.indexOf("Try Google anyway", noteAt);
  const formAt = text.indexOf("</form>");
  return {
    status: answer.status,
    button: text.includes("Continue with Google"),
    note: noteAt >= 0,
    under: noteAt >= 0 && formAt >= 0 && noteAt > formAt,
    noteText: noteAt < 0 ? "" : text.slice(noteAt, lastAt < 0 ? undefined : lastAt + "Try Google anyway".length),
    says: (words: string) => text.includes(words),
  };
}

type Read = Awaited<ReturnType<typeof read>>;
const formIsWhole = (seen: Read, page: (typeof PAGES)[number]) => seen.status === 200 && page.fields.every((field) => seen.says(`name="${field}"`)) && seen.says('type="submit"') && page.links.every((link) => seen.says(link));

async function main() {
  console.log(`The app at ${BASE}`);
  if (EXPECTED && EXPECTED !== "on" && EXPECTED !== "off") throw new Error('--google takes "on" or "off".');
  const first = await read("/login", SAFARI);
  if (first.status !== 200) throw new Error(`The sign-in page answered ${first.status}. Is the app running at ${BASE}?`);
  const google = first.button;
  console.log(google ? "Google sign-in is switched ON in the running app (its two keys are set)." : "Google sign-in is switched OFF in the running app (its two keys are not set).");
  if (EXPECTED) check(`this is the case that was asked for (--google=${EXPECTED})`, google === (EXPECTED === "on"));

  for (const page of PAGES) {
    console.log(`\n${page.path}`);
    const safari = await read(page.path, SAFARI);
    check(`Safari: ${google ? "\"Continue with Google\" is there" : "no Google button"}, and no note`, safari.button === google && !safari.note && !safari.says("Try Google anyway"), { button: safari.button, note: safari.note });
    check("Safari: the email form is whole, with its own links, and they carry the page the person was heading for", formIsWhole(safari, page));

    for (const browser of BUILT_IN) {
      const seen = await read(page.path, browser.agent);
      if (google) {
        check(
          `${browser.who}: the note is there, under the email form, and says "inside ${browser.inside}"`,
          seen.note && seen.under && seen.says(`Google sign-in may not work inside ${browser.inside}.`) && seen.says(page.how),
          { note: seen.note, under: seen.under },
        );
        check(`${browser.who}: "Copy link" and "Try Google anyway" are there, and "Continue with Google" is not`, seen.says("Copy link") && seen.says("Try Google anyway") && !seen.button, { button: seen.button });
        check(
          `${browser.who}: the note itself says nothing of a password and holds no link to "Forgot password?"`,
          seen.noteText.includes("Try Google anyway") && !/password|forgot/i.test(seen.noteText),
          seen.noteText.replace(/<[^>]*>/g, " "),
        );
      } else {
        check(`${browser.who}: no Google button and no note`, !seen.button && !seen.note && !seen.says("Try Google anyway"), { button: seen.button, note: seen.note });
      }
      check(`${browser.who}: the email form is whole, with its own links, and they carry the page the person was heading for`, formIsWhole(seen, page));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
