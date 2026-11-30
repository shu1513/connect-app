/** 75 -> "1:15", 3725 -> "1:02:05". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/**
 * An amount of money as Connect writes it everywhere: "$13.33", "$68,716.51", "-$5.00". The rule itself is in
 * src/lib/home/money.ts, one of the three folders the phone app's bundler reads (mobile/metro.config.js).
 */
export { moneyText } from "./home/money";
