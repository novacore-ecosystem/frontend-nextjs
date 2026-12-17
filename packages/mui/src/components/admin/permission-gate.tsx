"use client";

import * as React from "react";
import { usePermission } from "./use-permission";

export interface PermissionGateProps {
    /** No permission set */
    permission?: string | string[];
    /** `"any"` (default) requires one of `permission` */
    mode?: "any" | "all";
    fallback?: React.ReactNode;
    children: React.ReactNode;
}

/**
 * Conditionally renders `children` based on the current actor's permissions
 */
export function PermissionGate({
    permission,
    mode = "any",
    fallback = null,
    children,
}: PermissionGateProps) {
    const { canAny, canAll } = usePermission();

    if (!permission) return <>{children}</>;

    const required = Array.isArray(permission) ? permission : [permission];
    const allowed = mode === "all" ? canAll(required) : canAny(required);

    return allowed ? <>{children}</> : <>{fallback}</>;
}
