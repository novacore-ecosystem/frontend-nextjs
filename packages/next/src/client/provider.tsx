import {
    createTranslator,
    type AppConfig,
    type ThemeMode,
    type TranslationBundle,
    type TranslationDictionary,
    type Translator,
} from "@novacore-ecosystem/frontend-foundation";
import * as React from "react";
import type { NovaState } from "../server";

export interface NovaContextValue {
    /** Config of the app */
    config: AppConfig;
    /** State loaded on the server */
    state: NovaState;
    /** Translator of the active locale */
    t: Translator;
    /** Theme mode of the visitor */
    themeMode: ThemeMode;
    /** Changes the theme mode for the current page */
    setThemeMode: (mode: ThemeMode) => void;
}

const NovaContext = React.createContext<NovaContextValue | null>(null);

export interface NovaProviderProps {
    /** Config of the app */
    config: AppConfig;
    /** State loaded on the server */
    state: NovaState;
    /** Texts of UI packages, ranked below the app and above the foundation */
    messages?: readonly TranslationBundle[];
    children: React.ReactNode;
}

/**
 * Makes config, server state and the translator available to every hook
 */
export function NovaProvider({
    config,
    state,
    messages,
    children,
}: NovaProviderProps) {
    const t = React.useMemo(
        () => {
            const own = config.i18n.layers.slice(0, -1);
            const foundation = config.i18n.layers.slice(-1);
            return createTranslator(
                {
                    overrides: state.bootstrap.dictionary as TranslationDictionary,
                    layers: [...own, ...(messages ?? []), ...foundation],
                },
                { locale: state.locale, fallbackLocale: config.i18n.defaultLocale });
        },
        [config, messages, state.bootstrap, state.locale]);

    const [themeMode, setThemeMode] = React.useState(state.themeMode);
    const value = React.useMemo(
        () => ({ config, state, t, themeMode, setThemeMode }),
        [config, state, t, themeMode]);
    return (
        <NovaContext.Provider value={value}>{children}</NovaContext.Provider>
    );
}

/**
 * Context of the nearest provider, or null outside one
 */
export function useOptionalNova(): NovaContextValue | null {
    return React.useContext(NovaContext);
}

/**
 * Context of the nearest provider, throws outside one
 */
export function useNova(): NovaContextValue {
    const value = React.useContext(NovaContext);
    if (!value) throw new Error("Wrap the app in <NovaProvider>");
    return value;
}
