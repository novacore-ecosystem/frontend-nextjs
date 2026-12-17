"use client";

import * as React from "react";
import { useTranslation } from "../../i18n";
import {
    resolveNormalizedPermissionCatalog,
    type NormalizedPermissionCatalog,
} from "./permission-utils";
import type { PermissionDefinition } from "./types";

/**
 * The one place components should resolve a `PermissionDefinition[]` catalog into render-ready data
 */
export function usePermissionCatalog(
    permissions: PermissionDefinition[],
): NormalizedPermissionCatalog {
    const { t } = useTranslation();
    return React.useMemo(
        () => resolveNormalizedPermissionCatalog(permissions, t),
        [permissions, t]);
}
