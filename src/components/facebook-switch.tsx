"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { FACEBOOK, FACEBOOK_WORDS, facebookSwitchProblem } from "@/lib/facebook-sign-in";

/**
 * The Account page's "Also sign in with Facebook" (plans/107-continue-with-facebook.md): the person goes to
 * Facebook and comes back to this page, with Facebook joined to the account they are signed in to.
 */
export function FacebookSwitchOn() {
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
            setProblem(facebookSwitchProblem(""));
            setBusy(false);
          }
        }}
        className="rounded border border-neutral-500 px-3 py-1.5 text-sm disabled:opacity-50"
      >
        {FACEBOOK_WORDS.off}
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {problem}
        </p>
      )}
    </>
  );
}
