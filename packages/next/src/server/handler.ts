import type { AppConfig } from "@novacore-ecosystem/frontend-foundation";
import { parseTokens, type Backend, type NovaServerOptions } from "./backend";
import type { CookieWrite, SessionCookies, TokenSet } from "./cookies";

const FORWARDED_REQUEST_HEADERS = [
    "accept",
    "accept-language",
    "content-type",
    "idempotency-key",
    "if-match",
    "if-none-match",
    "user-agent",
    "x-correlation-id",
];
const FORWARDED_RESPONSE_HEADERS = [
    "cache-control",
    "content-disposition",
    "content-type",
    "etag",
    "retry-after",
    "x-correlation-id",
];
const TOKEN_PATHS = ["/auth/login", "/auth/refresh", "/auth/logout"];

function readCookie(header: string | null, name: string): string | undefined {
    const pairs = header?.split(";") ?? [];
    for (const pair of pairs) {
        const index = pair.indexOf("=");
        if (index > 0 && pair.slice(0, index).trim() === name)
            return pair.slice(index + 1).trim();
    }
    return undefined;
}

function json(status: number, body: unknown): Response {
    return Response.json(body, { status });
}

function fail(
    status: number,
    messageCode: string,
    message: string): Response {
    return json(status, { success: false, message, messageCode });
}

