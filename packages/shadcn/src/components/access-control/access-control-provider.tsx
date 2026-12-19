"use client";

import * as React from "react";
import type { AccessControlServices } from "./types";

const AccessControlContext =
    React.createContext<Partial<AccessControlServices> | null>(null);

export interface AccessControlProviderProps {
    children: React.ReactNode;
    /** The consuming application's service adapters */
    services: Partial<AccessControlServices>;
}

/**
 * Supplies the `RoleService`/`PositionService`/`PermissionAssignmentService`/`RoleAssignmentService` adapters every access-control module (`PermissionManagement`/`RoleManagement`/`PositionManagement`/ `PermissionAssignment`/`RoleAssignment`
 */
export function AccessControlProvider({
    children,
    services,
}: AccessControlProviderProps) {
    return (
        <AccessControlContext.Provider value={services}>
            {children}
        </AccessControlContext.Provider>
    );
}

/**
 * Reads the nearest `<AccessControlProvider>`'s service adapters, whatever subset was provided
 */
export function useAccessControlServices(): Partial<AccessControlServices> {
    const ctx = React.useContext(AccessControlContext);
    if (!ctx) {
        throw new Error(
            "[@novacore-ecosystem/frontend-next-shadcn] Access control components must be rendered inside <AccessControlProvider services={{ ... }}>.",
        );
    }
    return ctx;
}

/**
 * Plain (non-hook) lookup for a required service on an already-fetched `Partial<AccessControlServices>` object
 */
export function requireAccessControlService<
    K extends keyof AccessControlServices,
>(services: Partial<AccessControlServices>, key: K): AccessControlServices[K] {
    const service = services[key];
    if (!service) {
        throw new Error(
            `[@novacore-ecosystem/frontend-next-shadcn] <AccessControlProvider> is missing the "${key}" service, required by this component. Pass it via services={{ ${key}: ... }}.`,
        );
    }
    return service;
}

/**
 * Reads one required service off the nearest `<AccessControlProvider>`
 */
export function useAccessControlService<K extends keyof AccessControlServices>(
    key: K,
): AccessControlServices[K] {
    return requireAccessControlService(useAccessControlServices(), key);
}
