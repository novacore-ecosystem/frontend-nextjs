import type * as React from "react";

/**
 * Structural escape hatch for advanced style overrides (mirrors MUI's `sx` shape without importing/re-exporting MUI's `SxProps<Theme>` type by name
 */
export type NovaSx =
    | Record<string, unknown>
    | ReadonlyArray<Record<string, unknown> | boolean | undefined>;

export type Spacing = number | string;

export type ResponsiveValue<T> =
    T | Partial<Record<"xs" | "sm" | "md" | "lg" | "xl", T>>;

export interface WithChildren {
    children?: React.ReactNode;
}
