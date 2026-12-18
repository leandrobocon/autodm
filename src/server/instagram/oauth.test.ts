import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const mocks = vi.hoisted(() => ({
  upsertAccount: vi.fn(),
  logWarn: vi.fn(),
  logInfo: vi.fn(),
}));

vi.mock("@/env", () => ({ appUrl: () => "https://autodm.example.com" }));
vi.mock("@/server/crypto", () => ({
  deriveKey: () => Buffer.alloc(32),
  randomToken: () => "state",
  safeEqual: (a: string, b: string) => a === b,
}));
vi.mock("@/server/log", () => ({
  logger: () => ({ info: mocks.logInfo, warn: mocks.logWarn, error: vi.fn(), debug: vi.fn() }),
}));
vi.mock("@/server/settings", () => ({
  getSettings: async () => ({
    "meta.appId": "123456789",
    "meta.appSecret": "app-secret",
    "meta.authMode": "unified_login",
    "meta.configId": "987654321",
    "meta.igUsername": "gitrepo.br",
  }),
  setSetting: async () => {},
}));
vi.mock("./account", () => ({
  tokenResponseSchema: z.object({
    access_token: z.string().min(1),
    token_type: z.string().optional(),
    expires_in: z.number().optional(),
  }),
  upsertAccount: mocks.upsertAccount,
}));

import { completeOAuth, OAuthFlowError } from "./oauth";

type FetchFn = (url: URL, init: RequestInit) => Promise<Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const graphError = (code = 100) =>
  json(
    {
      error: {
        message: "(#100) Unsupported get request",
        type: "GraphMethodException",
        code,
        error_subcode: 33,
        fbtrace_id: "Trace123",
      },
    },
    400,
  );

interface Scenario {
  permissions?: () => Response;
  identity?: () => Response;
  assigned?: () => Response;
  profile?: () => Response;
}

/** Routes the Unified Login callback's Graph calls by pathname; records every URL hit. */
function stubGraph(scenario: Scenario = {}): URL[] {
  const urls: URL[] = [];
  const fetchMock = vi.fn<FetchFn>(async (url) => {
    urls.push(url);
    switch (url.pathname) {
      case "/v27.0/oauth/access_token":
        return json({ access_token: "BISU_TOKEN", token_type: "bearer" });
      case "/v27.0/me/permissions":
        return (
          scenario.permissions?.() ??
          json({
            data: [
              { permission: "instagram_basic", status: "granted" },
              { permission: "instagram_manage_comments", status: "granted" },
              { permission: "instagram_manage_messages", status: "granted" },
            ],
          })
        );
      case "/v27.0/me":
        return scenario.identity?.() ?? json({ id: "999", client_business_id: "555" });
      case "/v27.0/me/assigned_instagram_accounts":
        return (
          scenario.assigned?.() ??
          json({
            data: [
              { id: "111", username: "other.brand" },
              { id: "17841400008460056", username: "gitrepo.br" },
            ],
          })
        );
      case "/v27.0/17841400008460056":
        return (
          scenario.profile?.() ??
          json({
            username: "gitrepo.br",
            name: "GitRepo.Br",
            profile_picture_url: "https://cdn.example.com/a.jpg",
          })
        );
      case "/v27.0/17841400008460056/subscribed_apps":
        return json({ success: true, data: [{ subscribed_fields: ["comments", "messaging_postbacks"] }] });
      default:
        return graphError(803);
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  return urls;
}

beforeEach(() => {
  mocks.upsertAccount.mockReset();
  mocks.logWarn.mockReset();
  mocks.logInfo.mockReset();
  mocks.upsertAccount.mockImplementation(async (input: { igUserId: string; username: string }) => ({
    igUserId: input.igUserId,
    username: input.username,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("completeOAuth (Unified Login)", () => {
  it("connects on graph.facebook.com v27.0 with minimal assigned fields and merges the profile", async () => {
    const urls = stubGraph();
    const { account, subscribed } = await completeOAuth("code-1");

    expect(account.username).toBe("gitrepo.br");
    expect(subscribed).toBe(true);
    expect(mocks.upsertAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        igUserId: "17841400008460056",
        authMode: "unified_login",
        username: "gitrepo.br",
        name: "GitRepo.Br",
        profilePictureUrl: "https://cdn.example.com/a.jpg",
        accessToken: "BISU_TOKEN",
        expiresInSeconds: null,
      }),
    );
    // Every call is Unified Login: facebook host, v27.0 (legacy Instagram Login stays v25.0).
    for (const url of urls) {
      expect(url.origin).toBe("https://graph.facebook.com");
      expect(url.pathname.startsWith("/v27.0/")).toBe(true);
    }
    const assigned = urls.find((u) => u.pathname.endsWith("/assigned_instagram_accounts"))!;
    expect(assigned.searchParams.get("fields")).toBe("id,username");
  });

  it("does not block when /me/permissions, /me and the profile fetch all fail (BISU token)", async () => {
    stubGraph({
      permissions: () => graphError(),
      identity: () => graphError(),
      profile: () => graphError(),
    });
    const { account } = await completeOAuth("code-1");

    expect(account.username).toBe("gitrepo.br");
    expect(mocks.upsertAccount).toHaveBeenCalledWith(
      expect.objectContaining({ username: "gitrepo.br", name: null, profilePictureUrl: null }),
    );
    const stages = mocks.logWarn.mock.calls
      .filter(([event]) => event === "oauth.unified_step_failed")
      .map(([, fields]) => (fields as { stage: string }).stage);
    expect(stages).toEqual(["permissions", "identity", "profile"]);
    // Safe diagnostics: Graph code/trace present, token and app secret absent.
    const logged = JSON.stringify(mocks.logWarn.mock.calls);
    expect(logged).toContain("code=100");
    expect(logged).toContain("trace=Trace123");
    expect(logged).not.toContain("BISU_TOKEN");
    expect(logged).not.toContain("app-secret");
  });

  it("does not block when /me/permissions answers with an empty list", async () => {
    stubGraph({ permissions: () => json({ data: [] }) });
    await expect(completeOAuth("code-1")).resolves.toMatchObject({ subscribed: true });
  });

  it("still fails with missing_permissions when the answer lists a declined permission", async () => {
    stubGraph({
      permissions: () =>
        json({
          data: [
            { permission: "instagram_basic", status: "granted" },
            { permission: "instagram_manage_comments", status: "declined" },
            { permission: "instagram_manage_messages", status: "granted" },
          ],
        }),
    });
    const err = await completeOAuth("code-1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OAuthFlowError);
    expect((err as OAuthFlowError).code).toBe("missing_permissions");
    expect(mocks.upsertAccount).not.toHaveBeenCalled();
  });

  it("fails with profile_fetch_failed only when the assigned-accounts lookup itself fails", async () => {
    stubGraph({ assigned: () => graphError(190) });
    const err = await completeOAuth("code-1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OAuthFlowError);
    expect((err as OAuthFlowError).code).toBe("profile_fetch_failed");
    expect(mocks.upsertAccount).not.toHaveBeenCalled();
    const stages = mocks.logWarn.mock.calls
      .filter(([event]) => event === "oauth.unified_step_failed")
      .map(([, fields]) => (fields as { stage: string }).stage);
    expect(stages).toEqual(["assigned_instagram_accounts"]);
  });
});
