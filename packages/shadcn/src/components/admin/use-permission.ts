"use client";

import {
    hasAllPermissions,
    hasAnyPermission,
    hasPermission,
    type Permission,
} from "@novacore-ecosystem/frontend-foundation";
import * as React from "react";
import { usePermissionContext } from "./permission-provider";

export interface UsePermissionResult {
    /** Owned permission keys from the nearest `<PermissionProvider>`, or `[]` if none is mounted */
    permissions: readonly string[];
    can: (permission: Permission | string) => boolean;
    canAny: (permissions: readonly (Permission | string)[]) => boolean;
    canAll: (permissions: readonly (Permission | string)[]) => boolean;
}

/**
 * React adapter over `@novacore-ecosystem/frontend-foundation`'s framework-agnostic permission evaluation (`hasPermission`/`hasAnyPermission`/`hasAllPermissions`)
 */
export function usePermission(): UsePermissionResult {
    const ctx = usePermissionContext();
    const hasProvider = ctx !== null;
    const permissions = ctx?.permissions ?? [];

    const can = React.useCallback(
        (permission: Permission | string) =>
            hasProvider ? hasPermission(permissions, permission) : true,
        [hasProvider, permissions]);
    const canAny = React.useCallback(
        (required: readonly (Permission | string)[]) =>
            hasProvider ? hasAnyPermission(permissions, required) : true,
        [hasProvider, permissions]);
    const canAll = React.useCallback(
        (required: readonly (Permission | string)[]) =>
            hasProvider ? hasAllPermissions(permissions, required) : true,
        [hasProvider, permissions]);

    return React.useMemo(
        () => ({ permissions, can, canAny, canAll }),
        [permissions, can, canAny, canAll]);
}
