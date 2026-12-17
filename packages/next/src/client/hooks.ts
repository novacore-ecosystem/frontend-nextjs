import {
    createHttpClient,
    getLocaleMetadata,
    hasAllPermissions,
    hasAnyPermission,
    hasPermission,
    HttpError,
    HttpErrorKinds,
    isSupportedLocale,
    translateError,
    type HttpClient,
    type ThemeMode,
    type Translator,
} from "@novacore/frontend-foundation";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useNova } from "./provider";

const YEAR_SECONDS = 31_536_000;

function savePreference(name: string, value: string) {
    document.cookie = `${name}=${value}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
}

/**
 * Translator of the active locale, with remote overrides applied
 */
export function useT(): Translator {
    return useNova().t;
}

/**
 * Returns a function that turns any thrown value into text for the user
 */
export function useErrorMessage(): (error: unknown) => string {
    const { t } = useNova();
    return React.useCallback((error: unknown) => translateError(error, t), [t]);
}

export interface LocaleOption {
    /** Locale tag */
    code: string;
    /** Name of the language in that language */
    label: string;
}

function labelOf(code: string): string {
    if (isSupportedLocale(code)) return getLocaleMetadata(code).nativeName;
    const names = new Intl.DisplayNames([code], { type: "language" });
    return names.of(code) ?? code;
}

/**
 * State and actions behind any language switcher
 */
export function useLocale() {
    const { config, state } = useNova();
    const router = useRouter();
    const [isPending, startTransition] = React.useTransition();

    const locales = React.useMemo<LocaleOption[]>(
        () => config.i18n.locales.map(code => ({ code, label: labelOf(code) })),
        [config.i18n.locales]);

    const setLocale = React.useCallback(
        (code: string) => {
            savePreference(`${config.app.id}.locale`, code);
            startTransition(() => router.refresh());
        },
        [config.app.id, router]);

    return { locale: state.locale, locales, setLocale, isPending };
}

/**
 * Keeps a redirect target inside the app
 */
function safeNextPath(value: string | null, fallback: string): string {
    if (!value) return fallback;
    const isLocal = value.startsWith("/") && !/^\/[/\\]/.test(value);
    return isLocal ? value : fallback;
}

async function postAuth(url: string, body: unknown): Promise<void> {
    let response: Response;
    try {
        response = await fetch(
            url,
            {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
            });
    } catch (cause) {
        throw new HttpError({
            kind: HttpErrorKinds.Network,
            message: "Network error",
            cause,
        });
    }
    if (response.ok) return;

    const payload = await response.json().catch(() => ({}));
    throw new HttpError({
        kind: HttpErrorKinds.Api,
        status: response.status,
        message: payload.message ?? response.statusText,
        code: payload.messageCode ?? undefined,
        details: payload.details,
    });
}

/**
 * The signed-in user plus sign-in and sign-out
 */
export function useSession() {
    const { config, state } = useNova();
    const router = useRouter();

    const login = React.useCallback(
        async (credentials: Record<string, unknown>) => {
            await postAuth(`${state.basePath}/_auth/login`, credentials);
            const query = new URLSearchParams(window.location.search);
            router.replace(
                safeNextPath(query.get("next"), config.auth.afterLoginPath),
            );
            router.refresh();
        },
        [router, state.basePath, config.auth.afterLoginPath]);

    const logout = React.useCallback(
        async () => {
            await postAuth(`${state.basePath}/_auth/logout`, {});
            router.replace(config.auth.loginPath);
            router.refresh();
        },
        [router, state.basePath, config.auth.loginPath]);

    const reload = React.useCallback(() => router.refresh(), [router]);

    return {
        user: state.user,
        isAuthenticated: state.user !== null,
        login,
        logout,
        reload,
    };
}

/**
 * Permission checks against the signed-in user
 */
export function usePermission() {
    const { user } = useNova().state;
    return React.useMemo(
        () => {
            const owned = user?.permissions ?? [];
            const isRoot = user?.isRoot ?? false;
            return {
                isRoot,
                can: (key: string) => isRoot || hasPermission(owned, key),
                canAny: (keys: readonly string[]) =>
                    isRoot || hasAnyPermission(owned, keys),
                canAll: (keys: readonly string[]) =>
                    isRoot || hasAllPermissions(owned, keys),
            };
        },
        [user]);
}

/**
 * Theme mode of the visitor and a setter that remembers it
 */
export function useThemeMode() {
    const { config, state } = useNova();
    const [mode, setModeState] = React.useState<ThemeMode>(state.themeMode);
    const [prefersDark, setPrefersDark] = React.useState(false);

    React.useEffect(
        () => {
            const media = window.matchMedia?.("(prefers-color-scheme: dark)");
            if (!media) return;
            setPrefersDark(media.matches);
            const listener = () => setPrefersDark(media.matches);
            media.addEventListener("change", listener);
            return () => media.removeEventListener("change", listener);
        },
        []);

    const systemMode = prefersDark ? "dark" : "light";
    const resolvedMode = mode === "system" ? systemMode : mode;

    const setMode = React.useCallback(
        (next: ThemeMode) => {
            savePreference(`${config.app.id}.theme`, next);
            setModeState(next);
            const isDark = next === "system" ? prefersDark : next === "dark";
            document.documentElement.classList.toggle("dark", isDark);
        },
        [config.app.id, prefersDark]);

    return { mode, resolvedMode, setMode };
}

function readPath(source: unknown, path: string): unknown {
    let current = source;
    for (const segment of path.split(".")) {
        if (typeof current !== "object" || current === null) return undefined;
        current = (current as Record<string, unknown>)[segment];
    }
    return current;
}

/**
 * Reads a dotted path from the remote configuration
 */
export function useAppSetting<T>(path: string, fallback: T): T {
    const value = readPath(useNova().state.bootstrap.configuration, path);
    return value === undefined || value === null ? fallback : (value as T);
}

/**
 * Whether a feature is on; the remote configuration wins over the app config
 */
export function useFeature(key: string): boolean {
    const fallback = useNova().config.features[key] ?? false;
    return Boolean(useAppSetting(`features.${key}`, fallback));
}

type DateValue = Date | string | number;

/**
 * Date and number formatting bound to the active locale
 */
export function useFormat() {
    const { locale } = useNova().state;
    return React.useMemo(
        () => {
            const formatDate = (
                value: DateValue,
                options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(new Date(value));
            const formatNumber = (
                value: number,
                options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options).format(value);

            return {
                date: (value: DateValue) =>
                    formatDate(value, { dateStyle: "medium" }),
                dateTime: (value: DateValue) =>
                    formatDate(value, { dateStyle: "medium", timeStyle: "short" }),
                number: formatNumber,
                currency: (value: number, currency: string) =>
                    formatNumber(value, { style: "currency", currency }),
            };
        },
        [locale]);
}

/**
 * HTTP client of one configured backend service, routed through the app server
 */
export function useApi(service: string): HttpClient {
    const { config, state } = useNova();
    return React.useMemo(
        () =>
            createHttpClient({
                baseUrl: `${state.basePath}/${service}`,
                timeout: config.api.timeoutMs,
            }),
        [service, state.basePath, config.api.timeoutMs]);
}
