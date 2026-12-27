import { NextResponse, type NextRequest } from "next/server";
import { createBackend, parseTokens } from "../server/backend";
import type { SignedInTokens } from "../server/backend";

export interface AppSessionOptions {
  /** Absolute origin of the API gateway */
  gatewayUrl: string;
  /** Gateway path of the auth service */
  authPath: string;
  /** Cookie holding the access token */
  sessionCookie: string;
  /** Cookie holding the refresh token */
  refreshCookie: string;
  /** Extra copy of the access token for browser realtime connections */
  mirrorCookie?: string;
  /** Client key of the app, used when the request carries none */
  clientKey?: string;
  /** Code of the app */
  appCode?: string;
  /** Cookie keeping the client key of the tenant picked at sign-in */
  tenantKeyCookie?: string;
  /** Marks session cookies `Secure`, turn off only for http development */
  secureCookies?: boolean;
  /** Fetch implementation */
  fetch?: typeof fetch;
}

export type CookieReader = (name: string) => string | undefined;

export interface ResolvedSession {
  /** Token to send to the backend, absent for guests */
  accessToken?: string;
  /** `Set-Cookie` values the response must carry */
  cookies: string[];
  /** The token was renewed by this call */
  isRenewed: boolean;
  /** The auth service refused the refresh token */
  isRejected: boolean;
}

export interface AppSession {
  /** `Set-Cookie` values of a sign-in payload, null when it has no token */
  signIn(data: unknown, tenantKey?: string): string[] | null;
  /** Revokes the refresh token and returns the clearing cookies */
  signOut(read: CookieReader, source: Headers): Promise<string[]>;
  /** `Set-Cookie` values that drop the session */
  clear(): string[];
  /** A usable token or a way to get one exists */
  isSignedIn(read: CookieReader): boolean;
  /** Current access token, renewed when it has expired */
  resolve(read: CookieReader, source: Headers): Promise<ResolvedSession>;
  /** Sends a backend call, renewing and retrying once on 401 */
  run(
    read: CookieReader,
    source: Headers,
    send: (accessToken?: string) => Promise<Response>): Promise<Response>;
  /** Renews the session before a page renders */
  middleware(
    request: NextRequest,
    respond: (request: NextRequest) => NextResponse): Promise<NextResponse>;
}

const TIMEOUT_MS = 30_000;
const SOURCE_HEADERS = [
  "user-agent",
  "x-forwarded-for",
  "accept-language",
  "x-tenant-client-key",
  "x-app-key",
];

/**
 * Creates the token cookies of one app and keeps the access token renewed
 *
 * @remarks
 * Call once and share the instance, refresh tokens are single use.
 */
