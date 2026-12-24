"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useNowKeeper } from "./now-keeper";

/** `label`: the button's words in the page's language, on a page that is in other languages already. */
export function SignOutButton({ label = "Sign out" }: { label?: string }) {
  const router = useRouter();
  const { leave } = useNowKeeper();
  return (
    <button
      type="button"
      // A page with changes that are not saved asks before this press is answered (the calendar of "Available hours").
      data-leaves
      className="text-sm underline underline-offset-2 opacity-70 hover:opacity-100"
      onClick={async () => {
        // A host who is available in this tab is switched off first, while she is still signed in (plans/89).
        await leave();
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
