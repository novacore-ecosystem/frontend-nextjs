export type ThemeMode = "light" | "dark" | "system";

export type ThemePresetName =
    | "ocean"
    | "indigo"
    | "emerald"
    | "sunset"
    | "rose"
    | "violet"
    | "slate"
    | "neutral";

export type ThemeRadius = "none" | "small" | "medium" | "large";

export type ThemeDensity = "compact" | "comfortable";

export type ThemeStyle = "default" | "modern" | "soft" | "minimal";

/**
 * Semantic design tokens every component consumes
 */
export interface ThemeTokens {
    background: string;
    surface: string;
    surfaceVariant: string;
    foreground: string;
    mutedForeground: string;
    primary: string;
    primaryForeground: string;
    secondary: string;
    secondaryForeground: string;
    success: string;
    warning: string;
    error: string;
    info: string;
    border: string;
    divider: string;
    /** Distinct sidebar surface */
    sidebar: string;
    sidebarForeground: string;
    sidebarBorder: string;
    sidebarAccent: string;
    sidebarAccentForeground: string;
    /** Active nav item */
    sidebarPrimary: string;
    sidebarPrimaryForeground: string;
}

export interface ThemeConfig {
    /** Named preset, e.g. "ocean" */
    preset?: ThemePresetName;
    mode?: ThemeMode;
    style?: ThemeStyle;
    radius?: ThemeRadius;
    density?: ThemeDensity;
    /** Final override layer */
    overrides?: Partial<ThemeTokens> & { borderRadius?: number };
}

export interface ResolvedTheme {
    mode: ThemeMode;
    preset: ThemePresetName;
    style: ThemeStyle;
    radius: ThemeRadius;
    density: ThemeDensity;
    light: ThemeTokens;
    dark: ThemeTokens;
}
