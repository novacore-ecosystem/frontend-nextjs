import type { AppConfig } from "@novacore-ecosystem/frontend-foundation";

/**
 * Picks the locale of a request: the saved choice, then `Accept-Language`, then the default
 */
export function pickLocale(
    config: AppConfig,
    saved: string | undefined,
    acceptLanguage: string | null): string {
    const { locales, defaultLocale } = config.i18n;
    if (saved && locales.includes(saved)) return saved;

    const wanted = (acceptLanguage ?? "")
        .split(",")
        .map(part => {
            const [tag = "", q] = part.trim().split(";q=");
            return { tag: tag.toLowerCase(), weight: q ? Number(q) : 1 };
        })
        .filter(x => x.tag && x.weight > 0)
        .sort((a, b) => b.weight - a.weight);

    const languageOf = (tag: string) => tag.toLowerCase().split("-")[0];
    for (const { tag } of wanted) {
        const match =
            locales.find(x => x.toLowerCase() === tag) ??
            locales.find(x => languageOf(x) === languageOf(tag));
        if (match) return match;
    }
    return defaultLocale;
}
