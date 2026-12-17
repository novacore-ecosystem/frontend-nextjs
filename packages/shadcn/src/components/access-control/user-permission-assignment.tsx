"use client";

import type { CriteriaFilter } from "@novacore/frontend-foundation";
import { History, X } from "lucide-react";
import * as React from "react";
import { useTranslation } from "../../i18n";
import { useDebouncedValue } from "../../hooks/use-debounced-value";
import {
    DataTable,
    fromPaginatedResult,
    type DataTableColumn,
} from "../admin/data-table";
import { HowTo } from "../admin/how-to";
import { AdminPage, PageHeader, Toolbar } from "../admin/page";
import { ConfirmDialog } from "../composed/confirm-dialog";
import { SearchInput } from "../composed/search-input";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import {
    useAccessControlService,
    useAccessControlServices,
} from "./access-control-provider";
import { PermissionAssignment } from "./permission-assignment";
import { PermissionAuditDialog } from "./permission-audit-dialog";
import { PermissionTree } from "./permission-tree";
import {
    deriveUnavailablePermissionIds,
    matchesPermissionSearch,
} from "./permission-utils";
import { SubjectQuickReviewDialog } from "./subject-quick-review-dialog";
import { useTenantEntitlement } from "./tenant-entitlement-provider";
import { usePermissionCatalog } from "./use-permission-catalog";
import { UserRoleAssignment } from "./user-role-assignment";
import type {
    PermissionDefinition,
    PermissionRecord,
    RoleRecord,
    SubjectOption,
    SubjectSearchProvider,
} from "./types";

/** `UserPermissionAssignment`'s bulk section operates in one of two mutually exclusive modes — see that component's doc comment for the safety rationale behind keeping revoke deliberately narrower (one permission only) than grant (any number of roles/permissions). */
type BulkMode = "grant" | "revoke";

const PAGE_SIZE = 10;
const ROLE_FETCH_PAGE_SIZE = 200;

export interface UserPermissionAssignmentFilterRenderProps {
    filters: CriteriaFilter[];
    onFiltersChange: (filters: CriteriaFilter[]) => void;
}

export interface UserPermissionAssignmentProps {
    /** The application's permission catalog — same one passed to `PermissionManagement`/`RoleManagement`/`PositionManagement`. */
    permissions: PermissionDefinition[];
    /** The application's user/member search adapter — see `SubjectSearchProvider`. Not part of `AccessControlServices`: user/member search varies too much per application to standardize into the shared provider. */
    subjectProvider: SubjectSearchProvider;
    /**
     * Escape hatch for application-specific filter UI (e.g. department/status/tenant dropdowns)
     * without embedding any of that into this module. This component owns the `filters` state and
     * threads it into every `subjectProvider.search()` call; the application only supplies the
     * controls.
     */
    renderFilters?: (
        props: UserPermissionAssignmentFilterRenderProps,
    ) => React.ReactNode;
    /**
     * When supplied, rendered as a plain link next to the single-selected user's inline editor,
     * pointing at the application's route for `UserAuthorizationDetail` (e.g.
     * `(id) => \`/access-control/user-permissions/${id}\``). A plain `<a>`, not `next/link` —
     * this package stays router-agnostic.
     */
    getDetailHref?: (subjectId: string) => string;
    breadcrumb?: React.ReactNode;
    className?: string;
}

