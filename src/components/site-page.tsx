import Link from "next/link";
import { FindGlass } from "@/components/find-glass";
import { SEARCH } from "@/lib/profiles/search-rules";
import { Suspense } from "react";
import { availableNowSaid } from "@/lib/booking/available-now-said";
import { nowSlideOf } from "@/lib/booking/now-slide";
import { topBar } from "@/lib/conversations/read";
import { cannotSaid, stopHidingInside } from "@/lib/home/available-now-words";
import { isAdmin } from "@/lib/payments/access";
import { getUser } from "@/lib/session";
import { HostIdNeeded } from "./host-id-needed";
import { InvitationPop } from "./invitation-pop";
import { MenuFold } from "./menu-fold";
import { NowNobody, NowSlide } from "./now-slide";
import { SignOutButton } from "./sign-out-button";
import { warm } from "./warm-ui";
import { APP_NAME } from "@/lib/home/app-name";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { greetingSaid } from "@/lib/home/home-words";
import { ENGLISH } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { openLanguagesNow, viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { LanguageLink } from "./language-link";

/** The legal documents, as both footers of the site link them (this one and the front page's own). The texts are in src/legal. */
/** `key` is the short name's place among the frame's words (src/lib/home/frame-words.ts): this frame says it in the reader's language. */
export const LEGAL_LINKS = [
  { href: "/rules", key: "rules", words: FRAME_WORDS.rules },
  { href: "/terms", key: "terms", words: FRAME_WORDS.terms },
  { href: "/payment-terms", key: "paymentTerms", words: FRAME_WORDS.paymentTerms },
  { href: "/privacy", key: "privacy", words: FRAME_WORDS.privacy },
  { href: "/host-agreement", key: "hostAgreement", words: FRAME_WORDS.hostAgreement },
  { href: "/copyright", key: "copyright", words: FRAME_WORDS.copyright },
  { href: "/identity-notice", key: "identityCheck", words: FRAME_WORDS.identityCheck },
] as const;

/**
 * The frame of every page: the top bar, then the page itself, in the site's warm look.
 *
 * It is used by each page rather than by the one layout around all pages, on purpose: a layout is
 * not drawn again when someone moves between pages, so after logging in or out it would still show
 * the old links. Drawn with the page, the bar is always right for whoever is looking.
 *
 * `bare` is for the sign-up steps (log in, create an account, the welcome step): only the name of
 * the site, because someone in the middle of signing up cannot use the other pages yet. Two pages
 * have no frame: the live call, where a bar would invite leaving the call by accident, and the
 * visitor's front page, which draws its own top bar and footer (src/app/page.tsx).
 *
 * `beside` is for the three large steps of starting out (plans/180-three-large-steps.md): they stand with the
 * page's card, at its left on a computer and above it on a phone (warm-ui.css).
 *
 * On a phone (under 640 pixels wide) the bar is one line (plans/75-easier-to-use.md, choices J and K). A
 * signed-in person's links, name and "Sign out" fold behind one button, "Menu"; each link is on the page once, and
 * the styles show the row or the folded list (warm-ui.css). A visitor's "Find a host" is left out there: "Connect"
 * leads to the front page, which is the search.
 *
 * Everyone who is signed in is greeted in the bar, on the home page only (21 December 2026); a host has the "Available now" slide there on
 * every page, beside the greeting (plans/89-available-now-everywhere.md). On a phone both stand in a second line under the bar.
 */
export async function SitePage({ bare = false, home = false, className, beside, children }: { bare?: boolean; /** The home page: the only one that greets by name (the founder, 21 December 2026: less to read). */ home?: boolean; className: string; /** Stands with the page's card: at its left on a computer, above it on a phone (the three large steps, plans/180-three-large-steps.md). */ beside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`${warm.root} ${warm.page}`}>
      <SiteHeader bare={bare} home={home} />
      {beside ? (
        <div className={warm.withSteps}>
          {beside}
          <main className={className}>{children}</main>
        </div>
      ) : (
        <main className={className}>{children}</main>
      )}
      <SiteFooter />
    </div>
  );
}

/**
 * The foot: the documents' short names in the reader's language, and the small link "Language"
 * (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b). The link is there only while there is
 * something to choose: the founder has opened a language, or this page is itself in another one.
 */
async function SiteFooter() {
  const language = await viewerLanguage();
  const said = words(language, "frame");
  const choice = language !== ENGLISH || (await anyLanguageOpen());
  return (
    <footer className={warm.footer}>
      <p className={warm.footerLinks}>
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="underline-offset-2 hover:underline">
            {said[link.key]}
          </Link>
        ))}
        {/* (It reads the page's own address in the browser; a page that is made ahead of time draws it there.) */}
        {choice && (
          <Suspense fallback={null}>
            <LanguageLink label={said.language} />
          </Suspense>
        )}
      </p>
    </footer>
  );
}

/** Whether the founder has opened a language (his list is read once for a page, whoever asks). A foot is never kept from being drawn by it. */
export async function anyLanguageOpen(): Promise<boolean> {
  try {
    return (await openLanguagesNow()).length > 0;
  } catch {
    return false;
  }
}

