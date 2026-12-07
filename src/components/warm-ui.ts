import "./warm-ui.css";

// One stylesheet for the site's warm look (see warm-ui.css). No font is loaded: the words are in the device's own
// font, the one people read all day in their other apps (the list of fonts is in src/app/globals.css).

/** The warm look's class names, as the pages use them. */
export const warm = {
  auth: "warm-auth",
  available: "warm-available",
  brand: "warm-brand",
  button: "warm-button",
  calls: "warm-calls",
  card: "warm-card",
  day: "warm-day",
  dayOff: "warm-dayOff",
  dayToday: "warm-dayToday",
  document: "warm-document",
  focus: "warm-focus",
  footer: "warm-footer",
  footerLinks: "warm-footerLinks",
  header: "warm-header",
  headerInner: "warm-headerInner",
  input: "warm-input",
  length: "warm-length",
  menu: "warm-menu",
  monthArrow: "warm-monthArrow",
  monthNext: "warm-monthNext",
  nav: "warm-nav",
  navLink: "warm-navLink",
  onlyWide: "warm-onlyWide",
  page: "warm-page",
  quiet: "warm-quiet",
  root: "warm-root",
  searchInput: "warm-searchInput",
  searchPill: "warm-searchPill",
  secondary: "warm-secondary",
  signup: "warm-signup",
  slots: "warm-slots",
  title: "warm-title",
  who: "warm-who",
  greet: "warm-greet",
  hello: "warm-hello",
  nowBox: "warm-nowBox",
} as const;