/**
 * The complete User Permission Assignment page: server-side searchable, paginated user/member
 * selection (one, many, or a dynamically searched group), managing both Roles and Direct
 * Permissions from the same catalog/selectors Role/Position management use.
 *
 * Deliberately kept out of any User Management page — assigning authorization is an access-control
 * concern, not a user-CRUD concern (see `docs/access-control.md`).
 *
 * Selection semantics: **one subject selected** reuses `UserRoleAssignment`/`PermissionAssignment`
 * directly (full load-current-state/edit/save per tab, identical to Role/Position), plus an
 * optional link to the full `UserAuthorizationDetail` page. **Multiple subjects selected** shows a
 * Grant/Revoke mode toggle:
 * - **Grant** (default) — an additive grant across both Roles and Direct Permissions in one
 *   combined action: checked roles/permissions are added on top of each selected subject's
 *   existing roles/permissions, never revoking anything a subject already held.
 * - **Revoke** — deliberately narrower than grant: exactly one Direct Permission, chosen from
 *   this application's own catalog, removed from whichever selected subjects currently hold it.
 *   Diff-based like every other mutation in this module (see `docs/access-control.md`'s "Grant/
 *   revoke semantics") — a subject who doesn't hold the chosen permission is left untouched, not
 *   force-revoked, and nothing outside this app's declared `permissions` catalog is ever
 *   inspected. Roles have no bulk-revoke here (only Direct Permissions) — revoking a Role from
 *   many subjects at once is a materially different, larger action than revoking one permission,
 *   and isn't part of this pass.
 */
