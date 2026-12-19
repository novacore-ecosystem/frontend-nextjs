import {
    createBootstrapLoader,
    EMPTY_BOOTSTRAP,
    type AppBootstrap,
    type AppConfig,
    type CurrentUser,
    type ThemeMode,
} from "@novacore-ecosystem/frontend-foundation";
import { cookies as nextCookies, headers as nextHeaders } from "next/headers";
import { cache } from "react";
import { createBackend, type NovaServerOptions } from "./backend";
import { createSessionCookies } from "./cookies";
import { createHandler } from "./handler";
import { pickLocale } from "./locale";
import { createSealer } from "./seal";
import { userFromToken } from "./user";

export type { NovaServerOptions } from "./backend";

export interface NovaState {
    /** Signed-in user, null for guests */
    user: CurrentUser | null;
    /** Active locale */
    locale: string;
    /** Remote settings and translation overrides of the locale */
    bootstrap: AppBootstrap;
    /** Theme mode the visitor picked, or the app default */
    themeMode: ThemeMode;
    /** Path the route handler is mounted at */
    basePath: string;
}

type Handler = (request: Request) => Promise<Response>;

export interface NovaServer {
    /** Handlers to re-export from the catch-all route file */
    handlers: Record<"GET" | "POST" | "PUT" | "PATCH" | "DELETE", Handler>;
    /** Current user of the request, loaded once per request */
    getUser(): Promise<CurrentUser | null>;
    /** Everything the provider needs for the first render */
    getState(): Promise<NovaState>;
}

/**
 * Creates the server side of an app; call once and share the instance
 */
export function createNovaServer(
    config: AppConfig,
    options: NovaServerOptions): NovaServer {
    const backend = createBackend(config, options);
    const session = createSessionCookies(
        config.app.id,
        createSealer(options.cookieSecret));
    const handler = createHandler(config, options, backend, session);
    const fetcher = options.fetch ?? fetch;

    if (config.bootstrap.enabled && !options.clientKey)
        throw new Error(
            "clientKey: bootstrap is enabled, pass the app client key or set bootstrap.enabled to false",
        );
    const loader = config.bootstrap.enabled
        ? createBootstrapLoader({
              baseUrl: backend.urlOf(config.bootstrap.service, ""),
              clientKey: options.clientKey as string,
              revalidateSeconds: config.bootstrap.revalidateSeconds,
              fetch: options.fetch,
          })
        : null;

    const getUser = cache(async (): Promise<CurrentUser | null> => {
        if (!config.auth.enabled) return null;

        const jar = await nextCookies();
        const { access } = await session.read(name => jar.get(name)?.value);
        if (!access) return null;

        const { mePath, service } = config.auth;
        if (mePath === null) return userFromToken(access.value);

        const response = await fetcher(
            backend.urlOf(service, mePath),
            {
                headers: { authorization: `Bearer ${access.value}` },
                cache: "no-store",
                signal: AbortSignal.timeout(config.api.timeoutMs),
            });
        if (response.status === 401) return null;
        if (!response.ok)
            throw new Error(
                `Loading the current user failed with ${response.status}`,
            );

        const body = (await response.json()) as { data: CurrentUser };
        return body.data;
    });

    const getState = cache(async (): Promise<NovaState> => {
        const [jar, head] = await Promise.all([nextCookies(), nextHeaders()]);
        const locale = pickLocale(
            config,
            jar.get(`${config.app.id}.locale`)?.value,
            head.get("accept-language"));

        const [user, bootstrap] = await Promise.all([
            getUser(),
            loader ? loader.load(locale) : EMPTY_BOOTSTRAP,
        ]);

        const saved = jar.get(`${config.app.id}.theme`)?.value;
        const themeMode =
            saved === "light" || saved === "dark" || saved === "system"
                ? saved
                : config.theme.mode;
        return {
            user,
            locale,
            bootstrap,
            themeMode,
            basePath: options.basePath ?? "/api/nova",
        };
    });

    return {
        handlers: {
            GET: handler,
            POST: handler,
            PUT: handler,
            PATCH: handler,
            DELETE: handler,
        },
        getUser,
        getState,
    };
}
