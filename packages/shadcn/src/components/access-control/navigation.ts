"use client";

import { useTranslation } from "../../i18n";
import type { NavigationGroup } from "../admin/nav-types";
import { AccessControlPermissions } from "./access-control-permissions";

export interface AccessControlNavigationOptions {
    /** Overrides the group's own title */
    title?: string;
    labels?: {
        permissions?: string;
        roles?: string;
        userPermissions?: string;
    };
    /** Hide specific entries */
    hidden?: {
        permissions?: boolean;
        roles?: boolean;
        userPermissions?: boolean;
    };
}

/**
 * Builds a ready-to-render `NavigationGroup` for `AdminSidebar`/`CommandPalette` (section 15)
 */
export function createAccessControlNavigation(
    basePath: string,
    options: AccessControlNavigationOptions = {}): NavigationGroup {
    const prefix = basePath.replace(/\/$/, "");
    const labels = {
        permissions: "Permissions",
        roles: "Roles",
        userPermissions: "User Permissions",
        ...options.labels,
    };
    const hidden = options.hidden ?? {};

    return {
        id: "access-control",
        title: options.title ?? "Access Control",
        items: [
            ...(hidden.permissions
                ? []
                : [
                      {
                          id: "access-control-permissions",
                          label: labels.permissions,
                          href: `${prefix}/permissions`,
                          permission: AccessControlPermissions.permission.view,
                      },
                  ]),
            ...(hidden.roles
                ? []
                : [
                      {
                          id: "access-control-roles",
                          label: labels.roles,
                          href: `${prefix}/roles`,
                          permission: AccessControlPermissions.role.view,
                      },
                  ]),
            ...(hidden.userPermissions
                ? []
                : [
                      {
                          id: "access-control-user-permissions",
                          label: labels.userPermissions,
                          href: `${prefix}/user-permissions`,
                          permission:
                              AccessControlPermissions.permission.manage,
                      },
                  ]),
        ],
    };
}

/**
 * Reactive variant of `createAccessControlNavigation`
 */
export function useAccessControlNavigation(
    basePath: string,
    options: AccessControlNavigationOptions = {}): NavigationGroup {
    const { t } = useTranslation();
    return createAccessControlNavigation(
        basePath,
        {
            ...options,
            title: options.title ?? t("accessControlNavigation.title"),
            labels: {
                permissions: t("permissions.title"),
                roles: t("roles.title"),
                userPermissions: t("userPermissions.title"),
                ...options.labels,
            },
        });
}
