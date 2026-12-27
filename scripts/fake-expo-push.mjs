// A stand-in for Expo's push service, so local notifications reach the iOS
// Simulator and nobody's phone. Prints each message and shows it in the
// booted Simulator. PORT and PUSH_PORT come from stack-env.sh.
//   npm run push:fake
import { spawn } from "node:child_process";
import { createServer } from "node:http";

const BUNDLE_ID = "com.dehovitz.readerschoiceapp";
const SIM = process.env.SIM || "booted";
const port = Number(process.env.PUSH_PORT);

/** Show a message in the Simulator, as Apple would deliver it. */
function deliver({ title, body, data }) {
  // Expo nests a message's `data` under "body".
  const payload = { aps: { alert: { title, body }, sound: "default" } };
  const push = spawn("xcrun", ["simctl", "push", SIM, BUNDLE_ID, "-"], {
    stdio: ["pipe", "ignore", "pipe"],
  });
  push.on("error", () => console.log("  No Simulator here to show it."));
  push.stderr.on("data", (text) => console.log(`  ${String(text).trim()}`));
  push.stdin.on("error", () => {});
  push.stdin.end(JSON.stringify({ ...payload, body: data }));
}

const answers = {
  // The app asks for its address; every Simulator gets one of its own.
  "/push/getExpoPushToken": ({ deviceId }) => ({
    data: { expoPushToken: `ExponentPushToken[local-${deviceId}]` },
  }),
  // Apple's answers, for tokens that seemed fine when sending.
  "/push/getReceipts": ({ ids }) => ({
    data: Object.fromEntries(
      ids.map((id) => [
        id,
        id.startsWith("late-")
          ? { status: "error", details: { error: "DeviceNotRegistered" } }
          : { status: "ok" },
      ])
    ),
  }),
  "/push/send": (messages) => ({
    data: messages.map((message) => {
      console.log(JSON.stringify(message));
      // Tokens made up in the database, to try out a deleted app.
      if (message.to.includes("gone")) {
        return { status: "error", details: { error: "DeviceNotRegistered" } };
      }
      if (message.to.includes("local-")) deliver(message);
      const late = message.to.includes("deleted") ? "late-" : "";
      return { status: "ok", id: late + crypto.randomUUID() };
    }),
  }),
};

createServer(async (request, response) => {
  const answer = answers[request.url];
  let body = "";
  for await (const chunk of request) body += chunk;
  response.writeHead(answer ? 200 : 404, {
    "Content-Type": "application/json",
  });
  response.end(JSON.stringify(answer ? answer(JSON.parse(body)) : {}));
}).listen(port, "127.0.0.1", () => {
  console.log(`Fake Expo push service on http://127.0.0.1:${port}`);
});
