import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page in this step depends on who is logged in and what time it is,
  // so nothing may be served from a cache. The framework's page caching
  // (cacheComponents / partialPrefetching) stays off until there are public
  // pages that benefit from it, such as host profiles.
  // While developing, let the app be opened through a temporary secure tunnel
  // (needed for phones, and so LiveKit can reach this computer).
  allowedDevOrigins: ["*.trycloudflare.com"],
  // While developing, the framework prints the address of every request. The address TikTok, Meta or Google
  // sends a host back to holds a one-time code, which does not belong in a log. Neither does the address
  // Google's hub reaches us at for YouTube's messages: it carries the mark that says "this is the hub". Nor does
  // the address of a call's calendar file: for the phone app it carries a key (src/lib/calendar/button.ts). Nor
  // the address Google or Microsoft sends a person back to after connecting a calendar: it holds a one-time code too.
  // Nor a person's list for Apple's Calendar: the address itself is the secret. Nor the two addresses of a customer's
  // newest videos (plans/166): they say which host looked at which customer.
  logging: { incomingRequests: { ignore: [/\/api\/customer-videos/, /\/api\/app\/customer-videos/, /\/api\/social\/tiktok\/return/, /\/api\/social\/instagram\/return/, /\/api\/social\/youtube\/return/, /\/api\/youtube\/feed/, /\/calls\/[^/]+\/calendar/, /\/api\/calendar\/google\/return/, /\/api\/calendar\/microsoft\/return/, /\/api\/calendar\/feed\//] } },
  // The framework has an address of its own (/_next/image) that fetches a picture of the site, makes a smaller
  // copy and keeps that copy for hours. The app uses it for nothing, and a diary picture must never be kept
  // anywhere that does not ask again who may see it (plans/24, "Showing a picture"). So no path of the app is
  // allowed to it. (The framework still lets its own built-in media files through; a picture's address is not among them.)
  images: { localPatterns: [] },
  // The page for creators was at /become-a-host until 28 December 2026 and is at /creators now (`BECOME_PATH`).
  // A link that is already out, the phone apps before this change and a search engine's list still hold the old
  // address: it leads on to the new one for good, with its pictures and the picture of its link card.
  redirects: async () => [{ source: "/become-a-host/:rest*", destination: "/creators/:rest*", permanent: true }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
