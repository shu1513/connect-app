import type { ReactNode } from "react";
import type { CheckIn } from "@/lib/home/check-in";
import { viewerLanguage } from "@/lib/language";
import { reminderSaidIn } from "@/lib/people/reminder-said";
import { MessageAndBellHere } from "./check-in-bell-here";
import { ReminderSaidHere } from "./reminder-said";

/**
 * On the page about one person (plans/164-we-talked.md): "Message" and the bell in one row, and under the row what
 * the bell opens. `children`: what stands left of the bell (the "Message" form), handed in by the page.
 *
 * The bell itself runs in the browser (./check-in-bell-here.tsx). This part is the server's: it says the bell's
 * words in her language once (plans/171, part 3, piece 3r), so the page that draws it hands nothing more.
 */
export async function MessageAndBell({ children, hostId, customerId, name, checkIn }: { children?: ReactNode; hostId: string; customerId: string; name: string; checkIn: CheckIn | null }) {
  const said = reminderSaidIn(await viewerLanguage());
  return (
    <ReminderSaidHere said={said}>
      <MessageAndBellHere hostId={hostId} customerId={customerId} name={name} checkIn={checkIn}>
        {children}
      </MessageAndBellHere>
    </ReminderSaidHere>
  );
}
