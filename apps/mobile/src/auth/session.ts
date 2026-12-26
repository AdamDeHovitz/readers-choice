import {
  authPaths,
  type AppleSignIn,
  type GoogleSignIn,
  type PasswordSignIn,
  type Register,
  type Session,
} from "@readers-choice/contract/auth";
import { createOperationClient } from "@readers-choice/contract/client";
import type {
  InputOf,
  OperationContract,
  OutputOf,
} from "@readers-choice/contract/operation";
import type {
  ActionResult,
  OperationResponse,
} from "@readers-choice/contract/result";

/**
 * The app's sign-in session (see "Mobile sign-in" in docs/architecture.md).
 *
 * Plain TypeScript, no React Native, so it's unit-tested directly:
 * - The refresh token and user persist in `storage` (the iOS keychain);
 *   the 15-minute access token lives only in memory.
 * - `call` sends an operation with the access token, refreshing first when
 *   it's about to expire, and once more if the server says `unauthenticated`.
 * - Refreshes are single-flight: the server replaces the refresh token on
 *   every refresh and revokes the session if an old one is replayed, so
 *   concurrent callers must share one refresh.
 * - A dead refresh token signs the device out; a network failure doesn't.
 * - Signing out is final: a refresh still under way when it happens can't
 *   sign the device back in.
 */

export type SessionUser = Session["user"];

export type SessionState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: SessionUser };

/** What survives an app restart. Never includes the access token. */
export interface StoredSession {
  refreshToken: string;
  user: SessionUser;
}

export interface SessionStorage {
  load(): Promise<StoredSession | null>;
  save(session: StoredSession): Promise<void>;
  clear(): Promise<void>;
}

export interface SessionManagerOptions {
  baseUrl: string;
  storage: SessionStorage;
  fetch?: typeof fetch;
  now?: () => number;
}

/** Refresh when the access token has less than this left. */
const EXPIRY_MARGIN_MS = 30_000;
const SIGNED_OUT: OperationResponse<never> = {
  success: false,
  error: "You've signed out.",
  code: "unauthenticated",
  invalidate: [],
};
const UNREACHABLE = "Couldn't reach Readers' Choice. Check your connection.";

export function createSessionManager({
  baseUrl,
  storage,
  fetch: fetchImpl = (...args) => fetch(...args),
  now = Date.now,
}: SessionManagerOptions) {
  let state: SessionState = { status: "loading" };
  let refreshToken: string | null = null;
  let access: { token: string; expiresAt: number } | null = null;
  let refreshing: Promise<boolean> | null = null;
  /** Goes up at every sign-out, so work begun before one can tell. */
  let signOuts = 0;
  let lastWrite: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  function setState(next: SessionState) {
    state = next;
    for (const listener of listeners) listener();
  }

  async function post<T>(
    path: string,
    body: unknown
  ): Promise<ActionResult<T>> {
    try {
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return (await response.json()) as ActionResult<T>;
    } catch {
      return { success: false, error: UNREACHABLE, code: "unavailable" };
    }
  }

  /** Writes to storage in order, so a slow save can't undo a later clear. */
  function write(change: () => Promise<void>): Promise<void> {
    lastWrite = lastWrite.then(change, change);
    return lastWrite;
  }

  async function adopt(session: Session) {
    const startedAt = signOuts;
    refreshToken = session.refreshToken;
    access = {
      token: session.accessToken,
      expiresAt: Date.parse(session.accessTokenExpiresAt),
    };
    await write(() =>
      storage.save({ refreshToken: session.refreshToken, user: session.user })
    );
    if (signOuts !== startedAt) return;
    setState({ status: "signedIn", user: session.user });
  }

  async function forget() {
    signOuts += 1;
    refreshToken = null;
    access = null;
    setState({ status: "signedOut" });
    await write(() => storage.clear());
  }

  /** Get a new access token. False if there's no usable session now. */
  function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      if (!refreshToken) return false;
      const startedAt = signOuts;
      const result = await post<Session>(authPaths.refresh, { refreshToken });
      if (signOuts !== startedAt) {
        // Signed out meanwhile: end the session this refresh renewed.
        if (result.success) {
          await post(authPaths.signOut, {
            refreshToken: result.data.refreshToken,
          });
        }
        return false;
      }
      if (result.success) {
        await adopt(result.data);
        return true;
      }
      // Offline or a server hiccup: keep the session and try again later.
      if (result.code !== "refused" && result.code !== "invalid_input") {
        return false;
      }
      await forget();
      return false;
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  // A function, not a read of `access`, because refresh() replaces it.
  const currentToken = () => access?.token ?? null;

  async function accessToken(): Promise<string | null> {
    if (!access || access.expiresAt - now() < EXPIRY_MARGIN_MS) {
      await refresh();
    }
    return currentToken();
  }

  const operations = createOperationClient({ baseUrl, fetch: fetchImpl });

  async function signIn(
    path: (typeof authPaths)["password" | "register" | "google" | "apple"],
    input: PasswordSignIn | Register | GoogleSignIn | AppleSignIn
  ): Promise<ActionResult> {
    const result = await post<Session>(path, input);
    if (!result.success) return result;
    await adopt(result.data);
    return { success: true, data: undefined };
  }

  return {
    getState: () => state,

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /**
     * Load the saved session at startup. One that can't be read means
     * signing in again: the app shows nothing until this settles.
     */
    async restore() {
      const saved = await storage.load().catch((error: unknown) => {
        console.warn("Couldn't read the saved session:", error);
        return null;
      });
      if (!saved) return setState({ status: "signedOut" });
      refreshToken = saved.refreshToken;
      setState({ status: "signedIn", user: saved.user });
    },

    signInWithPassword(input: PasswordSignIn) {
      return signIn(authPaths.password, input);
    },

    /** Create an account and sign in to it. */
    register(input: Register) {
      return signIn(authPaths.register, input);
    },

    signInWithGoogle(input: GoogleSignIn) {
      return signIn(authPaths.google, input);
    },

    signInWithApple(input: AppleSignIn) {
      return signIn(authPaths.apple, input);
    },

    /**
     * Sign this device out. Local state clears even if the server is
     * unreachable, and the server is told even if storage can't be cleared.
     */
    async signOut() {
      const token = refreshToken;
      try {
        await forget();
      } finally {
        if (token) await post(authPaths.signOut, { refreshToken: token });
      }
    },

    /** Run an operation as the signed-in user. */
    async call<C extends OperationContract>(
      contract: C,
      input: InputOf<C>
    ): Promise<OperationResponse<OutputOf<C>>> {
      const startedAt = signOuts;
      const send = async (
        token: string | null
      ): Promise<OperationResponse<OutputOf<C>>> => {
        // Never carry on as whoever signs in next.
        if (signOuts !== startedAt && token) return SIGNED_OUT;
        return operations.call(contract, input, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
      };
      const first = await send(await accessToken());
      if (
        first.success ||
        first.code !== "unauthenticated" ||
        !refreshToken ||
        signOuts !== startedAt
      ) {
        return first;
      }
      access = null;
      if (!(await refresh())) return first;
      return send(currentToken());
    },
  };
}

export type SessionManager = ReturnType<typeof createSessionManager>;
