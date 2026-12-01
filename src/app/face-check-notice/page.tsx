import type { Metadata } from "next";
import { LegalDocumentPage } from "@/legal/document-page";

export const metadata: Metadata = { title: "Face Check Notice" };

/** The text lives in src/legal/documents; this page only shows it (plans/46-agreements-live.md, part 1; plans/62-stand-in-hosts.md, part 4). */
export default function FaceCheckNoticePage(props: PageProps<"/face-check-notice">) {
  return <LegalDocumentPage name="face-check-notice" searchParams={props.searchParams} />;
}
