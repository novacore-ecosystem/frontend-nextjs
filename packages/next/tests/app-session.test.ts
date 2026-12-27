import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { createAppSession } from "../src/session";

const inMinutes = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toISOString();
const tokenBody = (name: string) => ({
  accessToken: `access-${name}`,
  accessTokenExpiresAt: inMinutes(15),
  refreshToken: `refresh-${name}`,
  refreshTokenExpiresAt: inMinutes(60),
});

function setup(status = 200) {
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({ data: tokenBody("new") }, { status }));
  const session = createAppSession({
    gatewayUrl: "http://gw",
    authPath: "/api/accounts",
    sessionCookie: "App",
    refreshCookie: "AppRefresh",
    mirrorCookie: "AccessToken",
    clientKey: "key",
    tenantKeyCookie: "AppTenant",
    fetch: fetcher as unknown as typeof fetch,
  });
  return { fetcher, session };
}

const reader = (values: Record<string, string>) => (name: string) =>
  values[name];

describe("createAppSession", () => {
  it("writes the access, mirror and refresh cookies on sign-in", () => {
    const cookies = setup().session.signIn(tokenBody("a"));

    expect(cookies?.map(x => x.split("=")[0]))
      .toEqual(["App", "AccessToken", "AppRefresh"]);
  });

  it("keeps the picked tenant key as long as the refresh token", () => {
    const cookies = setup().session.signIn(tokenBody("a"), "picked") ?? [];

    const expires = (cookie?: string) => cookie?.split("Expires=")[1];
    expect(cookies[3]).toContain("AppTenant=picked");
    expect(expires(cookies[3])).toBe(expires(cookies[2]));
  });

  it("uses a live access token without calling the backend", async () => {
    const { fetcher, session } = setup();

    const resolved = await session.resolve(
      reader({ App: "access-a" }),
      new Headers());

    expect(resolved.accessToken).toBe("access-a");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("renews with the client key once the access cookie is gone", async () => {
    const { fetcher, session } = setup();

    const resolved = await session.resolve(
      reader({ AppRefresh: "refresh-a" }),
      new Headers());

    expect(resolved.accessToken).toBe("access-new");
    expect(resolved.cookies).toHaveLength(3);
    const headers = fetcher.mock.calls[0]?.[1].headers;
    expect(headers).toMatchObject({ "x-tenant-client-key": "key" });
  });

  it("retries a 401 with the renewed token", async () => {
    const send = vi.fn(async (token?: string) =>
      new Response(null, { status: token === "access-new" ? 200 : 401 }));

    const response = await setup().session.run(
      reader({ App: "stale", AppRefresh: "refresh-a" }),
      new Headers(),
      send);

    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toHaveLength(3);
  });

  it("keeps the cookies when an api refresh is rejected", async () => {
    const response = await setup(401).session.run(
      reader({ AppRefresh: "refresh-a" }),
      new Headers(),
      async () => new Response(null, { status: 401 }));

    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("clears the cookies when a page refresh is rejected", async () => {
    const request = new NextRequest("http://app/page", {
      headers: { cookie: "AppRefresh=refresh-a" },
    });

    const response = await setup(401).session.middleware(
      request,
      () => NextResponse.next());

    expect(response.headers.getSetCookie()).toHaveLength(4);
    expect(request.cookies.get("AppRefresh")).toBeUndefined();
  });

  it("adds cookies to a read only fetch response", async () => {
    const fetched = await fetch("data:text/plain,ok");

    const response = await setup().session.run(
      reader({ AppRefresh: "refresh-a" }),
      new Headers(),
      async () => fetched);

    expect(response.headers.getSetCookie()).toHaveLength(3);
    expect(await response.text()).toBe("ok");
  });

  it("revokes the refresh token on sign-out", async () => {
    const { fetcher, session } = setup();

    await session.signOut(reader({ AppRefresh: "refresh-a" }), new Headers());

    expect(fetcher.mock.calls[0]?.[0])
      .toBe("http://gw/api/accounts/auth/logout");
  });
});
