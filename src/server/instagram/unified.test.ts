import { describe, expect, it } from "vitest";
import { buildUnifiedAuthorizeUrl, missingUnifiedPermissions, pickAssignedAccount } from "./unified";

describe("buildUnifiedAuthorizeUrl", () => {
  it("builds the Facebook Login for Business dialog URL with config_id and no scope", () => {
    const url = new URL(
      buildUnifiedAuthorizeUrl({
        appId: "123456789",
        configId: "987654321",
        redirectUri: "https://example.com/api/instagram/oauth/callback",
        state: "state-1",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://www.facebook.com/dialog/oauth");
    expect(url.searchParams.get("client_id")).toBe("123456789");
    expect(url.searchParams.get("config_id")).toBe("987654321");
    expect(url.searchParams.get("redirect_uri")).toBe("https://example.com/api/instagram/oauth/callback");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("state")).toBe("state-1");
    expect(url.searchParams.get("override_default_response_type")).toBe("true");
    expect(url.searchParams.has("scope")).toBe(false);
  });
});

describe("pickAssignedAccount", () => {
  const accounts = [
    { id: "1", username: "other.brand" },
    { id: "2", username: "gitrepo.br" },
  ];

  it("picks the first shared account by default", () => {
    expect(pickAssignedAccount(accounts)?.id).toBe("1");
  });

  it("prefers the configured username, ignoring case and a leading @", () => {
    expect(pickAssignedAccount(accounts, "@GitRepo.BR")?.id).toBe("2");
  });

  it("falls back to the first account when the preferred one was not shared", () => {
    expect(pickAssignedAccount(accounts, "missing")?.id).toBe("1");
  });

  it("returns undefined when nothing was shared", () => {
    expect(pickAssignedAccount([])).toBeUndefined();
  });
});

describe("missingUnifiedPermissions", () => {
  it("is empty when all required permissions are granted", () => {
    expect(
      missingUnifiedPermissions([
        { permission: "instagram_basic", status: "granted" },
        { permission: "instagram_manage_comments", status: "granted" },
        { permission: "instagram_manage_messages", status: "granted" },
        { permission: "ads_read", status: "declined" },
      ]),
    ).toEqual([]);
  });

  it("lists declined or absent required permissions", () => {
    expect(
      missingUnifiedPermissions([
        { permission: "instagram_basic", status: "granted" },
        { permission: "instagram_manage_messages", status: "declined" },
      ]),
    ).toEqual(["instagram_manage_comments", "instagram_manage_messages"]);
  });
});
