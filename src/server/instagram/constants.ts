import "server-only";

/**
 * Instagram API with Instagram Login endpoints.
 *
 * Graph API version: v25.0 was released 2026-02-18 (v26.0 on 2026-07-29). We pin to v25.0,
 * a version with a long support window that every endpoint used here supports. Bump deliberately
 * after reading https://developers.facebook.com/docs/graph-api/changelog/versions
 */
export const GRAPH_API_VERSION = "v25.0";
export const GRAPH_HOST = "https://graph.instagram.com";
export const GRAPH_BASE_URL = `${GRAPH_HOST}/${GRAPH_API_VERSION}`;

/**
 * How the connected account authenticated.
 * - `instagram_login`: legacy "Instagram API with Instagram Login" (graph.instagram.com,
 *   instagram_business_* permissions, 60-day token). Meta no longer offers this setup to new apps,
 *   but existing integrations keep working.
 * - `unified_login`: "Instagram API with Unified Login" — Facebook Login for Business with a
 *   dashboard configuration (`config_id`), graph.facebook.com, instagram_* permissions and a
 *   business-integration system-user token that need not expire. The only setup new apps get.
 */
export type AuthMode = "instagram_login" | "unified_login";

/**
 * Unified Login Graph version, pinned separately from the legacy Instagram Login version above:
 * Meta's current Unified Login docs use v27.0 in their examples (token exchange,
 * `assigned_instagram_accounts`, messaging), while the legacy flow stays on the version it was
 * built and tested against. Every Unified Login call (authorize token exchange, account lookup,
 * messaging, comments, follow gate, webhook subscribe) goes through this base URL.
 */
export const FB_GRAPH_API_VERSION = "v27.0";
/** Unified Login data/messaging host. */
export const FB_GRAPH_HOST = "https://graph.facebook.com";
export const FB_GRAPH_BASE_URL = `${FB_GRAPH_HOST}/${FB_GRAPH_API_VERSION}`;

/** Versioned Graph base URL for an auth mode. */
export function graphBaseUrl(authMode: AuthMode = "instagram_login"): string {
  return authMode === "unified_login" ? FB_GRAPH_BASE_URL : GRAPH_BASE_URL;
}

/** Facebook Login for Business dialog (Unified Login authorization). */
export const FB_AUTHORIZE_URL = "https://www.facebook.com/dialog/oauth";
/** Unified Login code -> system-user token exchange (GET). */
export const FB_TOKEN_URL = `${FB_GRAPH_BASE_URL}/oauth/access_token`;

/** Permissions the Unified Login configuration must carry (no `scope` is sent in the dialog). */
export const UNIFIED_PERMISSIONS = [
  "instagram_basic",
  "instagram_manage_comments",
  "instagram_manage_messages",
] as const;

/** Authorization dialog (user-facing). */
export const IG_AUTHORIZE_URL = "https://www.instagram.com/oauth/authorize";
/** Code -> short-lived token exchange (note: api.instagram.com, not graph). */
export const IG_SHORT_TOKEN_URL = "https://api.instagram.com/oauth/access_token";
/** Short-lived -> long-lived (60 days) exchange. Unversioned per Meta docs. */
export const IG_LONG_TOKEN_URL = `${GRAPH_HOST}/access_token`;
/** Long-lived token refresh (token must be >= 24h old and not expired). */
export const IG_REFRESH_TOKEN_URL = `${GRAPH_HOST}/refresh_access_token`;

export const IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
] as const;

/** Meta limit for Private Reply / DM text. */
export const DM_MAX_CHARS = 1000;
/** Button template `text` limit (Messenger Platform templates). */
export const BUTTON_TEMPLATE_TEXT_MAX = 640;
/** Button title limit. */
export const BUTTON_TITLE_MAX = 20;
/** Instagram caption/comment limit. */
export const COMMENT_MAX_CHARS = 2200;
