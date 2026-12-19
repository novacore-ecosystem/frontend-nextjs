import type { DotPath } from "@novacore-ecosystem/frontend-foundation";
import type { en } from "./resources/en";

/**
 * Every translation key this package's own components resolve by default
 */
export type BuiltinTranslationKey = DotPath<typeof en>;
