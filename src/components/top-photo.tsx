import { HostPhoto } from "@/components/host-photo";
import { PhotoPart } from "@/components/photo-part";
import { ownPhotoState } from "@/lib/profiles/photo";

/**
 * A person's own photo at the top of their Account page, with a small camera on it (the founder, 1 January 2027:
 * a round picture at the top with an edit button, as Instagram, Facebook and LinkedIn have it, and on "My account
 * only"). Pressing the picture opens, right under it, what the photo part offers: a photo from a connected
 * account, "Remove", the upload. No box in the middle of the screen, and no script: it is the browser's own
 * fold. A host's Hosting page shows the same picture without the camera, as a link to this one.
 *
 * `said`: what the person's last step on the photo has to say. `open`: the address names the photo (`at=photo`:
 * after a step that has something to say, and from the picture on a host's Hosting page), so the fold is open.
 * `gone`: her photo went a moment ago with the account it came from.
 */
export async function TopPhoto({ userId, name, said, open, host, label, gone = false }: { userId: string; name: string; said: string | null; open: boolean; host: boolean; /** "My photo": what the picture is, for someone who cannot see it. */ label: string; gone?: boolean }) {
  const { photo } = await ownPhotoState(userId);
  return (
    <details id="photo" className="mb-5 scroll-mt-4" open={open} data-account-photo>
      <summary className="inline-block cursor-pointer list-none [&::-webkit-details-marker]:hidden" aria-label={label} data-photo-change>
        <span className="relative inline-block align-top">
          <HostPhoto photoId={photo?.id ?? null} name={name} top />
          <span aria-hidden className="absolute -bottom-1 -right-1 flex size-9 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-800 shadow-sm">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.2-2h6.6l1.2 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
              <circle cx="12" cy="13" r="3.4" />
            </svg>
          </span>
        </span>
      </summary>
      <div className="max-w-md">
        <PhotoPart userId={userId} said={said} host={host} justRemoved={gone && !photo} />
      </div>
    </details>
  );
}
