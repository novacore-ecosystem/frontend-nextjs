"use client";

import * as React from "react";
import {
    createTranslator,
    DEFAULT_LOCALE,
    getSupportedLocales,
    type Locale,
    type LocaleMetadata,
    type MissingKeyStrategy,
    type TranslationBundle,
    type Translator,
} from "@novacore-ecosystem/frontend-foundation";
import { BUILTIN_TRANSLATIONS } from "./resources";

export interface I18nProviderProps {
    children: React.ReactNode;
    /** Controlled active locale */
    locale?: Locale;
    /** Called on every locale change (including uncontrolled changes triggered by `setLocale`/`LocaleSwitcher`) */
    onLocaleChange?: (locale: Locale) => void;
    /** Initial locale when uncontrolled */
    defaultLocale?: Locale;
    /** The consuming application's own dictionary */
    translations?: TranslationBundle;
    /** Highest-priority runtime overrides, e.g. tenant-specific wording */
    tenantTranslations?: TranslationBundle;
    /** Locale retried when a key is missing for the active locale */
    fallbackLocale?: Locale;
    /** Missing-key behavior, forwarded to `createTranslator` */
    onMissingKey?: MissingKeyStrategy;
}

export interface I18nContextValue {
    locale: string;
    setLocale: (locale: string) => void;
    t: Translator;
    /** Every supported locale's metadata, in canonical order */
    locales:
        | readonly Pick<LocaleMetadata, "code" | "nativeName">[]
        | readonly { code: string; nativeName: string }[];
}

const I18nContext = React.createContext<I18nContextValue | null>(null);

const DEFAULT_TRANSLATOR = createTranslator(
    { layers: [BUILTIN_TRANSLATIONS] },
    { locale: DEFAULT_LOCALE, fallbackLocale: DEFAULT_LOCALE });

function warnNoProvider() {
    console.warn(
        "[@novacore-ecosystem/frontend-next-shadcn] setLocale() called with no <I18nProvider> mounted — locale switching has no effect. Wrap your app in <I18nProvider> to enable it.",
    );
}

/** Used by `useTranslation()`/`useI18nContext()` when no `<I18nProvider>` is mounted */
const DEFAULT_CONTEXT_VALUE: I18nContextValue = {
    locale: DEFAULT_LOCALE,
    setLocale: warnNoProvider,
    t: DEFAULT_TRANSLATOR,
    locales: getSupportedLocales(),
};

/**
 * Merges this package's built-in component translations with a consuming application's own dictionary (and optional tenant-level overrides) into one reactive translator
 */
export function I18nProvider({
    children,
    locale: controlledLocale,
    onLocaleChange,
    defaultLocale = DEFAULT_LOCALE,
    translations,
    tenantTranslations,
    fallbackLocale = DEFAULT_LOCALE,
    onMissingKey = "key",
}: I18nProviderProps) {
    const [internalLocale, setInternalLocale] =
        React.useState<Locale>(defaultLocale);
    const locale = controlledLocale ?? internalLocale;

    const setLocale = React.useCallback(
        (value: string) => {
            const next = value as Locale;
            if (controlledLocale === undefined) setInternalLocale(next);
            onLocaleChange?.(next);
        },
        [controlledLocale, onLocaleChange]);

    const t = React.useMemo(
        () =>
            createTranslator(
                {
                    overrides: tenantTranslations?.[locale],
                    layers: [translations ?? {}, BUILTIN_TRANSLATIONS],
                },
                { locale, fallbackLocale, onMissingKey }),
        [
            locale,
            translations,
            tenantTranslations,
            fallbackLocale,
            onMissingKey,
        ]);

    const value = React.useMemo<I18nContextValue>(
        () => ({ locale, setLocale, t, locales: getSupportedLocales() }),
        [locale, setLocale, t]);

    return (
        <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
    );
}

/**
 * Raw context access
 */
export function useI18nContext(): I18nContextValue {
    const ctx = React.useContext(I18nContext);
    return ctx ?? DEFAULT_CONTEXT_VALUE;
}

/**
 * Primary hook for components
 */
export function useTranslation(): I18nContextValue {
    return useI18nContext();
}

/**
 * Supplies the translation context from a locale mechanism owned by someone else
 */
export function I18nBridge({
    value,
    children,
}: {
    value: I18nContextValue;
    children: React.ReactNode;
}) {
    return (
        <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
    );
}
