import { APP_NAME_IN_ADDRESSES } from "@/lib/home/app-name";
import { ENGLISH } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { readYear, statementsCsv, statementsFor, statementYears } from "@/lib/payments/statement";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * A host's yearly statement as a file for a spreadsheet (plans/46, part 5): the same numbers as the page
 * /host/statement shows. Only for the host herself, and only for a year she can have a statement for.
 *
 * The file's words are in the reader's language, as the page's are (plans/171, part 3, piece 3j); its name, its
 * commas and line ends, the order of its columns and every amount stay as they were, whatever the language. What
 * it refuses with are the two sentences the phone apps' door says for the same things (the area "door").
 *
 * A host with US dollars alone gets the file she always got, to the byte. With another money, or with two, each
 * money has a block of its own under its three capital letters (plans/182, part 12; `statementsCsv`).
 */
export async function GET(request: Request) {
  const user = await getUser();
  const language = await viewerLanguage();
  const door = words(language, "door");
  if (!user) return new Response(door.not_signed_in, { status: 401 });
  const years = await statementYears(user.id, new Date());
  if (!years) return new Response(door.not_found, { status: 404 });
  const asked = new URL(request.url).searchParams.getAll("year");
  const year = asked.length === 1 ? readYear(asked[0], years.first, years.last) : null;
  if (year === null) return new Response(door.not_found, { status: 404 });
  const file = statementsCsv(await statementsFor(user.id, year), words(language, "statement"), language);
  // A spreadsheet program reads "März" or "三月" right only when the file says at its start that it is UTF-8. The
  // English file has no letter that needs it, and stays as it always was, to the byte.
  return new Response(language === ENGLISH ? file : `\uFEFF${file}`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${APP_NAME_IN_ADDRESSES}-statement-${year}.csv"`, "cache-control": "no-store" },
  });
}
