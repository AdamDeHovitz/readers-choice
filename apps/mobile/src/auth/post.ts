import type { ActionResult } from "@readers-choice/contract/result";

const UNREACHABLE = "Couldn't reach Readers' Choice. Check your connection.";

/** Calls the /api/v1/auth endpoints, which take no access token. */
export function createPost({
  baseUrl,
  fetch: fetchImpl,
}: {
  baseUrl: string;
  fetch: typeof fetch;
}) {
  return async function post<T>(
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
  };
}
