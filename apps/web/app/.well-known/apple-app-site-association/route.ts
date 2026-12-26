import { APPLE_APP_ID, APPLE_TEAM_ID } from "@/server/apple/ids";

/**
 * Tells iOS which of this site's links open the iPhone app when it's
 * installed (universal links), and that the two share saved passwords. The app claims the site in return, with
 * `associatedDomains` in apps/mobile/app.config.ts. Apple's servers fetch
 * this file, so a change can take a day to reach phones.
 */
const APP_ID = `${APPLE_TEAM_ID}.${APPLE_APP_ID}`;

export const dynamic = "force-static";

export function GET(): Response {
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [APP_ID],
          components: [{ "/": "/join/*", comment: "Invite links" }],
        },
      ],
    },
    webcredentials: { apps: [APP_ID] },
  });
}
