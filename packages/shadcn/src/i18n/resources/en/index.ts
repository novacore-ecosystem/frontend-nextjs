import { configuration } from "./configuration";
import { theme } from "./theme";
import { en as foundationEn } from "@novacore-ecosystem/frontend-foundation";
import {
    accessControlNavigation,
    assignment,
    auditLog,
    permissions,
    quickReview,
    roleAssignment,
    roleEditor,
    roles,
    userAuthorizationDetail,
    userPermissions,
} from "./access-control";
import { accessDenied } from "./access-denied";
import { columns } from "./columns";
import { filter } from "./filter";
import { notifications } from "./notifications";
import { pagination } from "./pagination";
import { profile } from "./profile";
import { registrationDefaults } from "./registration-defaults";
import { sort } from "./sort";
import { states } from "./states";
import { tenantSelector } from "./tenant-selector";
import { userProfile } from "./user-profile";

/** The English translation resource for this package's own reusable components */
export const en = {
    common: foundationEn.common,
    filter,
    sort,
    pagination,
    columns,
    states,
    accessDenied,
    userProfile,
    profile,
    tenantSelector,
    notifications,
    accessControlNavigation,
    permissions,
    roles,
    roleEditor,
    theme,
    configuration,
    assignment,
    roleAssignment,
    userPermissions,
    userAuthorizationDetail,
    auditLog,
    quickReview,
    registrationDefaults,
};
