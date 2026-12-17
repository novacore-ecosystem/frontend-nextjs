"use client";

import * as React from "react";
import type { EntitlementStatus, TenantEntitlementState } from "./types";

const TenantEntitlementContext =
    React.createContext<TenantEntitlementState | null>(null);

export interface TenantEntitlementProviderProps {
    children: React.ReactNode;
    status: EntitlementStatus;
    /** "all" = no entitlement gating configured (every catalog permission renders as available) */
    entitledPermissionIds: string[] | "all";
}

/**
 * Supplies the tenant's root permission entitlement to every Access Control component in this subtree (`PermissionManagement`
 */
export function TenantEntitlementProvider({
    children,
    status,
    entitledPermissionIds,
}: TenantEntitlementProviderProps) {
    const value = React.useMemo<TenantEntitlementState>(
        () => ({ status, entitledPermissionIds }),
        [status, entitledPermissionIds]);
    return (
        <TenantEntitlementContext.Provider value={value}>
            {children}
        </TenantEntitlementContext.Provider>
    );
}

/**
 * `{ status: "ready", entitledPermissionIds: "all" }` when no `<TenantEntitlementProvider>` is mounted
 */
export function useTenantEntitlement(): TenantEntitlementState {
    return (
        React.useContext(TenantEntitlementContext) ?? {
            status: "ready",
            entitledPermissionIds: "all",
        }
    );
}