export function createAppSession(options: AppSessionOptions): AppSession {
  const backend = createBackend(
    {
      api: {
        services: { auth: options.authPath },
        timeoutMs: TIMEOUT_MS,
      },
      auth: { service: "auth" },
    },
    {
      gatewayUrl: options.gatewayUrl,
      forwardedHeaders: SOURCE_HEADERS,
      fetch: options.fetch,
    });
  const { sessionCookie, refreshCookie, mirrorCookie, tenantKeyCookie } =
    options;
  const accessNames = mirrorCookie
    ? [sessionCookie, mirrorCookie]
    : [sessionCookie];
  const attributes = [
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    ...(options.secureCookies ?? true ? ["Secure"] : []),
  ].join("; ");

  const serialize = (name: string, value: string, expiresAt: number) =>
    `${name}=${encodeURIComponent(value)}; ${attributes}; ` +
    `Expires=${new Date(expiresAt).toUTCString()}`;

  const names = [
    ...accessNames,
    refreshCookie,
    ...(tenantKeyCookie ? [tenantKeyCookie] : []),
  ];

  // The picked tenant key is needed for as long as the token can be renewed
  const write = (
    { access, refresh }: SignedInTokens,
    tenantKey?: string) => [
    ...accessNames.map(name =>
      serialize(name, access.value, access.expiresAt)),
    ...(refresh
      ? [serialize(refreshCookie, refresh.value, refresh.expiresAt)]
      : []),
    ...(tenantKeyCookie && tenantKey
      ? [
          serialize(
            tenantKeyCookie,
            tenantKey,
            (refresh ?? access).expiresAt),
        ]
      : []),
  ];

  const clear = () =>
    names.map(name => `${name}=; ${attributes}; Max-Age=0`);

  const pickedKey = (read: CookieReader) =>
    tenantKeyCookie ? read(tenantKeyCookie) : undefined;

  const authSource = (read: CookieReader, source: Headers) => {
    const headers = new Headers(source);
    const clientKey =
      source.get("x-tenant-client-key") ||
      pickedKey(read) ||
      options.clientKey;
    if (clientKey) headers.set("x-tenant-client-key", clientKey);
    if (options.appCode && !source.get("x-app-key"))
      headers.set("x-app-key", options.appCode);
    return headers;
  };

  const renew = async (
    read: CookieReader,
    source: Headers) => {
    const refreshToken = read(refreshCookie);
    if (!refreshToken) return null;

    return await backend.refresh(refreshToken, authSource(read, source));
  };

  const resolve = async (
    read: CookieReader,
    source: Headers): Promise<ResolvedSession> => {
    const idle = { cookies: [], isRenewed: false, isRejected: false };
    const accessToken = read(sessionCookie);
    if (accessToken) return { ...idle, accessToken };

    const result = await renew(read, source);
    if (result?.kind === "rejected") return { ...idle, isRejected: true };
    if (result?.kind !== "ok") return idle;

    return {
      accessToken: result.tokens.access.value,
      cookies: write(result.tokens, pickedKey(read)),
      isRenewed: true,
      isRejected: false,
    };
  };

  // Headers of a fetched response are read only, so it is copied
  const withCookies = (response: Response, cookies: string[]) => {
    if (!cookies.length) return response;

    const headers = new Headers(response.headers);
    for (const cookie of cookies)
      headers.append("set-cookie", cookie);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };

  // A rejected refresh never clears here: a parallel request may have rotated
  // the token already and its cookies must survive
  const run: AppSession["run"] = async (read, source, send) => {
    const session = await resolve(read, source);
    const response = await send(session.accessToken);
    const canRetry =
      response.status === 401 && !session.isRenewed && !session.isRejected;
    if (!canRetry) return withCookies(response, session.cookies);

    const result = await renew(read, source);
    if (result?.kind !== "ok") return response;

    const retried = await send(result.tokens.access.value);
    return withCookies(retried, write(result.tokens, pickedKey(read)));
  };

  const signIn = (data: unknown, tenantKey?: string) => {
    const tokens = parseTokens(data);
    return tokens ? write(tokens, tenantKey) : null;
  };

  const signOut = async (read: CookieReader, source: Headers) => {
    const refreshToken = read(refreshCookie);
    if (!refreshToken) return clear();

    try {
      await backend.postAuth(
        "/auth/logout",
        { refreshToken },
        authSource(read, source));
    } catch {
      // Signing out locally must not depend on the backend being up
    }
    return clear();
  };

  const isSignedIn = (read: CookieReader) =>
    Boolean(read(sessionCookie) || read(refreshCookie));

  const middleware: AppSession["middleware"] = async (request, respond) => {
    const read = (name: string) => request.cookies.get(name)?.value;
    const session = await resolve(read, request.headers);
    const cookies = session.isRejected ? clear() : session.cookies;

    // The render behind this middleware must see the renewed cookies
    if (session.isRejected) {
      for (const name of names)
        request.cookies.delete(name);
    }
    if (session.isRenewed) {
      for (const name of accessNames)
        request.cookies.set(name, session.accessToken as string);
    }

    const response = respond(request);
    for (const cookie of cookies)
      response.headers.append("set-cookie", cookie);
    return response;
  };

  return { signIn, signOut, clear, isSignedIn, resolve, run, middleware };
}
