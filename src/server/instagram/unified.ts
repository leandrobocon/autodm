import { FB_AUTHORIZE_URL, UNIFIED_PERMISSIONS } from "./constants";

/** An Instagram account shared with the app from a business portfolio (Unified Login grant). */
export interface AssignedInstagramAccount {
  id: string;
  username: string;
  name?: string;
  profile_picture_url?: string;
}

/**
 * Unified Login authorization URL: Facebook Login for Business with a dashboard configuration.
 * No `scope` is sent — the configuration carries the permissions. Pure, for tests.
 */
export function buildUnifiedAuthorizeUrl(params: {
  appId: string;
  configId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(FB_AUTHORIZE_URL);
  url.searchParams.set("client_id", params.appId);
  url.searchParams.set("config_id", params.configId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", params.state);
  url.searchParams.set("override_default_response_type", "true");
  url.searchParams.set("prompt", "login");
  return url.toString();
}

/**
 * Picks which shared Instagram account to connect: the one matching `preferredUsername`
 * (case-insensitive, leading `@` ignored) when set and present, otherwise the first shared.
 * Pure, for tests. Returns `undefined` when the grant shared no account.
 */
export function pickAssignedAccount(
  accounts: readonly AssignedInstagramAccount[],
  preferredUsername?: string,
): AssignedInstagramAccount | undefined {
  const wanted = preferredUsername?.trim().replace(/^@/, "").toLowerCase();
  if (wanted) {
    const match = accounts.find((a) => a.username.toLowerCase() === wanted);
    if (match) return match;
  }
  return accounts[0];
}

/** Required Unified Login permissions missing from a `/me/permissions` response. Pure. */
export function missingUnifiedPermissions(
  granted: readonly { permission: string; status: string }[],
): string[] {
  const ok = new Set(granted.filter((g) => g.status === "granted").map((g) => g.permission));
  return UNIFIED_PERMISSIONS.filter((p) => !ok.has(p));
}