async function SiteHeader({ bare, home }: { bare: boolean; home: boolean }) {
  // The same look-up the page itself makes; it is done once per page view.
  const user = bare ? null : await getUser();
  const admin = user ? await isAdmin(user.id) : false;
  // Messages in the top bar (plans/202-messages-bubble-and-split-screen.md, rule A): whether the person's Messages
  // page holds anything at all, and how many lines of its list are unread. Asked per page view, like the rest of the bar.
  const { has: anyMessages, unread } = user ? await topBar(user.id) : { has: false, unread: 0 };
  const firstName = user?.name.trim().split(/\s+/)[0] ?? "";
  // The bar's own words in the reader's language (plans/171, part 2, piece 2b). "Sign in" is the sign-in page's
  // word and "Find a host" the search page's name, so a link and the page it leads to say the same.
  const language = await viewerLanguage();
  const said = words(language, "frame");
  // The greeting is the home page's own sentence (piece 2c), said here because the bar draws it.
  const greeting = home ? greetingSaid(words(language, "home"), firstName, language) : "";
  const menu = said.menu;
  // The slide for "Available now": only for a host whose profile is approved and whose account is not paused.
  const slide = user ? await nowSlideOf(user.id, user.paused) : null;
  // Its words, and those of the box of people asking, in the reader's language (plans/171, part 3, piece 3q): the
  // slide and the box run in the browser, so the bar hands them over with every page.
  const now = slide ? availableNowSaid(language) : null;
  return (
    <header data-site-header={bare ? "bare" : user ? "member" : "visitor"} className={warm.header}>
      {/* An invitation to a host's membership pops out once, over whatever page is in front (plans/124). */}
      {user && <InvitationPop userId={user.id} />}
      <div className={warm.headerInner}>
        <Link href="/" className={warm.brand}>
          {APP_NAME}
        </Link>
        {user && <MenuFold label={menu} className={warm.menu} />}
        {!bare && (
          <nav aria-label={said.mainNav} className={warm.nav}>
            {user && (
              <Link href="/" className={warm.navLink}>
                {said.home}
              </Link>
            )}
            {!user && (
              <Link href="/search" className={`${warm.navLink} ${warm.onlyWide}`}>
                {words(language, "search").title}
              </Link>
            )}
            {user ? (
              <>
                <Link href="/following" className={warm.navLink}>
                  {said.following}
                </Link>
                <Link href="/host" className={warm.navLink}>
                  {said.hosting}
                </Link>
                <Link href="/account" className={warm.navLink}>
                  {said.account}
                </Link>
                {admin && (
                  // The founder's pages are English, and so is the way to them.
                  <Link href="/admin" className={warm.navLink}>
                    Admin
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link href="/login" className={warm.navLink}>
                  {words(language, "sign-in").signIn}
                </Link>
                <Link href="/signup" className={warm.signup}>
                  {said.createAccount}
                </Link>
              </>
            )}
          </nav>
        )}
        {/* Messages, for a signed-in person: a speech bubble before the magnifying glass, not a word in the row (the
            founder, 31 December 2026; plans/202, rule A). Only for someone whose Messages page holds something. The
            red number on it is how many lines of that page's list are unread; none when nothing is. A screen reader
            hears the words the link had before: "Messages", or "Messages (2)". */}
        {user && anyMessages && (
          <Link href="/messages" className={warm.bubble} aria-label={unread > 0 ? say(said.messagesUnread, { unread }, language) : said.messages} data-messages-link data-unread={unread}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-5.5l-4 4v-4H7a3 3 0 0 1-3-3z" />
            </svg>
            {unread > 0 && (
              <span className={warm.bubbleCount} aria-hidden="true">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
        )}
        {/* Search, for a signed-in person: a magnifying glass, not a word in the row (the founder, 31 December 2026;
            plans/201-search-glass-in-the-top-bar.md). It comes after the links, where it is drawn, so the keyboard
            reaches it in that order; on a phone the styles put it beside "Menu", always in view. A press opens a
            small search box under the bar (find-glass.tsx). A screen reader hears the search page's own name. */}
        {user && (() => {
          const search = words(language, "search");
          return <FindGlass label={search.title} min={SEARCH.min} max={SEARCH.max} said={{ label: search.label, placeholder: search.placeholder, button: search.button }} />;
        })()}
        {user && (
          <p className={warm.who}>
            <SignOutButton label={said.signOut} />
          </p>
        )}
        {user && slide && now ? (
          <NowSlide
            userId={user.id}
            greeting={greeting}
            payAfter={slide.payAfter}
            initial={slide.locked ? null : slide.initial}
            said={now}
            // She cannot switch it on yet: the slide is drawn greyed, and the explanation says why and where to go.
            why={
              slide.locked === "id" ? (
                <HostIdNeeded stand={slide.idStand} line="toUse" next="/" />
              ) : slide.locked === "words" ? (
                // The Hosting page's word "Public" is that page's (the area "host-profile"), in the language the sentence around it reads in.
                <p>{cannotSaid(now.now, slide.why, "website", language, stopHidingInside(now.now, words(language, "host-profile"), language))}</p>
              ) : undefined
            }
          />
        ) : (
          <>
            {user && greeting && (
              <p className={warm.greet}>
                <span className={warm.hello}>{greeting}</span>
              </p>
            )}
            {/* Nobody, or someone without the slide: nothing of a host who was signed in before in this tab stays. */}
            <NowNobody userId={user?.id ?? null} />
          </>
        )}
      </div>
    </header>
  );
}
