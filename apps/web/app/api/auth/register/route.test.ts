import { expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const { state } = vi.hoisted((): { state: { db: unknown } } => ({
  state: { db: null },
}));
vi.mock("@/server/db", () => ({ createAdminClient: () => state.db }));

import { POST } from "./route";

const allowed = { data: true };

async function register(body: unknown, results: Parameters<typeof fakeDb>[0]) {
  state.db = fakeDb(results).db;
  const response = await POST(
    new Request("https://site.example/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    })
  );
  return { status: response.status, body: await response.json() };
}

const fields = {
  name: "Carol",
  email: "carol@example.test",
  password: "password123",
};

// The website's form reads `error` from a failure.
it("answers the website's form in its own shape", async () => {
  expect(
    await register(fields, [
      allowed,
      allowed,
      { data: null },
      { data: { id: "u", name: "Carol", email: fields.email } },
    ])
  ).toEqual({ status: 200, body: { success: true } });
  expect(await register({ ...fields, password: "short" }, [allowed])).toEqual({
    status: 400,
    body: { error: "Password must be at least 8 characters" },
  });
  expect(await register({}, [allowed])).toEqual({
    status: 400,
    body: { error: "Name is required" },
  });
  expect(await register(fields, [{ data: false }])).toMatchObject({
    status: 429,
  });
});
