/**
 * Tells iOS which of this site's links open the iPhone app when it's
 * installed (universal links), and that the two share saved passwords. The app claims the site in return, with
 * `associatedDomains` in apps/mobile/app.config.ts. Apple's servers fetch
 * this file, so a change can take a day to reach phones.
 */
const APP_ID = "EYAM5ZUJCY.com.readerschoicellc.readerschoice"; // <team>.<bundle id>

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
