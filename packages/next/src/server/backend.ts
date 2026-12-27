import type { TokenSet } from "./cookies";

export interface NovaServerOptions {
    /** Absolute origin of the API gateway */
    gatewayUrl: string;
    /** Secret that encrypts session cookies, 32 characters or more */
    cookieSecret: string;
    /** Public key identifying the app client to the backend */
    clientKey?: string;
    /** Marks session cookies `Secure`, turn off only for http development */
    secureCookies?: boolean;
    /** Path the route handler is mounted at */
    basePath?: string;
    /** Fetch implementation */
    fetch?: typeof fetch;
}

/** The parts of the app config the backend calls read */
export interface BackendConfig {
    api: { services: Record<string, string>; timeoutMs: number };
    auth: { service: string };
}

export type BackendOptions = Pick<
    NovaServerOptions,
    "gatewayUrl" | "clientKey" | "fetch"
> & {
    /** Request headers passed on to the auth service */
    forwardedHeaders?: string[];
};

export type SignedInTokens = TokenSet & Required<Pick<TokenSet, "access">>;

export type RefreshResult =
    | { kind: "ok"; tokens: SignedInTokens }
    | { kind: "rejected" }
    | { kind: "unavailable" };

function readToken(value: unknown, expires: unknown) {
    const expiresAt = typeof expires === "string" ? Date.parse(expires) : NaN;
    if (typeof value !== "string" || Number.isNaN(expiresAt)) return undefined;
    return { value, expiresAt };
}

/**
 * Turns a sign-in or refresh payload into a token set, null when it holds no usable token
 */
export function parseTokens(data: unknown): SignedInTokens | null {
    if (typeof data !== "object" || data === null) return null;
    const body = data as Record<string, unknown>;

    const access = readToken(
        body.accessToken,
        body.accessTokenExpiresAt ?? body.expiresAt);
    if (!access) return null;

    return {
        access,
        refresh: readToken(body.refreshToken, body.refreshTokenExpiresAt),
    };
}

export interface Backend {
    /** Absolute URL of a path on a configured service */
    urlOf(service: string, path: string): string;
    /** Posts JSON to the auth service */
    postAuth(
        path: string,
        body: unknown,
        source?: Headers): Promise<Response>;
    /** Exchanges a refresh token for a new token set */
    refresh(refreshToken: string, source?: Headers): Promise<RefreshResult>;
}

const REUSE_WINDOW_MS = 10_000;
const FORWARDED_HEADERS = ["user-agent", "x-forwarded-for", "accept-language"];

/**
 * Creates the server-to-gateway calls of one app
 *
 * @remarks
 * Refresh tokens are single use, so concurrent refreshes of one token share a request and its result is kept briefly for requests still carrying the old cookie.
 */
export function createBackend(
    config: BackendConfig,
    options: BackendOptions): Backend {
    const fetcher = options.fetch ?? fetch;
    const origin = options.gatewayUrl.replace(/\/+$/, "");
    const running = new Map<string, Promise<RefreshResult>>();

    const urlOf = (service: string, path: string) =>
        `${origin}${config.api.services[service]}${path}`;

    const postAuth = async (
        path: string,
        body: unknown,
        source?: Headers) => {
        const headers: Record<string, string> = {
            "content-type": "application/json",
        };
        if (options.clientKey)
            headers["x-tenant-client-key"] = options.clientKey;
        for (const name of options.forwardedHeaders ?? FORWARDED_HEADERS) {
            const value = source?.get(name);
            if (value) headers[name] = value;
        }

        return await fetcher(
            urlOf(config.auth.service, path),
            {
                method: "POST",
                headers,
                body: JSON.stringify(body),
                cache: "no-store",
                signal: AbortSignal.timeout(config.api.timeoutMs),
            });
    };

    const exchange = async (
        refreshToken: string,
        source?: Headers): Promise<RefreshResult> => {
        try {
            const response = await postAuth(
                "/auth/refresh",
                { refreshToken },
                source);
            if (response.status === 400 || response.status === 401)
                return { kind: "rejected" };
            if (!response.ok) return { kind: "unavailable" };

            const body = (await response.json()) as { data?: unknown };
            const tokens = parseTokens(body.data);
            return tokens ? { kind: "ok", tokens } : { kind: "unavailable" };
        } catch {
            return { kind: "unavailable" };
        }
    };

    const refresh = async (refreshToken: string, source?: Headers) => {
        const existing = running.get(refreshToken);
        if (existing) return await existing;

        const started = exchange(refreshToken, source);
        running.set(refreshToken, started);
        const result = await started;
        if (result.kind === "unavailable") {
            running.delete(refreshToken);
            return result;
        }

        const timer = setTimeout(
            () => running.delete(refreshToken),
            REUSE_WINDOW_MS);
        (timer as { unref?: () => void }).unref?.();
        return result;
    };

    return { urlOf, postAuth, refresh };
}
