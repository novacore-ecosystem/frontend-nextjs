import { defineAppConfig } from "@novacore-ecosystem/frontend-foundation";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { createNovaMiddleware } from "../src/middleware";
import { createBackend } from "../src/server/backend";
import { createSessionCookies, type TokenSet } from "../src/server/cookies";
import { createHandler } from "../src/server/handler";
import { pickLocale } from "../src/server/locale";
import { createSealer } from "../src/server/seal";

const config = defineAppConfig({
    app: { name: "Test", id: "t" },
    api: { services: { accounts: "/api/accounts" } },
    auth: { publicPaths: ["/docs/*"] },
    i18n: { locales: ["vi", "en"], defaultLocale: "vi" },
    realtime: { enabled: true, hubs: { notifications: "http://hub" } },
});
const secret = "0123456789abcdef0123456789abcdef";
const cookies = createSessionCookies("t", createSealer(secret));

const inMinutes = (minutes: number) => Date.now() + minutes * 60_000;
const tokens = (name: string, accessMinutes = 15): TokenSet => ({
    access: { value: `access-${name}`, expiresAt: inMinutes(accessMinutes) },
    refresh: { value: `refresh-${name}`, expiresAt: inMinutes(60) },
});
const tokenBody = (name: string) => ({
    success: true,
    data: {
        accessToken: `access-${name}`,
        accessTokenExpiresAt: new Date(inMinutes(15)).toISOString(),
        refreshToken: `refresh-${name}`,
        refreshTokenExpiresAt: new Date(inMinutes(60)).toISOString(),
    },
});

async function cookieHeader(set: TokenSet) {
    const writes = await cookies.write(set);
    return writes
        .filter(x => x.maxAge > 0)
        .map(x => `${x.name}=${x.value}`)
        .join("; ");
}

type Upstream = (url: string, init: RequestInit) => Response;

function setup(upstream: Upstream) {
    const fetcher = vi.fn(async (url: string, init: RequestInit) =>
        upstream(url, init),
    );
    const options = {
        gatewayUrl: "http://gw",
        cookieSecret: secret,
        clientKey: "client-key",
        fetch: fetcher as unknown as typeof fetch,
    };
    const backend = createBackend(config, options);
    return {
        fetcher,
        options,
        handle: createHandler(config, options, backend, cookies),
    };
}

async function request(
    path: string,
    init: {
        method?: string;
        body?: unknown;
        session?: TokenSet;
        origin?: string | null;
    } = {},
) {
    const headers: Record<string, string> = { host: "app.test" };
    const origin = init.origin === undefined ? "http://app.test" : init.origin;
    if (origin) headers.origin = origin;
    if (init.session) headers.cookie = await cookieHeader(init.session);
    return new Request(`http://app.test/api/nova/${path}`, {
        method: init.method ?? "GET",
        headers,
        body: init.body ? JSON.stringify(init.body) : undefined,
    });
}

const authorizationOf = (init: RequestInit) =>
    (init.headers as Headers).get("authorization");

describe("session cookies", () => {
    it("round-trips a token set", async () => {
        const set = tokens("a");
        const writes = await cookies.write(set);
        const jar = new Map(writes.map(x => [x.name, x.value]));
        expect(await cookies.read(name => jar.get(name))).toEqual(set);
    });

    it("splits a large token across cookies under the browser limit", async () => {
        const set = tokens("a");
        set.access!.value = "x".repeat(6000);
        const writes = await cookies.write(set);
        const chunks = writes.filter(
            x => x.name.startsWith("t.at") && x.maxAge > 0,
        );
        expect(chunks.length).toBeGreaterThan(1);
        expect(Math.max(...chunks.map(x => x.value.length))).toBeLessThan(4000);

        const jar = new Map(writes.map(x => [x.name, x.value]));
        const read = await cookies.read(name => jar.get(name));
        expect(read.access?.value).toHaveLength(6000);
    });

    it("gives each cookie the lifetime of its token", async () => {
        const writes = await cookies.write(tokens("a"));
        const maxAgeOf = (name: string) =>
            writes.find(x => x.name === name)!.maxAge;
        expect(maxAgeOf("t.at")).toBeGreaterThan(14 * 60);
        expect(maxAgeOf("t.at")).toBeLessThanOrEqual(15 * 60);
        expect(maxAgeOf("t.rt")).toBeGreaterThan(59 * 60);
    });

    it("ignores a cookie made with another secret", async () => {
        const other = createSessionCookies("t", createSealer(`${secret}x`));
        const writes = await other.write(tokens("a"));
        const jar = new Map(writes.map(x => [x.name, x.value]));
        expect(await cookies.read(name => jar.get(name))).toEqual({});
    });

    it("refuses a short secret", () => {
        expect(() => createSealer("short")).toThrow(/32 characters/);
    });
});

