import type { ThemeConfig, ThemeTokens } from "./types";

/** Fixed dark-navy chrome, mode-independent */
export const NOVACORE_CHROME_OVERRIDES: Partial<ThemeTokens> = {
    sidebar: "245 40% 13%",
    "sidebar-foreground": "240 20% 96%",
    "sidebar-border": "245 30% 22%",
    "sidebar-accent": "245 35% 19%",
    "sidebar-accent-foreground": "0 0% 100%",
};

/** The NovaCore Admin design baseline */
export const NOVACORE_ADMIN_THEME: ThemeConfig = {
    base: "zinc",
    color: "violet",
    style: "modern",
    radius: "large",
    overrides: NOVACORE_CHROME_OVERRIDES,
};
