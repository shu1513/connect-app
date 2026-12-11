/**
 * The app's name, in one place (plans/109-the-apps-name-in-one-place.md). Every sentence, email,
 * page title and phone screen that names the app reads it from here, so a new name is this one
 * line. The plan lists the few things a new name needs besides it (the phone apps' settings file,
 * the web address, the outside services, the legal documents).
 *
 * It lives in `src/lib/home` because the phone apps read that folder as it is
 * (mobile/metro.config.js). It must import nothing.
 */
export const APP_NAME = "Creator Blvd";

/** The name in small letters with dashes, for the name of a file a person downloads and the handle nobody may take: "creator-blvd". */
export const APP_NAME_IN_ADDRESSES = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
