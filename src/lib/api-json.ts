const TOO_LARGE = /request entity too large|payload too large|body exceeded|function_payload_too_large/i;

export async function readApiJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    const data = JSON.parse(text) as unknown;
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    if (response.status === 413 || TOO_LARGE.test(text)) {
      throw new Error("The photos are too large to upload. Remove a few or take smaller photos, then try again.");
    }
    throw new Error("The server returned an unexpected response. Try again with fewer photos.");
  }
}

export function apiErrorMessage(data: Record<string, unknown>, fallback: string) {
  return typeof data.error === "string" && data.error.trim() ? data.error : fallback;
}
