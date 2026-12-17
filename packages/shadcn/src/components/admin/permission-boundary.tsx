"use client";

import * as React from "react";
import { AccessDenied, type AccessDeniedProps } from "./access-denied";
import { usePermission } from "./use-permission";

export interface PermissionBoundaryProps {
    permission: string | string[];
    /** `"any"` (default) requires one of `permission` */
    mode?: "any" | "all";
    /** Rendered when denied */
    fallback?: React.ReactNode;
    accessDeniedProps?: AccessDeniedProps;
    children: React.ReactNode;
}

/**
 * Page/route-level permission guard
 */
export function PermissionBoundary({
    permission,
    mode = "any",
    fallback,
    accessDeniedProps,
    children,
}: PermissionBoundaryProps) {
    const { canAny, canAll } = usePermission();

    const required = Array.isArray(permission) ? permission : [permission];
    const allowed = mode === "all" ? canAll(required) : canAny(required);

    if (allowed) return <>{children}</>;
    return <>{fallback ?? <AccessDenied {...accessDeniedProps} />}</>;
}
