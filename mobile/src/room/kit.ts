/**
 * The video kit's parts must be in place before anything of it is used. Once for the app's whole
 * run: whichever screen needs the kit first (the call's own screen, or the connection check)
 * reads this file, and a file is only ever run once.
 */
import { registerGlobals } from "@livekit/react-native";

registerGlobals();