function isSameOrigin(request: Request): boolean {
    const origin = request.headers.get("origin");
    if (!origin) return false;

    const host =
        request.headers.get("x-forwarded-host") ??
        request.headers.get("host") ??
        new URL(request.url).host;
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

function isSafeSegment(segment: string): boolean {
    try {
        const decoded = decodeURIComponent(segment);
        return decoded !== "" && !/^\.+$|[/\\%]/.test(decoded);
    } catch {
        return false;
    }
}

interface Target {
    service: string;
    path: string;
}

/**
 * Splits the part after the base path into a service and a safe upstream path
 */
function parseTarget(rest: string, config: AppConfig): Target | null {
    const [service = "", ...segments] = rest.split("/");
    if (!Object.hasOwn(config.api.services, service)) return null;
    if (segments.length === 0 || !segments.every(isSafeSegment)) return null;

    const decoded = segments.map(x => decodeURIComponent(x));
    const lower = `/${decoded.join("/")}`.toLowerCase();
    const isBlocked =
        TOKEN_PATHS.includes(lower) ||
        lower === "/internal" ||
        lower.startsWith("/internal/");
    if (isBlocked) return null;

    return { service, path: `/${segments.join("/")}` };
}

/**
 * Creates the route handler that owns sign-in, sign-out and the API proxy
 *
 * @remarks
 * Tokens are attached and renewed here and never appear in a response body, except on the realtime token route.
 */
export function createHandler(
    config: AppConfig,
    options: NovaServerOptions,
    backend: Backend,
    cookies: SessionCookies): (request: Request) => Promise<Response> {
    const fetcher = options.fetch ?? fetch;
    const basePath = options.basePath ?? "/api/nova";
    const secure = options.secureCookies ?? true;
    const flags = `Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;

    const withCookies = (response: Response, writes: CookieWrite[]) => {
        for (const { name, value, maxAge } of writes)
            response.headers.append(
                "set-cookie",
                `${name}=${value}; Max-Age=${maxAge}; ${flags}`);
        return response;
    };

    const readTokens = async (request: Request) => {
        const header = request.headers.get("cookie");
        return await cookies.read(name => readCookie(header, name));
    };

    const login = async (request: Request) => {
        const credentials: unknown = await request.json().catch(() => null);

        let response: Response;
        try {
            response = await backend.postAuth(
                "/auth/login",
                credentials,
                request.headers);
        } catch {
            return fail(
                503,
                "SYS-0009",
                "Service is unavailable");
        }

        const body = (await response.json().catch(() => null)) as {
            data?: unknown;
        } | null;
        if (!response.ok)
            return json(
                response.status,
                body ?? { success: false, message: response.statusText });

        const tokens = parseTokens(body?.data);
        if (!tokens)
            return fail(
                502,
                "SYS-0011",
                "Sign-in answered without a token");

        const writes = await cookies.write(tokens);
        return withCookies(json(200, { success: true }), writes);
    };

    const logout = async (request: Request) => {
        const { refresh } = await readTokens(request);
        if (refresh)
            await backend
                .postAuth(
                    "/auth/logout",
                    { refreshToken: refresh.value },
                    request.headers)
                .catch(() => undefined);
        return withCookies(json(200, { success: true }), cookies.clear());
    };

    /**
     * Runs a call with a valid access token, renewing the session once when needed
     */
    const withSession = async (
        request: Request,
        call: (accessToken?: string) => Promise<Response>) => {
        let tokens: TokenSet = await readTokens(request);
        let writes: CookieWrite[] = [];

        const renew = async () => {
            if (!tokens.refresh) return false;

            const result = await backend.refresh(
                tokens.refresh.value,
                request.headers);
            if (result.kind === "rejected") writes = cookies.clear();
            if (result.kind !== "ok") return false;

            tokens = result.tokens;
            writes = await cookies.write(tokens);
            return true;
        };

        if (!tokens.access) await renew();
        let response = await call(tokens.access?.value);
        const canRetry = response.status === 401 && writes.length === 0;
        if (canRetry && (await renew()))
            response = await call(tokens.access?.value);

        return withCookies(response, writes);
    };

    const forward = async (
        request: Request,
        url: string,
        body: ArrayBuffer | undefined,
        accessToken?: string) => {
        const headers = new Headers();
        for (const name of FORWARDED_REQUEST_HEADERS) {
            const value = request.headers.get(name);
            if (value) headers.set(name, value);
        }
        if (options.clientKey)
            headers.set("x-tenant-client-key", options.clientKey);
        if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);

        let upstream: Response;
        try {
            upstream = await fetcher(
                url,
                {
                    method: request.method,
                    headers,
                    body,
                    cache: "no-store",
                    redirect: "manual",
                    signal: AbortSignal.timeout(config.api.timeoutMs),
                });
        } catch {
            return fail(
                503,
                "SYS-0009",
                "Service is unavailable");
        }

        const responseHeaders = new Headers();
        for (const name of FORWARDED_RESPONSE_HEADERS) {
            const value = upstream.headers.get(name);
            if (value) responseHeaders.set(name, value);
        }
        const isEmpty = [204, 304].includes(upstream.status);
        const content = isEmpty ? null : upstream.body;
        const init = { status: upstream.status, headers: responseHeaders };
        return new Response(content, init);
    };

    const proxy = async (request: Request, target: Target) => {
        const hasBody = !["GET", "HEAD"].includes(request.method);
        const body = hasBody ? await request.arrayBuffer() : undefined;
        const { search } = new URL(request.url);
        const url = `${backend.urlOf(target.service, target.path)}${search}`;

        const response = await withSession(
            request,
            accessToken =>
                forward(request, url, body, accessToken));
        const endsSessions =
            response.ok &&
            request.method === "PUT" &&
            target.service === config.auth.service &&
            target.path.toLowerCase() === "/me/password";
        return endsSessions ? withCookies(response, cookies.clear()) : response;
    };

    const realtimeToken = async (request: Request) => {
        let token: string | undefined;
        const session = await withSession(
            request,
            async accessToken => {
                token = accessToken;
                return new Response(null);
            });

        const result = token
            ? json(200, { token })
            : fail(401, "SYS-0304", "Unauthorized access");
        for (const cookie of session.headers.getSetCookie())
            result.headers.append("set-cookie", cookie);
        result.headers.set("cache-control", "no-store");
        return result;
    };

    return async request => {
        const { pathname } = new URL(request.url);
        if (!pathname.startsWith(`${basePath}/`))
            return fail(404, "SYS-0201", "Not found");

        const isRead = ["GET", "HEAD"].includes(request.method);
        if (!isRead && !isSameOrigin(request))
            return fail(
                403,
                "SYS-0305",
                "Cross-origin request refused");

        const rest = pathname.slice(basePath.length + 1);
        if (request.method === "POST") {
            const { auth, realtime } = config;
            if (auth.enabled && rest === "_auth/login")
                return await login(request);
            if (auth.enabled && rest === "_auth/logout")
                return await logout(request);
            if (realtime.enabled && rest === "_realtime/token")
                return await realtimeToken(request);
        }

        const target = parseTarget(rest, config);
        if (!target) return fail(404, "SYS-0201", "Not found");
        return await proxy(request, target);
    };
}
