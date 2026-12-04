/**
 * "Is it one of these numbers?", asked of the database with the whole list as ONE value.
 *
 * Drizzle's own `inArray` hands every number over as a value of its own, and one statement can
 * carry only about 65,000 of them. The clean-ups by age and the wipe of a deleted account ask
 * about every record that is still needed (src/lib/still-needed.ts); with some twenty thousand
 * open reports their statements would be refused, round after round, and nothing would be cleaned
 * up any more. One value however many numbers there are; an id never holds a comma.
 *
 * `kind`: "uuid" for a column that holds a number of the database's own kind; "text" for one
 * that holds it as text (a part of an email's key, a report's `context_id`, a dispute's id).
 * An empty list is "no": nothing is one of none.
 */
import { sql, type SQL, type SQLWrapper } from "drizzle-orm";

export function oneOf(value: SQLWrapper, ids: string[], kind: "uuid" | "text" = "uuid"): SQL {
  if (ids.length === 0) return sql`false`;
  const list = ids.join(",");
  return kind === "uuid" ? sql`${value} = any(string_to_array(${list}, ',')::uuid[])` : sql`${value} = any(string_to_array(${list}, ','))`;
}
