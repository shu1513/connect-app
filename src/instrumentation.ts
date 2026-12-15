import { keepValuesOutOfLog } from "@/lib/quiet-log";

/**
 * Next calls this once, when the website's server starts and before it answers anything
 * (node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation.md).
 * From then on an error from the database is logged without the query and its values, wherever it is
 * logged from: our own code, or Next itself for an error nobody caught.
 */
export function register() {
  keepValuesOutOfLog();
}
