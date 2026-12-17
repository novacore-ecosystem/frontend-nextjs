"use client";

import * as React from "react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/cn";
import { EmptyState, ErrorState, LoadingState } from "../admin/states";
import { FormActions } from "../composed/form-field";
import { Button } from "../ui/button";
import { useAccessControlService } from "./access-control-provider";
import { deriveUnavailablePermissionIds } from "./permission-utils";
import { PermissionTree } from "./permission-tree";
import { useTenantEntitlement } from "./tenant-entitlement-provider";
import { usePermissionCatalog } from "./use-permission-catalog";
import type {
    AccessControlSubjectType,
    AssignedPermissions,
    PermissionDefinition,
} from "./types";

export interface PermissionAssignmentProps {
    /** The application's permission catalog — the same one passed to `PermissionManagement`/`RoleManagement`/`PositionManagement`. */
    permissions: PermissionDefinition[];
    subjectType: AccessControlSubjectType;
    subjectId: string;
    /** Locks every checkbox and hides Save/Cancel — for a view-only audit surface. */
    readOnly?: boolean;
    /** Called after a successful save with the newly assigned permission ids. */
    onSaved?: (permissionIds: string[]) => void;
    className?: string;
}

/**
 * The one reusable permission-assignment surface behind `RolePermissionAssignment`/
 * `PositionPermissionAssignment`/`UserPermissionAssignment`'s single-subject path — owns
 * assignment loading, catalog resolution (via `resolvePermissionCatalog`), selection state,
 * inherited/read-only overlays, dirty-state tracking, and save/cancel. Not coupled to Role
 * specifically: `subjectType`/`subjectId` is the entire per-subject API surface.
 */
export function PermissionAssignment({
    permissions,
    subjectType,
    subjectId,
    readOnly,
    onSaved,
    className,
}: PermissionAssignmentProps) {
    const { t } = useTranslation();
    const assignments = useAccessControlService("assignments");
    const entitlement = useTenantEntitlement();

    const catalogIds = React.useMemo(
        () => new Set(permissions.map(p => p.id)),
        [permissions]);
    const { groups } = usePermissionCatalog(permissions);
    const unavailableIds = React.useMemo(
        () =>
            deriveUnavailablePermissionIds(
                permissions.map(p => p.id),
                entitlement),
        [permissions, entitlement]);
    const [assigned, setAssigned] = React.useState<AssignedPermissions | null>(
        null,
    );
    const [draftIds, setDraftIds] = React.useState<string[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [saving, setSaving] = React.useState(false);
    const [saveError, setSaveError] = React.useState<string | null>(null);

    const load = React.useCallback(
        async () => {
            setLoading(true);
            setError(null);
            try {
                const assignedPermissions =
                await assignments.getAssignedPermissions(
                    subjectType,
                    subjectId);
                setAssigned(assignedPermissions);
                setDraftIds(assignedPermissions.permissionIds);
            } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
            } finally {
                setLoading(false);
            }
        },
        [assignments, subjectType, subjectId]);

    React.useEffect(
        () => {
            void load();
        },
        [load]);

    const dirty = React.useMemo(
        () => {
            if (!assigned) return false;
            const before = new Set(assigned.permissionIds);
            const after = new Set(draftIds);
            if (before.size !== after.size) return true;
            for (const id of before) if (!after.has(id)) return true;
            return false;
        },
        [assigned, draftIds]);

    async function handleSave() {
        if (!assigned) return;
        setSaving(true);
        setSaveError(null);
        try {
            // Compute the explicit delta scoped to this host's own `permissions` catalog only — an id
            // outside `catalogIds` (granted by a different application) is never inspected here, so it
            // can never end up in `grant`/`revoke` regardless of what `draftIds` happens to contain.
            // This is the actual safety boundary, not just careful bookkeeping in `draftIds`.
            const beforeInScope = new Set(
                assigned.permissionIds.filter(id => catalogIds.has(id)),
            );
            const afterInScope = new Set(
                draftIds.filter(id => catalogIds.has(id)),
            );
            const grant = [...afterInScope].filter(
                id => !beforeInScope.has(id),
            );
            const revoke = [...beforeInScope].filter(
                id => !afterInScope.has(id),
            );

            await assignments.assignPermissions(
                subjectType,
                subjectId,
                {
                    grant,
                    revoke,
                });

            const newPermissionIds = [
                ...assigned.permissionIds.filter(id => !catalogIds.has(id)),
                ...afterInScope,
            ];
            setAssigned({ ...assigned, permissionIds: newPermissionIds });
            setDraftIds(newPermissionIds);
            onSaved?.(newPermissionIds);
        } catch (err) {
            setSaveError(err instanceof Error ? err.message : String(err));
        } finally {
            setSaving(false);
        }
    }

    function handleCancel() {
        if (assigned) setDraftIds(assigned.permissionIds);
        setSaveError(null);
    }

    if (loading) return <LoadingState />;
    if (error)
        return <ErrorState description={error} onRetry={() => void load()} />;
    if (groups.length === 0)
        return <EmptyState description={t("assignment.empty")} />;

    const subjectLabel = t(`assignment.subjectLabels.${subjectType}`);

    return (
        <div className={cn("flex flex-col gap-4", className)}>
            <div>
                <h3 className="text-sm font-medium">{t("assignment.title")}</h3>
                <p className="text-sm text-muted-foreground">
                    {t("assignment.description", { subject: subjectLabel })}
                </p>
            </div>

            <PermissionTree
                groups={groups}
                selectedIds={draftIds}
                onSelectedIdsChange={setDraftIds}
                inheritedIds={assigned?.inheritedPermissionIds}
                readOnlyIds={assigned?.readOnlyPermissionIds}
                unavailableIds={unavailableIds}
                disabled={readOnly}
            />

            {saveError ? (
                <p role="alert" className="text-sm text-destructive">
                    {saveError}
                </p>
            ) : null}

            {!readOnly ? (
                <FormActions className="justify-between">
                    <p className="text-xs text-muted-foreground">
                        {dirty ? t("assignment.unsavedChanges") : null}
                    </p>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleCancel}
                            disabled={!dirty || saving}
                        >
                            {t("assignment.cancel")}
                        </Button>
                        <Button
                            type="button"
                            onClick={() => void handleSave()}
                            loading={saving}
                            disabled={!dirty}
                        >
                            {t("assignment.save")}
                        </Button>
                    </div>
                </FormActions>
            ) : null}
        </div>
    );
}
