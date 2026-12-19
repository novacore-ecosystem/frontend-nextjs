import type {
    CriteriaRequest,
    PaginatedResult,
} from "@novacore-ecosystem/frontend-foundation";

/**
 * One permission as declared by the **consuming application**
 */
export interface PermissionDefinition {
    /** The canonical permission identifier, e.g. `"order:view"` */
    id: string;
    /** Translation key resolved via the active `I18nProvider`'s translator, e.g. `"myApp.permissions.order.view"` */
    translationKey: string;
    /** Optional translation key for read-only descriptive copy, e.g. shown as a table column/tooltip */
    descriptionTranslationKey?: string;
    /** Groups this permission in `PermissionTree`/`PermissionManagement` */
    group?: string;
    /** Translation key for `group`'s label */
    groupTranslationKey?: string;
    /** Sort order within its group */
    order?: number;
    /** Frontend-owned UI status */
    status?: PermissionUiStatus;
    /** Localized reason shown as a tooltip wherever this permission renders, when `status` is `"disabled"` */
    disabledReasonTranslationKey?: string;
}

/**
 * See `PermissionDefinition.status`'s doc comment for what each value means
 */
export type PermissionUiStatus = "enabled" | "disabled" | "hidden";

/**
 * A permission resolved for rendering
 */
export interface PermissionRecord {
    id: string;
    category: string;
    displayName: string;
    description?: string;
    /** Whether the tenant currently owns this permission, per `annotateEntitlement` */
    entitled?: boolean | "unknown";
    /** Resolved from `PermissionDefinition.status`, defaulting to `"enabled"` */
    status: PermissionUiStatus;
    /** Resolved `disabledReasonTranslationKey` text, present only when `status === "disabled"` */
    disabledReason?: string;
}

export interface PermissionGroup {
    category: string;
    categoryLabel: string;
    permissions: PermissionRecord[];
}

export type EntitlementStatus = "loading" | "ready" | "error";

/**
 * The tenant/root-tenant's current permission entitlement
 */
export interface TenantEntitlementState {
    status: EntitlementStatus;
    entitledPermissionIds: string[] | "all";
}

/**
 * An authorization subject selectable in `UserPermissionAssignment`
 */
export interface SubjectOption {
    id: string;
    displayName: string;
    secondaryText?: string;
    /** Everything below is optional */
    roleNames?: string[];
    /** Total effective permission count (direct + from every assigned role), if cheap to compute */
    totalPermissionCount?: number;
    /** Of `totalPermissionCount`, how many are granted directly (not via a role) */
    directPermissionCount?: number;
    /** Of `totalPermissionCount`, how many come from an assigned role (may overlap with direct */
    rolePermissionCount?: number;
}

/**
 * One label/value pair of read-only profile metadata
 */
export interface SubjectDetailField {
    label: string;
    value: string;
}

/**
 * A `SubjectOption` plus whatever additional profile metadata the application has
 */
export interface SubjectDetail extends SubjectOption {
    fields?: SubjectDetailField[];
}

/**
 * The consuming application's user/member search adapter for `UserPermissionAssignment`/ `UserAuthorizationDetail`
 */
export interface SubjectSearchProvider {
    search(request: CriteriaRequest): Promise<PaginatedResult<SubjectOption>>;
    getById(id: string): Promise<SubjectDetail | null>;
}

export interface RoleRecord {
    id: string;
    name: string;
    description?: string;
    /** Number of permissions currently assigned */
    permissionCount?: number;
}

export interface RoleInput {
    name: string;
    description?: string;
}

/**
 * The set of permissions assigned to a subject (role/position/user)
 */
export interface AssignedPermissions {
    permissionIds: string[];
    inheritedPermissionIds?: string[];
    readOnlyPermissionIds?: string[];
}

/**
 * One source a permission is granted through, for `EffectivePermissions`
 */
export interface EffectivePermissionSource {
    type: "direct" | "role";
    roleId?: string;
    roleName?: string;
}

/**
 * A permission the subject currently holds
 */
export interface EffectivePermission {
    id: string;
    sources: EffectivePermissionSource[];
}

/**
 * What kind of entity a `PermissionAssignment` is editing
 */
export type AccessControlSubjectType = "role" | "user" | "tenant";

/**
 * Subjects that can hold roles
 */
export type RoleAssignableSubjectType = "user";

/**
 * An explicit mutation to apply to a subject's assignment set
 */
export interface AssignmentMutation {
    grant: string[];
    revoke: string[];
}

export interface RoleService {
    getList(request: CriteriaRequest): Promise<PaginatedResult<RoleRecord>>;
    getById(id: string): Promise<RoleRecord | null>;
    create(input: RoleInput): Promise<RoleRecord>;
    update(id: string, input: RoleInput): Promise<RoleRecord>;
    delete(id: string): Promise<void>;
}

/**
 * Shared by Role/Position/User/Tenant permission assignment
 */
export interface PermissionAssignmentService {
    getAssignedPermissions(
        subjectType: AccessControlSubjectType,
        subjectId: string): Promise<AssignedPermissions>;
    assignPermissions(
        subjectType: AccessControlSubjectType,
        subjectId: string,
        mutation: AssignmentMutation): Promise<void>;
}

/**
 * Shared by Position/User Role assignment
 */
export interface RoleAssignmentService {
    getAssignedRoleIds(
        subjectType: RoleAssignableSubjectType,
        subjectId: string): Promise<string[]>;
    assignRoles(
        subjectType: RoleAssignableSubjectType,
        subjectId: string,
        mutation: AssignmentMutation): Promise<void>;
}

/**
 * One granted or revoked item (a permission or a role) inside an `AuditLogChangeDetail` group
 */
export interface AuditLogChangeItem {
    id: string;
    displayName: string;
}

/**
 * One row of a subject's permission/role change history
 */
export interface AuditLogEntry {
    id: string;
    changeTime: string;
    actorName: string | null;
    permissionGrantedCount: number;
    permissionRevokedCount: number;
    roleGrantedCount: number;
    roleRevokedCount: number;
}

/**
 * The full grant/revoke breakdown for one `AuditLogEntry`, fetched on demand when its row is expanded
 */
export interface AuditLogChangeDetail {
    id: string;
    changeTime: string;
    actorName: string | null;
    grantedPermissions: AuditLogChangeItem[];
    revokedPermissions: AuditLogChangeItem[];
    grantedRoles: AuditLogChangeItem[];
    revokedRoles: AuditLogChangeItem[];
}

/**
 * Optional
 */
export interface AuditLogService {
    list(
        subjectType: AccessControlSubjectType,
        subjectId: string,
        request: CriteriaRequest): Promise<PaginatedResult<AuditLogEntry>>;
    getDetail(
        subjectType: AccessControlSubjectType,
        subjectId: string,
        entryId: string): Promise<AuditLogChangeDetail | null>;
}

/**
 * The full adapter surface a consuming application provides to `<AccessControlProvider>`
 */
export interface AccessControlServices {
    roles: RoleService;
    assignments: PermissionAssignmentService;
    roleAssignments: RoleAssignmentService;
    auditLogs?: AuditLogService;
}
