/**
 * The look of the app: the website's warm look (src/components/warm-ui.css), rebuilt with the
 * phone's own parts (plans/45-phone-apps/02-the-frame.md). One set of colours for light, one for
 * dark; the phone decides which. Sizes are in the phone's own points and grow with its text size.
 */
import { useColorScheme } from "react-native";

export type Colors = {
  /** The page behind everything. */
  page: string;
  /** Cards and fields. */
  surface: string;
  text: string;
  /** Lesser text: hints, captions. */
  soft: string;
  /** The line around a card. */
  line: string;
  /** The line around a field or a plain button. */
  edge: string;
  /** Connect's own colour: the main button, a link, the place you are in. */
  accent: string;
  /** The same, pressed. */
  accentDeep: string;
  /** Text on the accent colour. */
  onAccent: string;
  /** A notice's background and line. */
  notice: string;
  noticeLine: string;
  /** A reminder of her own whose day has come ("Check in with Sam"): the website's yellow. Its background and line. */
  remind: string;
  remindLine: string;
  /** The box of a call whose room can be entered now: a light green, the colour of "go". Its background, line and heading. */
  go: string;
  goLine: string;
  goDeep: string;
  /** Something went wrong, and buttons that cannot be undone. */
  danger: string;
  /** A good sign beside a person or a thing ("ID confirmed"). */
  good: string;
  /** The same, pressed, where it fills a button (step 2 of "Getting started"). */
  goodDeep: string;
  /** A day with a time to book, in a followed host's week bars (plans/154): the website's teal. */
  open: string;
  /** Her page's address on "My page is ready:": the blue everyone reads as a link to press. Every other link is `accent`. */
  address: string;
};

const light: Colors = {
  page: "#fffbf7",
  surface: "#ffffff",
  text: "#1c1917",
  soft: "#57534e",
  line: "#e7e5e4",
  // Darker than the website's (#a8a29e): an empty field is found by this line alone, so it keeps 3 to 1 against a card and the page.
  edge: "#8f8883",
  accent: "#c2410c",
  accentDeep: "#9a3412",
  onAccent: "#ffffff",
  notice: "#fff7ed",
  noticeLine: "#fed7aa",
  remind: "#fef9c3",
  remindLine: "#fde047",
  go: "#dcfce7",
  goLine: "#16a34a",
  goDeep: "#166534",
  danger: "#b91c1c",
  good: "#15803d",
  goodDeep: "#166534",
  open: "#0f766e",
  address: "#2563eb",
};

/** The website has no dark look of its own (only the call screen is dark). These keep its warmth and its contrast. */
const dark: Colors = {
  page: "#1c1917",
  surface: "#292524",
  text: "#fafaf9",
  soft: "#d6d3d1",
  line: "#44403c",
  edge: "#78716c",
  accent: "#fb923c",
  accentDeep: "#fdba74",
  onAccent: "#1c1917",
  notice: "#431407",
  noticeLine: "#9a3412",
  remind: "#422006",
  remindLine: "#a16207",
  go: "#052e16",
  goLine: "#15803d",
  goDeep: "#86efac",
  danger: "#fca5a5",
  good: "#86efac",
  goodDeep: "#bbf7d0",
  open: "#5eead4",
  // Lighter than the website's blue, which is too dark to read on a dark card.
  address: "#60a5fa",
};

export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

/** Shapes and sizes, the website's own: cards rounded at 24, fields at 12, buttons as pills, nothing to touch smaller than 44. */
export const shape = { card: 24, field: 12, pill: 999, touch: 44, gap: 16, pad: 24 } as const;
/** Calm sizes: a title is plain bold (weight 700) and not much bigger than the words; ordinary words are 16, captions 14. */
export const type = { title: 26, heading: 20, body: 16, small: 14 } as const;
