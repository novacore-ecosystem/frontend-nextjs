import type { AppConfig } from "@novacore-ecosystem/frontend-foundation";
import { NextResponse, type NextRequest } from "next/server";
import { createBackend, type NovaServerOptions } from "../server/backend";
import { createSessionCookies, type CookieWrite } from "../server/cookies";
import { createSealer } from "../server/seal";

const RENEW_BEFORE_MS = 60_000;

function matchesPath(pathname: string, pattern: string): boolean {
    if (!pattern.endsWith("/*")) return pathname === pattern;
    const base = pattern.slice(0, -2);
    return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * Creates the middleware that renews the session before a page renders and keeps guests out
 *
 * @remarks
 * Renewal happens here because server components cannot set cookies.
 */
export function createNovaMiddleware(
    config: AppConfig,
    options: NovaServerOptions): (request: NextRequest) => Promise<NextResponse> {
    const backend = createBackend(config, options);
    const session = createSessionCookies(
        config.app.id,
        createSealer(options.cookieSecret));
    const secure = options.secureCookies ?? true;
    const basePath = options.basePath ?? "/api/nova";

    const isSkipped = (pathname: string) =>
        !config.auth.enabled ||
        pathname.startsWith(`${basePath}/`) ||
        pathname.startsWith("/_next/") ||
        /\.[a-z0-9]+$/i.test(pathname);

    const renew = async (request: NextRequest) => {
        const tokens = await session.read(
            name => request.cookies.get(name)?.value,
        );
        const hasSession = Boolean(tokens.access ?? tokens.refresh);
        const isStale =
            !tokens.access ||
            tokens.access.expiresAt - Date.now() < RENEW_BEFORE_MS;
        if (!tokens.refresh || !isStale) return { hasSession, writes: [] };

        const result = await backend.refresh(
            tokens.refresh.value,
            request.headers);
        if (result.kind === "ok")
            return { hasSession, writes: await session.write(result.tokens) };
        if (result.kind === "rejected")
            return { hasSession: false, writes: session.clear() };
        return { hasSession, writes: [] };
    };

    const respond = (request: NextRequest, hasSession: boolean) => {
        const { pathname, search } = request.nextUrl;
        const isOpen = [config.auth.loginPath, ...config.auth.publicPaths].some(
            pattern => matchesPath(pathname, pattern),
        );
        if (hasSession || isOpen)
            return NextResponse.next({ request: { headers: request.headers } });

        const url = request.nextUrl.clone();
        url.pathname = config.auth.loginPath;
        url.search = "";
        url.searchParams.set("next", `${pathname}${search}`);
        return NextResponse.redirect(url);
    };

    const applyToRequest = (request: NextRequest, writes: CookieWrite[]) => {
        for (const { name, value, maxAge } of writes) {
            if (maxAge === 0) request.cookies.delete(name);
            else request.cookies.set(name, value);
        }
    };

    return async request => {
        if (isSkipped(request.nextUrl.pathname)) return NextResponse.next();

        const { hasSession, writes } = await renew(request);
        // The render behind this middleware must see the renewed cookies
        applyToRequest(request, writes);

        const response = respond(request, hasSession);
        for (const { name, value, maxAge } of writes)
            response.cookies.set(
                name,
                value,
                {
                    maxAge,
                    httpOnly: true,
                    secure,
                    sameSite: "lax",
                    path: "/",
                });
        return response;
    };
}