export function UserPermissionAssignment({
    permissions,
    subjectProvider,
    renderFilters,
    getDetailHref,
    breadcrumb,
    className,
}: UserPermissionAssignmentProps) {
    const { t } = useTranslation();
    const roleService = useAccessControlService("roles");
    const assignments = useAccessControlService("assignments");
    const roleAssignments = useAccessControlService("roleAssignments");
    const { auditLogs } = useAccessControlServices();
    const entitlement = useTenantEntitlement();

    const [query, setQuery] = React.useState("");
    const debouncedQuery = useDebouncedValue(query, 300);
    const [filters, setFilters] = React.useState<CriteriaFilter[]>([]);
    const [pageNumber, setPageNumber] = React.useState(1);
    const [rows, setRows] = React.useState<SubjectOption[]>([]);
    const [totalRows, setTotalRows] = React.useState(0);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const [roles, setRoles] = React.useState<RoleRecord[]>([]);
    const [roleQuery, setRoleQuery] = React.useState("");

    const [selected, setSelected] = React.useState<Map<string, SubjectOption>>(
        new Map(),
    );
    const [bulkMode, setBulkMode] = React.useState<BulkMode>("grant");
    const [draftPermissionIds, setDraftPermissionIds] = React.useState<
        string[]
    >([]);
    const [draftRoleIds, setDraftRoleIds] = React.useState<string[]>([]);
    const [revokePermissionId, setRevokePermissionId] = React.useState<
        string | null
    >(null);
    const [revokeQuery, setRevokeQuery] = React.useState("");
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [applying, setApplying] = React.useState(false);
    const [applyError, setApplyError] = React.useState<string | null>(null);
    const [applySuccess, setApplySuccess] = React.useState(false);
    const [quickReviewSubject, setQuickReviewSubject] =
        React.useState<SubjectOption | null>(null);
    const [auditSubject, setAuditSubject] =
        React.useState<SubjectOption | null>(null);

    const { groups, recordsById } = usePermissionCatalog(permissions);
    const unavailableIds = React.useMemo(
        () =>
            deriveUnavailablePermissionIds(
                permissions.map(p => p.id),
                entitlement),
        [permissions, entitlement]);
    const revokeCandidates = React.useMemo(
        () =>
            [...recordsById.values()].filter(record =>
                matchesPermissionSearch(record, revokeQuery),
            ),
        [recordsById, revokeQuery]);

    const load = React.useCallback(
        async () => {
            setLoading(true);
            setError(null);
            try {
                const result = await subjectProvider.search({
                    keyword: debouncedQuery || undefined,
                    filters,
                    page: pageNumber,
                    pageSize: PAGE_SIZE,
                });
                const adapted = fromPaginatedResult(result);
                setRows(adapted.data);
                setTotalRows(adapted.pagination.totalRows);
            } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
            } finally {
                setLoading(false);
            }
        },
        [subjectProvider, debouncedQuery, filters, pageNumber]);

    React.useEffect(
        () => {
            void load();
        },
        [load]);

    React.useEffect(
        () => {
            setPageNumber(1);
        },
        [debouncedQuery, filters]);

    React.useEffect(
        () => {
            let cancelled = false;
            void roleService
                .getList({ pageSize: ROLE_FETCH_PAGE_SIZE })
                .then(result => {
                    if (!cancelled) setRoles(result.items);
                });
            return () => {
                cancelled = true;
            };
        },
        [roleService]);

    function handleSelectedRowIdsChange(ids: string[]) {
        const idSet = new Set(ids);
        setSelected(prev => {
            const next = new Map(prev);
            for (const row of rows) {
                if (idSet.has(row.id)) next.set(row.id, row);
                else next.delete(row.id);
            }
            return next;
        });
    }

    function clearSelection() {
        setSelected(new Map());
        setBulkMode("grant");
        setDraftPermissionIds([]);
        setDraftRoleIds([]);
        setRevokePermissionId(null);
        setRevokeQuery("");
        setApplySuccess(false);
    }

    async function handleApplyGrant() {
        // Purely additive — every selected subject's existing roles/permissions (including anything
        // outside this application's own catalog) are left alone; `revoke` is always empty here. No
        // need to fetch each subject's current state first, since a grant-only mutation doesn't
        // depend on it.
        const subjectIds = [...selected.keys()];
        await Promise.all(
            subjectIds.map(async subjectId => {
                await Promise.all([
                    draftPermissionIds.length > 0
                        ? assignments.assignPermissions(
"user",
subjectId,
{
                              grant: draftPermissionIds,
                              revoke: [],
                          })
                        : Promise.resolve(),
                    draftRoleIds.length > 0
                        ? roleAssignments.assignRoles(
"user",
subjectId,
{
                              grant: draftRoleIds,
                              revoke: [],
                          })
                        : Promise.resolve(),
                ]);
            }),
        );
        setDraftPermissionIds([]);
        setDraftRoleIds([]);
    }

    async function handleApplyRevoke() {
        if (!revokePermissionId) return;
        // Diff-based, per `docs/access-control.md`'s "Grant/revoke semantics": check each selected
        // subject's *actual current* assignment first, and only call `assignPermissions` (with this
        // one explicit id in `revoke`, nothing else) for subjects who genuinely hold it — a subject
        // who doesn't hold it is left completely untouched, never force-revoked "just in case."
        const subjectIds = [...selected.keys()];
        const holderIds = await Promise.all(
            subjectIds.map(async subjectId => {
                const assigned = await assignments.getAssignedPermissions(
                    "user",
                    subjectId);
                return assigned.permissionIds.includes(revokePermissionId)
                    ? subjectId
                    : null;
            }),
        );
        const targets = holderIds.filter((id): id is string => id !== null);
        await Promise.all(
            targets.map(subjectId =>
                assignments.assignPermissions(
                    "user",
                    subjectId,
                    {
                        grant: [],
                        revoke: [revokePermissionId],
                    }),
            ),
        );
        setRevokePermissionId(null);
    }

    async function handleApply() {
        setApplying(true);
        setApplyError(null);
        try {
            if (bulkMode === "revoke") await handleApplyRevoke();
            else await handleApplyGrant();
            setConfirmOpen(false);
            setApplySuccess(true);
        } catch (err) {
            setApplyError(err instanceof Error ? err.message : String(err));
        } finally {
            setApplying(false);
        }
    }

    const columns: DataTableColumn<SubjectOption>[] = [
        { id: "displayName", header: t("userPermissions.columns.name") },
        {
            id: "secondaryText",
            header: t("userPermissions.columns.secondary"),
            cell: row => row.secondaryText ?? "—",
            className: "text-muted-foreground",
        },
        {
            id: "roles",
            header: t("userPermissions.columns.roles"),
            cell: row =>
                row.roleNames && row.roleNames.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                        {row.roleNames.map(name => (
                            <Badge key={name} variant="secondary">
                                {name}
                            </Badge>
                        ))}
                    </div>
                ) : (
                    <span className="text-muted-foreground">—</span>
                ),
        },
        {
            id: "permissions",
            header: t("userPermissions.columns.permissions"),
            cell: row =>
                row.totalPermissionCount != null ? (
                    <div>
                        <p className="font-medium">
                            {row.totalPermissionCount}
                        </p>
                        {row.directPermissionCount != null &&
                        row.rolePermissionCount != null ? (
                            <p className="text-xs text-muted-foreground">
                                {t(
                                    "userPermissions.columns.permissionBreakdown",
                                    {
                                        direct: row.directPermissionCount,
                                        fromRoles: row.rolePermissionCount,
                                    })}
                            </p>
                        ) : null}
                    </div>
                ) : (
                    <span className="text-muted-foreground">—</span>
                ),
        },
        {
            id: "quickActions",
            header: "",
            className: "w-1 text-right",
            cell: row => (
                <div className="flex justify-end gap-1">
                    {auditLogs ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-label={t("auditLog.trigger")}
                            onClick={() => setAuditSubject(row)}
                        >
                            <History className="h-4 w-4" />
                        </Button>
                    ) : null}
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setQuickReviewSubject(row)}
                    >
                        {t("quickReview.trigger")}
                    </Button>
                </div>
            ),
        },
    ];

    const filteredRoles = React.useMemo(
        () => {
            const needle = roleQuery.trim().toLowerCase();
            if (!needle) return roles;
            return roles.filter(
                role =>
                    role.name.toLowerCase().includes(needle) ||
                (role.description?.toLowerCase().includes(needle) ?? false),
            );
        },
        [roles, roleQuery]);

    const roleColumns: DataTableColumn<RoleRecord>[] = [
        { id: "name", header: t("roleAssignment.columns.name") },
        {
            id: "description",
            header: t("roleAssignment.columns.description"),
            cell: row => row.description ?? "—",
        },
        {
            id: "permissionCount",
            header: t("roleAssignment.columns.permissionCount"),
            cell: row => row.permissionCount ?? "—",
            className: "w-1 text-right",
        },
    ];

    const revokeColumns: DataTableColumn<PermissionRecord>[] = [
        {
            id: "permission",
            header: t("permissions.columns.permission"),
            cell: row => (
                <div data-permission-id={row.id}>
                    <p className="font-medium">{row.displayName}</p>
                    {row.description ? (
                        <p className="text-xs text-muted-foreground">
                            {row.description}
                        </p>
                    ) : null}
                </div>
            ),
        },
        {
            id: "category",
            header: t("permissions.columns.category"),
            className: "capitalize",
        },
    ];

    function handleDraftRoleIdsChange(ids: string[]) {
        const idSet = new Set(ids);
        const visibleIds = new Set(filteredRoles.map(role => role.id));
        setDraftRoleIds(prev => {
            const kept = prev.filter(
                id => !visibleIds.has(id) || idSet.has(id),
            );
            const added = [...idSet].filter(id => !kept.includes(id));
            return [...kept, ...added];
        });
    }

    const selectedIds = React.useMemo(
        () => rows.filter(row => selected.has(row.id)).map(row => row.id),
        [rows, selected]);
    const selectedCount = selected.size;
    const singleSelectedId =
        selectedCount === 1 ? [...selected.keys()][0] : undefined;
    const singleSelectedSubject = singleSelectedId
        ? selected.get(singleSelectedId)
        : undefined;
    const selectedRoleRowIds = filteredRoles
        .filter(role => draftRoleIds.includes(role.id))
        .map(role => role.id);

    // Review-panel pills — resolved from data already loaded for the tree/table above (the full
    // `roles` catalog and the permission catalog's `recordsById`), never a new fetch.
    const roleNameById = React.useMemo(
        () => new Map(roles.map(role => [role.id, role.name])),
        [roles]);
    const draftRolePills = React.useMemo(
        () =>
            draftRoleIds.map(id => ({ id, label: roleNameById.get(id) ?? id })),
        [draftRoleIds, roleNameById]);
    const draftPermissionPills = React.useMemo(
        () =>
            draftPermissionIds.map(id => ({
                id,
                label: recordsById.get(id)?.displayName ?? id,
            })),
        [draftPermissionIds, recordsById]);

    function selectSubjectForEditing(subject: SubjectOption) {
        setSelected(new Map([[subject.id, subject]]));
    }

    return (
        <AdminPage className={className}>
            <PageHeader
                title={t("userPermissions.title")}
                description={t("userPermissions.description")}
                breadcrumb={breadcrumb}
            />
            <Toolbar>
                <SearchInput
                    value={query}
                    onValueChange={setQuery}
                    placeholder={t("userPermissions.searchPlaceholder")}
                    className="max-w-sm"
                />
                {renderFilters?.({ filters, onFiltersChange: setFilters })}
            </Toolbar>

            {selectedCount > 0 ? (
                <div className="flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm">
                    <span>
                        {t(
"userPermissions.selectedCount",
{
                            count: selectedCount,
                        })}
                    </span>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto"
                        onClick={clearSelection}
                    >
                        {t("userPermissions.clearSelection")}
                    </Button>
                </div>
            ) : null}

            <DataTable
                data={rows}
                columns={columns}
                getRowId={row => row.id}
                loading={loading}
                error={error ?? undefined}
                onRetry={() => void load()}
                emptyMessage={t("userPermissions.empty")}
                pagination={{ pageNumber, pageSize: PAGE_SIZE, totalRows }}
                onPaginationChange={next => setPageNumber(next.pageNumber)}
                selectable
                selectedRowIds={selectedIds}
                onSelectedRowIdsChange={handleSelectedRowIdsChange}
            />

            {selectedCount === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    {t("userPermissions.noneSelected")}
                </p>
            ) : selectedCount === 1 && singleSelectedId ? (
                <div className="flex flex-col gap-3">
                    {singleSelectedSubject &&
                    (singleSelectedSubject.roleNames ||
                        singleSelectedSubject.directPermissionCount != null) ? (
                        <p className="text-xs text-muted-foreground">
                            {t(
"userPermissions.summary.chip",
{
                                roles:
                                    singleSelectedSubject.roleNames?.length ??
                                    "—",
                                direct:
                                    singleSelectedSubject.directPermissionCount ??
                                    "—",
                            })}
                        </p>
                    ) : null}
                    <Tabs defaultValue="roles">
                        <TabsList>
                            <TabsTrigger value="roles">
                                {t("userPermissions.tabs.roles")}
                            </TabsTrigger>
                            <TabsTrigger value="directPermissions">
                                {t("userPermissions.tabs.directPermissions")}
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="roles">
                            <UserRoleAssignment userId={singleSelectedId} />
                        </TabsContent>
                        <TabsContent value="directPermissions">
                            <PermissionAssignment
                                permissions={permissions}
                                subjectType="user"
                                subjectId={singleSelectedId}
                            />
                        </TabsContent>
                    </Tabs>
                    {getDetailHref ? (
                        <a
                            href={getDetailHref(singleSelectedId)}
                            className="text-sm font-medium text-primary hover:underline"
                        >
                            {t("userPermissions.viewDetail")}
                        </a>
                    ) : null}
                </div>
            ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-medium">
                                    {t(
"userPermissions.bulk.title",
{
                                        count: selectedCount,
                                    })}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                    {bulkMode === "grant"
                                        ? t("userPermissions.bulk.description")
                                        : t(
                                              "userPermissions.bulk.revoke.description",
                                          )}
                                </p>
                            </div>
                            <div className="inline-flex shrink-0 rounded-md border border-border p-0.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        bulkMode === "grant"
                                            ? "primary"
                                            : "ghost"
                                    }
                                    onClick={() => {
                                        setBulkMode("grant");
                                        setApplySuccess(false);
                                    }}
                                >
                                    {t("userPermissions.bulk.mode.grant")}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        bulkMode === "revoke"
                                            ? "primary"
                                            : "ghost"
                                    }
                                    onClick={() => {
                                        setBulkMode("revoke");
                                        setApplySuccess(false);
                                    }}
                                >
                                    {t("userPermissions.bulk.mode.revoke")}
                                </Button>
                            </div>
                        </div>

                        {bulkMode === "grant" ? (
                            <Tabs defaultValue="roles">
                                <TabsList>
                                    <TabsTrigger value="roles">
                                        {t("userPermissions.tabs.roles")}
                                    </TabsTrigger>
                                    <TabsTrigger value="directPermissions">
                                        {t(
                                            "userPermissions.tabs.directPermissions",
                                        )}
                                    </TabsTrigger>
                                </TabsList>
                                <TabsContent
                                    value="roles"
                                    className="flex flex-col gap-3"
                                >
                                    <SearchInput
                                        value={roleQuery}
                                        onValueChange={setRoleQuery}
                                        placeholder={t(
                                            "roleAssignment.searchPlaceholder",
                                        )}
                                    />
                                    <DataTable
                                        data={filteredRoles}
                                        columns={roleColumns}
                                        getRowId={row => row.id}
                                        emptyMessage={t("roleAssignment.empty")}
                                        selectable
                                        selectedRowIds={selectedRoleRowIds}
                                        onSelectedRowIdsChange={
                                            handleDraftRoleIdsChange
                                        }
                                    />
                                </TabsContent>
                                <TabsContent value="directPermissions">
                                    <PermissionTree
                                        groups={groups}
                                        selectedIds={draftPermissionIds}
                                        onSelectedIdsChange={
                                            setDraftPermissionIds
                                        }
                                        unavailableIds={unavailableIds}
                                    />
                                </TabsContent>
                            </Tabs>
                        ) : (
                            <div className="flex flex-col gap-3">
                                <SearchInput
                                    value={revokeQuery}
                                    onValueChange={setRevokeQuery}
                                    placeholder={t(
                                        "userPermissions.bulk.revoke.searchPlaceholder",
                                    )}
                                />
                                <DataTable
                                    data={revokeCandidates}
                                    columns={revokeColumns}
                                    getRowId={row => row.id}
                                    emptyMessage={t(
                                        "userPermissions.bulk.revoke.empty",
                                    )}
                                    selectable
                                    selectedRowIds={
                                        revokePermissionId
                                            ? [revokePermissionId]
                                            : []
                                    }
                                    onSelectedRowIdsChange={ids =>
                                        setRevokePermissionId(
                                            ids[ids.length - 1] ?? null,
                                        )
                                    }
                                />
                            </div>
                        )}

                        {applySuccess ? (
                            <p className="text-sm text-primary">
                                {bulkMode === "grant"
                                    ? t("userPermissions.bulk.assigned")
                                    : t("userPermissions.bulk.revoke.revoked")}
                            </p>
                        ) : null}
                        <div className="flex justify-end">
                            <Button
                                onClick={() => {
                                    setApplyError(null);
                                    setApplySuccess(false);
                                    setConfirmOpen(true);
                                }}
                                disabled={
                                    bulkMode === "grant"
                                        ? draftPermissionIds.length === 0 &&
                                          draftRoleIds.length === 0
                                        : !revokePermissionId
                                }
                            >
                                {bulkMode === "grant"
                                    ? t("userPermissions.bulk.assign")
                                    : t("userPermissions.bulk.revoke.trigger")}
                            </Button>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/30 p-4 lg:sticky lg:top-4">
                        <h4 className="text-sm font-medium">
                            {t("userPermissions.bulk.review.title")}
                        </h4>
                        {bulkMode === "grant" ? (
                            <>
                                <div>
                                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                        {t(
                                            "userPermissions.bulk.review.rolesLabel",
                                        )}
                                    </p>
                                    {draftRolePills.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">
                                            —
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-1.5">
                                            {draftRolePills.map(pill => (
                                                <RemovablePill
                                                    key={pill.id}
                                                    label={pill.label}
                                                    onRemove={() =>
                                                        setDraftRoleIds(prev =>
                                                            prev.filter(
                                                                id =>
                                                                    id !==
                                                                    pill.id,
                                                            ),
                                                        )
                                                    }
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                        {t(
                                            "userPermissions.bulk.review.permissionsLabel",
                                        )}
                                    </p>
                                    {draftPermissionPills.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">
                                            —
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-1.5">
                                            {draftPermissionPills.map(pill => (
                                                <RemovablePill
                                                    key={pill.id}
                                                    label={pill.label}
                                                    onRemove={() =>
                                                        setDraftPermissionIds(
                                                            prev =>
                                                                prev.filter(
                                                                    id =>
                                                                        id !==
                                                                        pill.id,
                                                                ),
                                                        )
                                                    }
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {draftRolePills.length === 0 &&
                                draftPermissionPills.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        {t("userPermissions.bulk.review.empty")}
                                    </p>
                                ) : null}
                            </>
                        ) : (
                            <div>
                                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                    {t(
                                        "userPermissions.bulk.review.revokeLabel",
                                    )}
                                </p>
                                {revokePermissionId ? (
                                    <RemovablePill
                                        label={
                                            recordsById.get(revokePermissionId)
                                                ?.displayName ??
                                            revokePermissionId
                                        }
                                        onRemove={() =>
                                            setRevokePermissionId(null)
                                        }
                                    />
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        {t("userPermissions.bulk.review.empty")}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <HowTo title={t("userPermissions.howTo.title")}>
                <p>{t("userPermissions.howTo.whatIs")}</p>
                <p>{t("userPermissions.howTo.singleVsBulk")}</p>
                <p>{t("userPermissions.howTo.notUserManagement")}</p>
            </HowTo>

            <ConfirmDialog
                open={confirmOpen}
                onOpenChange={open => {
                    setConfirmOpen(open);
                    if (!open) setApplyError(null);
                }}
                title={
                    bulkMode === "grant"
                        ? t("userPermissions.bulk.confirmTitle")
                        : t("userPermissions.bulk.revoke.confirmTitle")
                }
                description={
                    bulkMode === "grant"
                        ? t(
"userPermissions.bulk.confirmDescription",
{
                              permissionCount: draftPermissionIds.length,
                              roleCount: draftRoleIds.length,
                              subjectCount: selectedCount,
                          })
                        : t(
"userPermissions.bulk.revoke.confirmDescription",
{
                              permission: revokePermissionId
                                  ? (recordsById.get(revokePermissionId)
                                        ?.displayName ?? revokePermissionId)
                                  : "",
                              subjectCount: selectedCount,
                          })
                }
                confirmLabel={
                    bulkMode === "grant"
                        ? t("userPermissions.bulk.confirmButton")
                        : t("userPermissions.bulk.revoke.confirmButton")
                }
                loading={applying}
                error={applyError}
                onConfirm={() => void handleApply()}
            />

            {quickReviewSubject ? (
                <SubjectQuickReviewDialog
                    open={quickReviewSubject !== null}
                    onOpenChange={open => {
                        if (!open) setQuickReviewSubject(null);
                    }}
                    subject={quickReviewSubject}
                    permissions={permissions}
                    roles={roles}
                    onEditPermissions={() =>
                        selectSubjectForEditing(quickReviewSubject)
                    }
                />
            ) : null}

            {auditSubject ? (
                <PermissionAuditDialog
                    open={auditSubject !== null}
                    onOpenChange={open => {
                        if (!open) setAuditSubject(null);
                    }}
                    subjectType="user"
                    subjectId={auditSubject.id}
                    subjectLabel={auditSubject.displayName}
                />
            ) : null}
        </AdminPage>
    );
}

/** One removable pill in the bulk grant/revoke review panel — clicking the `X` un-checks the underlying role/permission via the caller's own draft-state setter (see `UserPermissionAssignment`'s review panel). */
function RemovablePill({
    label,
    onRemove,
}: {
    label: string;
    onRemove: () => void;
}) {
    return (
        <Badge variant="secondary" className="gap-1 py-0.5 pr-1">
            <span>{label}</span>
            <button
                type="button"
                onClick={onRemove}
                aria-label={label}
                className="rounded-full p-0.5 text-muted-foreground hover:bg-background/60 hover:text-foreground"
            >
                <X className="h-3 w-3" />
            </button>
        </Badge>
    );
}
