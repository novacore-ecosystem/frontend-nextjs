/** Default permission keys the access-control screens gate their actions with */
export const AccessControlPermissions = {
    permission: {
        view: "account-service:permissions:view",
        manage: "account-service:permissions:manage",
    },
    role: {
        view: "account-service:roles:view",
        manage: "account-service:roles:manage",
    },
} as const;
