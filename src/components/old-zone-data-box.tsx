import { OLD_ZONE_DATA_WORDS, placesWithOldClocks } from "@/lib/time-zones";

/**
 * A red box for the founder, on top of the Admin page, while the server's time zone data does not know the
 * clocks of 2026 (plans/96-short-time-zone-list.md, second part). It names the provinces the server gets
 * wrong. Nothing at all on a server with current data. Worked out on the server: it is the server's data
 * that counts, not the browser's.
 */
export function OldZoneDataBox() {
  const places = placesWithOldClocks();
  if (places.length === 0) return null;
  return (
    <div role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
      <p className="font-semibold">{OLD_ZONE_DATA_WORDS.title}</p>
      <p className="mt-1">{OLD_ZONE_DATA_WORDS.words(places)}</p>
    </div>
  );
}
