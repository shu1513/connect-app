import Link from "next/link";
import { say } from "@/lib/home/say";
import type { SignInWords } from "@/lib/home/sign-in-words";
import { Marked } from "./marked";

/** A document the sign-up button accepts, with the address of exactly the version in effect. */
export type AgreementShown = { name: string; title: string; version: string; href: string };

/** The sentence for one, two or three documents (the sign-up shows three; anything else is said with the last). */
function agreeing(words: SignInWords, titles: string[], language: string): string {
  const button = words.createAccount;
  const [first = "", second = "", third = ""] = titles;
  if (titles.length <= 1) return say(words.agreeOne, { button, first }, language);
  if (titles.length === 2) return say(words.agreeTwo, { button, first, second }, language);
  return say(words.agreeThree, { button, first, second, third }, language);
}

/**
 * The sentence right above the sign-up button (plans/112-sign-up-on-one-page.md): it names the button's own
 * words, in the same language as the button, and each document's name is a link to the exact version, by its
 * place in the sentence. The names and the links look like links (docs/legal/lawyer-review-2026-12-03.md, point 1).
 */
export function AgreementSentence({ words, agreements, language }: { words: SignInWords; agreements: AgreementShown[]; language: string }) {
  function linked(place: number, said: string) {
    const agreement = agreements[place];
    if (!agreement) return said;
    return (
      <Link href={agreement.href} target="_blank" className="font-medium text-blue-700 underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
        {said}
      </Link>
    );
  }
  return <Marked sentence={agreeing(words, agreements.map((agreement) => agreement.title), language)} marks={{ first: (said) => linked(0, said), second: (said) => linked(1, said), third: (said) => linked(2, said) }} />;
}
