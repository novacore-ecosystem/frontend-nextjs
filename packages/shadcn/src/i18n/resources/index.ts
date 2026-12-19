import type { TranslationBundle } from "@novacore-ecosystem/frontend-foundation";
import { en } from "./en";
import { vi } from "./vi";
import { zhCN } from "./zh-CN";

export { en, vi, zhCN };

/** This package's own built-in translations, keyed by locale */
export const BUILTIN_TRANSLATIONS: TranslationBundle = {
    en,
    vi,
    "zh-CN": zhCN,
};
