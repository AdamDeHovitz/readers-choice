import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  jwtVerify,
  SignJWT,
} from "jose";
import {
  appleClientSecret,
  appleProfileName,
  redeemAppCode,
  revokeAppleToken,
} from "./client";
import { APPLE_APP_ID, APPLE_SERVICES_ID, APPLE_TEAM_ID } from "./ids";

const ours = generateKeyPairSync("ec", { namedCurve: "P-256" });
const pem = ours.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("APPLE_KEY_ID", "KEY1234567");
  vi.stubEnv("APPLE_PRIVATE_KEY", pem);
  vi.stubGlobal("fetch", fetchMock.mockReset());
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const sent = () => fetchMock.mock.calls[0][1]?.body as URLSearchParams;

describe("appleClientSecret", () => {
  it("is a token Apple can check, even if the key's line breaks were escaped", async () => {
    vi.stubEnv("APPLE_PRIVATE_KEY", pem.replaceAll("\n", "\\n"));
    const { payload, protectedHeader } = await jwtVerify(
      appleClientSecret(APPLE_SERVICES_ID)!,
      ours.publicKey,
      {
        issuer: APPLE_TEAM_ID,
        audience: "https://appleid.apple.com",
        subject: APPLE_SERVICES_ID,
      }
    );
    expect(protectedHeader).toEqual({ alg: "ES256", kid: "KEY1234567" });
    expect(payload.exp! - payload.iat!).toBeLessThan(15_777_000);
  });

  it("is null when the key is missing or broken, without logging it", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("APPLE_PRIVATE_KEY", "not-a-key");
    expect(appleClientSecret(APPLE_APP_ID)).toBeNull();
    expect(JSON.stringify(log.mock.calls)).not.toContain("not-a-key");
    const wrongKind = generateKeyPairSync("ed25519").privateKey;
    vi.stubEnv(
      "APPLE_PRIVATE_KEY",
      wrongKind.export({ type: "pkcs8", format: "pem" }).toString()
    );
    expect(appleClientSecret(APPLE_APP_ID)).toBeNull();
    vi.stubEnv("APPLE_PRIVATE_KEY", "");
    expect(appleClientSecret(APPLE_APP_ID)).toBeNull();
  });
});

describe("redeemAppCode", () => {
  async function apple() {
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
    const answer = async (
      claims: Record<string, unknown>,
      audience = APPLE_APP_ID
    ) =>
      fetchMock.mockResolvedValueOnce(
        Response.json({
          refresh_token: "r-1",
          id_token: await new SignJWT(claims)
            .setProtectedHeader({ alg: "RS256", kid: "k1" })
            .setIssuer("https://appleid.apple.com")
            .setAudience(audience)
            .setSubject("a-1")
            .setExpirationTime("1h")
            .sign(privateKey),
        })
      );
    return { keys: createLocalJWKSet({ keys: [jwk] }), answer };
  }

  it("trades the code, as the app, for who the person is", async () => {
    const { keys, answer } = await apple();
    await answer({ email: "bob@example.test", email_verified: "true" });
    expect(await redeemAppCode("code-1", keys)).toEqual({
      appleId: "a-1",
      email: "bob@example.test",
      refreshToken: "r-1",
    });
    expect(sent().get("code")).toBe("code-1");
    expect(sent().get("client_id")).toBe(APPLE_APP_ID);
  });

  it("ignores an email Apple hasn't verified", async () => {
    const { keys, answer } = await apple();
    await answer({ email: "bob@example.test", email_verified: false });
    expect((await redeemAppCode("code-1", keys))?.email).toBeNull();
  });

  it("rejects a token meant for another app", async () => {
    const { keys, answer } = await apple();
    await answer({}, "someone.elses.app");
    await expect(redeemAppCode("code-1", keys)).rejects.toThrow();
  });

  it("is null for a used or expired code, and throws for our own mistakes", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: "invalid_grant" }, { status: 400 })
    );
    expect(await redeemAppCode("used")).toBeNull();
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: "invalid_client" }, { status: 400 })
    );
    await expect(redeemAppCode("code-1")).rejects.toThrow("invalid_client");
  });
});

describe("revokeAppleToken", () => {
  it("revokes as the client the token was issued to", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null));
    await revokeAppleToken(APPLE_SERVICES_ID, "r-1");
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://appleid.apple.com/auth/revoke"
    );
    expect(sent().get("client_id")).toBe(APPLE_SERVICES_ID);
    expect(sent().get("token")).toBe("r-1");
  });
});

describe("appleProfileName", () => {
  it("reads the name Apple posts, and shrugs at anything else", () => {
    const user = { name: { firstName: "Bob", lastName: "Lee" } };
    expect(appleProfileName({ user })).toBe("Bob Lee");
    expect(appleProfileName({ user: { name: {} } })).toBeNull();
    expect(appleProfileName({ user: "x" })).toBeNull();
    expect(appleProfileName({})).toBeNull();
  });
});
