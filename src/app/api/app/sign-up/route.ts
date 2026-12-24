import { answer, appRequest } from "@/lib/app-door/gate";
import type { AppSignUpStep } from "@/lib/app-door/types";
import { signUpStep } from "@/lib/welcome";
import { words } from "@/words/areas";

/**
 * What the phone app's sign-up form shows above and on its button (plans/112-sign-up-on-one-page.md): the tick
 * "I am 18 or older", the sentence that names the button, and the three general documents with the version of
 * each. The same words as on the website's form. For anyone: nobody is signed in on that screen. Reading only.
 *
 * The account itself is made by the login tool's own address, as before; the app sends the tick and the
 * documents it showed along with it (src/lib/auth.ts).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "anyone");
  if (asked instanceof Response) return asked;
  const { adult, sentence, whole, button, agreements } = signUpStep(new Date(), { language: asked.language, signIn: words(asked.language, "sign-in") });
  const body: AppSignUpStep = { adult, sentence, whole, button, agreements: agreements.map(({ name, title, version, href }) => ({ name, title, version, href })) };
  return answer(body);
}