describe("sign-in and sign-out", () => {
    it("stores the tokens in httpOnly cookies and keeps them out of the body", async () => {
        const { handle, fetcher } = setup(() => Response.json(tokenBody("a")));
        const response = await handle(
            await request("_auth/login", {
                method: "POST",
                body: { identifier: "tan", password: "pw" },
            }),
        );

        expect(await response.json()).toEqual({ success: true });
        const set = response.headers.getSetCookie().join("\n");
        expect(set).toContain("t.at=");
        expect(set).toContain("HttpOnly");
        expect(set).toContain("Secure");
        expect(set).not.toContain("access-a");
        expect(fetcher.mock.calls[0]![0]).toBe(
            "http://gw/api/accounts/auth/login",
        );
    });

    it("passes a rejected sign-in through with its code", async () => {
        const body = { success: false, messageCode: "SYS-0300" };
        const { handle } = setup(() => Response.json(body, { status: 401 }));
        const response = await handle(
            await request("_auth/login", { method: "POST", body: {} }),
        );
        expect(response.status).toBe(401);
        expect(await response.json()).toEqual(body);
        expect(response.headers.getSetCookie()).toEqual([]);
    });

    it("revokes the refresh token and clears the cookies", async () => {
        const { handle, fetcher } = setup(() =>
            Response.json({ success: true }),
        );
        const response = await handle(
            await request("_auth/logout", {
                method: "POST",
                session: tokens("out"),
            }),
        );
        expect(JSON.parse(fetcher.mock.calls[0]![1].body as string)).toEqual({
            refreshToken: "refresh-out",
        });
        expect(response.headers.getSetCookie().join()).toContain("Max-Age=0");
    });

    it("clears the cookies even when the backend is down", async () => {
        const { handle } = setup(() => {
            throw new Error("down");
        });
        const response = await handle(
            await request("_auth/logout", {
                method: "POST",
                session: tokens("down"),
            }),
        );
        expect(response.status).toBe(200);
        expect(response.headers.getSetCookie().join()).toContain("Max-Age=0");
    });
});

describe("proxy", () => {
    it("attaches the access token and the client key", async () => {
        const { handle, fetcher } = setup(() =>
            Response.json({ success: true }),
        );
        await handle(await request("accounts/me", { session: tokens("p") }));

        const [url, init] = fetcher.mock.calls[0]!;
        expect(url).toBe("http://gw/api/accounts/me");
        expect(authorizationOf(init)).toBe("Bearer access-p");
        expect((init.headers as Headers).get("x-tenant-client-key")).toBe(
            "client-key",
        );
        expect((init.headers as Headers).get("cookie")).toBeNull();
    });

    it.each([
        "accounts/auth/login",
        "accounts/auth/refresh",
        "accounts/Auth/Refresh",
        "accounts/auth/%72efresh",
        "accounts/internal/users",
        "accounts/a/%2e%2e/b%2fc",
        "unknown/me",
        "constructor/me",
    ])("refuses %s", async path => {
        const { handle, fetcher } = setup(() => Response.json(tokenBody("x")));
        const response = await handle(
            await request(path, { session: tokens("p") }),
        );
        expect(response.status).toBe(404);
        expect(fetcher).not.toHaveBeenCalled();
    });

    it.each([null, "http://evil.test"])(
        "refuses a mutation from origin %s",
        async origin => {
            const { handle, fetcher } = setup(() => Response.json({}));
            const response = await handle(
                await request("accounts/me/profile", {
                    method: "PUT",
                    body: {},
                    origin,
                }),
            );
            expect(response.status).toBe(403);
            expect(fetcher).not.toHaveBeenCalled();
        },
    );

    it("renews once on 401 and retries with the new token", async () => {
        const { handle, fetcher } = setup((url, init) => {
            if (url.endsWith("/auth/refresh"))
                return Response.json(tokenBody("new"));
            const ok = authorizationOf(init) === "Bearer access-new";
            return Response.json({}, { status: ok ? 200 : 401 });
        });
        const response = await handle(
            await request("accounts/me", { session: tokens("stale") }),
        );
        expect(response.status).toBe(200);
        expect(fetcher).toHaveBeenCalledTimes(3);
        expect(response.headers.getSetCookie().join()).toContain("t.rt=");
    });

    it("clears the session when the refresh token is rejected", async () => {
        const { handle } = setup(() => Response.json({}, { status: 401 }));
        const response = await handle(
            await request("accounts/me", { session: tokens("dead") }),
        );
        expect(response.status).toBe(401);
        expect(response.headers.getSetCookie().join()).toContain(
            "t.rt=; Max-Age=0",
        );
    });

    it("keeps the session when the refresh call fails with 5xx", async () => {
        const { handle } = setup(url =>
            Response.json(
                {},
                { status: url.endsWith("/auth/refresh") ? 503 : 401 },
            ),
        );
        const response = await handle(
            await request("accounts/me", { session: tokens("flaky") }),
        );
        expect(response.headers.getSetCookie()).toEqual([]);
    });

    it("uses one refresh call for concurrent requests", async () => {
        const { handle, fetcher } = setup(url =>
            url.endsWith("/auth/refresh")
                ? Response.json(tokenBody("shared"))
                : Response.json({}),
        );
        const session = tokens("race", -1);
        const requests = await Promise.all(
            [1, 2, 3].map(() => request("accounts/me", { session })),
        );
        await Promise.all(requests.map(handle));

        const refreshes = fetcher.mock.calls.filter(([url]) =>
            url.endsWith("/auth/refresh"),
        );
        expect(refreshes).toHaveLength(1);
    });

    it("drops the session after a password change", async () => {
        const { handle } = setup(() => Response.json({ success: true }));
        const response = await handle(
            await request("accounts/me/password", {
                method: "PUT",
                body: {},
                session: tokens("pw"),
            }),
        );
        expect(response.headers.getSetCookie().join()).toContain(
            "t.rt=; Max-Age=0",
        );
    });

    it("hands out the access token only on the realtime route", async () => {
        const { handle } = setup(() => Response.json({}));
        const response = await handle(
            await request("_realtime/token", {
                method: "POST",
                session: tokens("hub"),
            }),
        );
        expect(await response.json()).toEqual({ token: "access-hub" });
        expect(response.headers.get("cache-control")).toBe("no-store");
    });
});

