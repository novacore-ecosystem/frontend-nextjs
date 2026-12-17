"use client";

import * as React from "react";

interface PermissionContextValue {
    permissions: readonly string[];
}

const PermissionContext = React.createContext<PermissionContextValue | null>(
    null,
);

export interface PermissionProviderProps {
    children: React.ReactNode;
    /** The current actor's owned permission keys */
    permissions: readonly string[];
}

/**
 * Supplies owned permissions to `usePermission()`/`PermissionGate`/`PermissionBoundary`/`AdminSidebar` for this subtree
 */
export function PermissionProvider({
    children,
    permissions,
}: PermissionProviderProps) {
    const value = React.useMemo<PermissionContextValue>(
        () => ({ permissions }),
        [permissions]);
    return (
        <PermissionContext.Provider value={value}>
            {children}
        </PermissionContext.Provider>
    );
}

/**
 * Raw context accessor
 */
export function usePermissionContext(): PermissionContextValue | null {
    return React.useContext(PermissionContext);
}
