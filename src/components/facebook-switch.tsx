"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { FACEBOOK, FACEBOOK_WORDS } from "@/lib/facebook-sign-in";

/**
 * The Account page's "Also sign in with Facebook" (plans/107-continue-with-facebook.md): the person goes to
 * Facebook and comes back to this page, with Facebook joined to the account they are signed in to.
 * `label` and `notWorked`: the button's words and what a failed start says, in the page's language.
 */
export function FacebookSwitchOn({ label = FACEBOOK_WORDS.off, notWorked = FACEBOOK_WORDS.notWorked }: { label?: string; notWorked?: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        data-facebook-switch
        onClick={async () => {
          setBusy(true);
          setProblem(null);
          const result = await authClient.linkSocial({ provider: FACEBOOK, callbackURL: "/account?notice=facebook-on", errorCallbackURL: `/account?via=${FACEBOOK}` });
          // On success the browser is already on its way to Facebook.
          if (result.error) {
            setProblem(notWorked);
            setBusy(false);
          }
        }}
        className="rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50"
      >
        {label}
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {problem}
        </p>
      )}
    </>
  );
}