describe("middleware", () => {
    const run = async (
        path: string,
        session?: TokenSet,
        upstream: Upstream = () => Response.json(tokenBody("mw")),
    ) => {
        const { options, fetcher } = setup(upstream);
        const middleware = createNovaMiddleware(config, options);
        const headers: Record<string, string> = session
            ? { cookie: await cookieHeader(session) }
            : {};
        const response = await middleware(
            new NextRequest(`http://app.test${path}`, { headers }),
        );
        return { response, fetcher };
    };

    it("sends a guest to the login page with the way back", async () => {
        const { response } = await run("/orders?page=2");
        expect(response.headers.get("location")).toBe(
            "http://app.test/login?next=%2Forders%3Fpage%3D2",
        );
    });

    it.each(["/login", "/docs", "/docs/intro"])(
        "lets a guest see %s",
        async path => {
            const { response } = await run(path);
            expect(response.headers.get("location")).toBeNull();
        },
    );

    it("does not call the backend while the access token is fresh", async () => {
        const { fetcher } = await run("/orders", tokens("fresh"));
        expect(fetcher).not.toHaveBeenCalled();
    });

    it("renews a token that is about to expire before the page renders", async () => {
        const { response, fetcher } = await run("/orders", tokens("old", 0.5));
        expect(fetcher).toHaveBeenCalledTimes(1);
        expect(response.cookies.get("t.at")?.httpOnly).toBe(true);
        expect(response.headers.get("x-middleware-request-cookie")).toContain(
            "t.at=",
        );
    });

    it("clears the session and redirects when the refresh token is rejected", async () => {
        const { response } = await run("/orders", tokens("gone", -1), () =>
            Response.json({}, { status: 401 }),
        );
        expect(response.headers.get("location")).toContain("/login");
        expect(response.cookies.get("t.rt")?.value).toBe("");
    });

    it("keeps the visitor signed in while the backend is unreachable", async () => {
        const { response } = await run("/orders", tokens("net", -1), () => {
            throw new Error("down");
        });
        expect(response.headers.get("location")).toBeNull();
    });
});

describe("pickLocale", () => {
    it.each([
        ["en", null, "en"],
        ["fr", "en-US,en;q=0.9", "en"],
        [undefined, "vi-VN,vi;q=0.9,en;q=0.8", "vi"],
        [undefined, "de-DE", "vi"],
        [undefined, null, "vi"],
    ])("saved %s, header %s -> %s", (saved, header, expected) => {
        expect(pickLocale(config, saved, header)).toBe(expected);
    });
});
