/**
 * Default permission keys the access-control screens gate their actions with
 */
export const AccessControlPermissions = {
    permission: {
        view: "permission:view",
        manage: "permission:manage",
    },
    role: {
        view: "role:view",
        manage: "role:manage",
    },
} as const;
