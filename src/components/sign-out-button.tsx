"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useNowKeeper } from "./now-keeper";

export function SignOutButton() {
  const router = useRouter();
  const { leave } = useNowKeeper();
  return (
    <button
      type="button"
      className="text-sm underline underline-offset-2 opacity-70 hover:opacity-100"
      onClick={async () => {
        // A host who is available in this tab is switched off first, while she is still signed in (plans/89).
        await leave();
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
