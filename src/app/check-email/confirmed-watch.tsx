"use client";

import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";

/**
 * "Check your email" is left open in its tab while the person presses the link in the email, which opens a tab of
 * its own and signs this browser in. When she comes back to the first tab, it asks whether she is signed in with a
 * confirmed address, and if so goes on to `onward`, where the link led (the welcome step, which looks at her
 * again and passes on someone already welcomed). This page takes the place of "Check your email", so "Back" does
 * not return to it. Nothing is asked while the tab is out of sight.
 */
export function ConfirmedWatch({ onward }: { onward: string }) {
  useEffect(() => {
    let left = false;
    // Every coming back asks afresh, also while an earlier question is still on its way: that one may have been
    // asked before she pressed the link, and its "not yet" must not be the last word.
    const look = async () => {
      if (left || document.visibilityState !== "visible") return;
      try {
        const { data } = await authClient.getSession();
        if (!left && data?.user.emailVerified) {
          left = true;
          window.location.replace(onward);
        }
      } catch {
        // The next time she comes back asks again.
      }
    };
    const back = () => void look();
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [onward]);
  return null;
}
