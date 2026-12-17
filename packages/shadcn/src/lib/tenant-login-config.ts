export interface TenantLoginConfiguration {
    /** True when the app already has a tenant public key/client key configured (e.g. via env config) */
    configured: boolean;
}

/**
 * Centralizes the "does this deployment already know its tenant?" decision so it isn't reimplemented per app's login page
 */
export function useTenantLoginConfiguration(
    tenantClientKey: string | undefined,
): TenantLoginConfiguration {
    return { configured: Boolean(tenantClientKey?.trim()) };
}
