import { expect, test as setup } from "@playwright/test";
import { LOCAL_CRON_SECRET } from "./seed";

// The demo club isn't in seed.sql: the app builds it (server/demo/).
setup("build the demo club", async ({ request }) => {
  const response = await request.get("/api/demo-club", {
    headers: { authorization: `Bearer ${LOCAL_CRON_SECRET}` },
  });
  expect(response.status()).toBe(200);
});
