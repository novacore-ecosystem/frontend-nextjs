"use client";

import {
    NovaProvider,
    useLocale,
    useNova,
    type NovaProviderProps,
} from "@novacore/frontend-next/client";
import * as React from "react";
import { I18nBridge, type I18nContextValue } from "../i18n/i18n-provider";
import { BUILTIN_TRANSLATIONS } from "../i18n/resources";
import { AdminProvider } from "../theme/admin-provider";
import type { ThemeConfig } from "../theme/types";

const UI_MESSAGES = [BUILTIN_TRANSLATIONS];

function toThemeConfig(value: unknown): ThemeConfig {
    if (typeof value !== "object" || value === null) return {};
    const { tokens, ...rest } = value as ThemeConfig;
    return tokens ? { ...rest, tokens } : rest;
}

function mergeThemes(app: ThemeConfig, remote: ThemeConfig): ThemeConfig {
    return {
        ...app,
        ...remote,
        tokens: {
            light: { ...app.tokens?.light, ...remote.tokens?.light },
            dark: { ...app.tokens?.dark, ...remote.tokens?.dark },
        },
    };
}

function UiBridge({ children }: { children: React.ReactNode }) {
    const { config, state, t, themeMode } = useNova();
    const { locale, locales, setLocale } = useLocale();

    const i18n = React.useMemo<I18nContextValue>(
        () => ({
            locale,
            setLocale,
            t,
            locales: locales.map(x => ({ code: x.code, nativeName: x.label })),
        }),
        [locale, locales, setLocale, t]);
    const theme = React.useMemo(
        () =>
            mergeThemes(
                toThemeConfig(config.theme),
                toThemeConfig(state.bootstrap.settings.theme)),
        [config.theme, state.bootstrap.settings.theme]);

    return (
        <AdminProvider theme={theme} mode={themeMode}>
            <I18nBridge value={i18n}>{children}</I18nBridge>
        </AdminProvider>
    );
}

/**
 * The single provider of an app: sessions, remote overrides, translations and theme
 */
export function NovaUiProvider({
    messages,
    children,
    ...props
}: NovaProviderProps) {
    const layers = React.useMemo(
        () => [...(messages ?? []), ...UI_MESSAGES],
        [messages]);
    return (
        <NovaProvider {...props} messages={layers}>
            <UiBridge>{children}</UiBridge>
        </NovaProvider>
    );
}
