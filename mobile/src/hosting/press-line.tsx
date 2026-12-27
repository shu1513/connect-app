import type { AppHosting } from "../../../src/lib/app-door/types";
import { openWebsite } from "@/lib/website";
import { LinkedWords } from "@/ui/pieces";

/**
 * The one line above the button that accepts ('By pressing "Save" you agree to the Host Agreement.'), with each
 * document's name as the link that opens its exact version on the website (the founder, 27 December 2026). The
 * parts come from `pressParts` (lib/hosting-tick.ts), which has already checked the sentence.
 */
export function PressLine({ parts, agreements }: { parts: readonly (string | { document: number })[]; agreements: AppHosting["agreements"] }) {
  return <LinkedWords parts={parts.map((part) => (typeof part === "string" ? part : { label: agreements[part.document].title, onPress: () => void openWebsite(agreements[part.document].href) }))} />;
}
