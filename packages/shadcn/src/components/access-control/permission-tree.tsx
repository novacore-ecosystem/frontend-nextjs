"use client";

import { Ban, Lock } from "lucide-react";
import * as React from "react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/cn";
import { SearchInput } from "../composed/search-input";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "../ui/collapsible";
import { Tooltip } from "../ui/tooltip";
import type { PermissionGroup } from "./types";
import { matchesPermissionSearch } from "./permission-utils";

export interface PermissionTreeProps {
    groups: PermissionGroup[];
    /** Controlled */
    selectedIds: string[];
    onSelectedIdsChange: (ids: string[]) => void;
    /** Rendered checked and locked, with an "Inherited" indicator */
    inheritedIds?: string[];
    /** Rendered locked (not toggleable) with a "Not grantable by you" indicator */
    readOnlyIds?: string[];
    /** Catalog permission ids the tenant does NOT currently own */
    unavailableIds?: string[];
    /** Read-only mode */
    disabled?: boolean;
    className?: string;
}

/**
 * Grouped, searchable permission checkbox tree
 */
export function PermissionTree({
    groups,
    selectedIds,
    onSelectedIdsChange,
    inheritedIds = [],
    readOnlyIds = [],
    unavailableIds = [],
    disabled,
    className,
}: PermissionTreeProps) {
    const { t } = useTranslation();
    const [query, setQuery] = React.useState("");

    const selectedSet = React.useMemo(
        () => new Set(selectedIds),
        [selectedIds]);
    const inheritedSet = React.useMemo(
        () => new Set(inheritedIds),
        [inheritedIds]);
    const readOnlySet = React.useMemo(
        () => new Set(readOnlyIds),
        [readOnlyIds]);
    const unavailableSet = React.useMemo(
        () => new Set(unavailableIds),
        [unavailableIds]);
    /** `PermissionDefinition.status === "disabled"` ids -> their resolved reason */
    const disabledReasonById = React.useMemo(
        () => {
            const map = new Map<string, string | undefined>();
            for (const group of groups) {
                for (const permission of group.permissions) {
                    if (permission.status === "disabled")
                        map.set(permission.id, permission.disabledReason);
                }
            }
            return map;
        },
        [groups]);

    const filteredGroups = React.useMemo(
        () => {
            if (!query.trim()) return groups;
            return groups
                .map(group => ({
                    ...group,
                    permissions: group.permissions.filter(p =>
                        matchesPermissionSearch(p, query),
                    ),
                }))
                .filter(group => group.permissions.length > 0);
        },
        [groups, query]);

    function isLocked(id: string) {
        return (
            Boolean(disabled) ||
            inheritedSet.has(id) ||
            readOnlySet.has(id) ||
            disabledReasonById.has(id)
        );
    }

    function isChecked(id: string) {
        return selectedSet.has(id) || inheritedSet.has(id);
    }

    /**
     * Would adding `id` (it's currently unchecked) be creating a brand-new assignment to a permission the tenant doesn't own? Existing checked-but-unavailable ids are never blocked from being unchecked
     */
    function blockedByEntitlement(id: string) {
        return unavailableSet.has(id) && !selectedSet.has(id);
    }

    function toggle(id: string) {
        if (isLocked(id) || blockedByEntitlement(id)) return;
        onSelectedIdsChange(
            selectedSet.has(id)
                ? selectedIds.filter(x => x !== id)
                : [...selectedIds, id],
        );
    }

    function toggleGroup(group: PermissionGroup) {
        if (disabled) return;
        const toggleableIds = group.permissions
            .map(p => p.id)
            .filter(id => !isLocked(id));
        const allChecked =
            toggleableIds.length > 0 &&
            toggleableIds.every(id => selectedSet.has(id));
        if (allChecked) {
            onSelectedIdsChange(
                selectedIds.filter(id => !toggleableIds.includes(id)),
            );
        } else {
            const addableIds = toggleableIds.filter(
                id => !blockedByEntitlement(id),
            );
            onSelectedIdsChange([...new Set([...selectedIds, ...addableIds])]);
        }
    }

    function selectAll() {
        if (disabled) return;
        const allIds = groups
            .flatMap(g => g.permissions.map(p => p.id))
            .filter(id => !isLocked(id) && !blockedByEntitlement(id));
        onSelectedIdsChange([...new Set([...selectedIds, ...allIds])]);
    }

    function deselectAll() {
        if (disabled) return;
        const catalogIds = new Set(
            groups.flatMap(g => g.permissions.map(p => p.id)),
        );
        onSelectedIdsChange(
            selectedIds.filter(id => !catalogIds.has(id) || isLocked(id)),
        );
    }

    const totalCount = React.useMemo(
        () => groups.reduce((sum, g) => sum + g.permissions.length, 0),
        [groups]);
    const totalCheckedCount = React.useMemo(
        () =>
            groups.reduce(
                (sum, g) =>
                    sum + g.permissions.filter(p => isChecked(p.id)).length,
                0),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [groups, selectedSet, inheritedSet]);

    return (
        <div className={cn("flex flex-col gap-3", className)}>
            <div className="sticky top-0 z-10 flex flex-col gap-2 bg-card pb-2 sm:flex-row sm:items-center">
                <SearchInput
                    value={query}
                    onValueChange={setQuery}
                    placeholder={t("assignment.searchPlaceholder")}
                    className="flex-1"
                />
                <div className="flex items-center gap-2">
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                        {t(
"assignment.selectedCount",
{
                            selected: totalCheckedCount,
                            total: totalCount,
                        })}
                    </span>
                    {!disabled ? (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={selectAll}
                            >
                                {t("assignment.selectAll")}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={deselectAll}
                            >
                                {t("assignment.deselectAll")}
                            </Button>
                        </>
                    ) : null}
                </div>
            </div>

            {filteredGroups.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                    {t("assignment.empty")}
                </p>
            ) : (
                <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {filteredGroups.map(group => {
                        const groupIds = group.permissions.map(p => p.id);
                        const checkedCount = groupIds.filter(id =>
                            isChecked(id),
                        ).length;
                        const allChecked =
                            checkedCount > 0 &&
                            checkedCount === groupIds.length;
                        const someChecked = checkedCount > 0 && !allChecked;
                        return (
                            <Collapsible
                                key={group.category}
                                defaultOpen
                                className="p-3"
                            >
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        checked={
                                            allChecked
                                                ? true
                                                : someChecked
                                                  ? "indeterminate"
                                                  : false
                                        }
                                        onCheckedChange={() =>
                                            toggleGroup(group)
                                        }
                                        disabled={disabled}
                                        aria-label={group.categoryLabel}
                                    />
                                    <CollapsibleTrigger className="flex flex-1 items-center justify-between gap-2 text-left text-sm font-medium hover:text-foreground">
                                        <span>{group.categoryLabel}</span>
                                        <span className="text-xs font-normal text-muted-foreground">
                                            {checkedCount}/{groupIds.length}
                                        </span>
                                    </CollapsibleTrigger>
                                </div>
                                <CollapsibleContent className="mt-2 grid grid-cols-1 gap-1 pl-7 sm:grid-cols-2 xl:grid-cols-3">
                                    {group.permissions.map(permission => {
                                        const locked = isLocked(permission.id);
                                        const inherited = inheritedSet.has(
                                            permission.id,
                                        );
                                        const readOnly =
                                            !inherited &&
                                            readOnlySet.has(permission.id);
                                        const uiDisabled =
                                            !inherited &&
                                            !readOnly &&
                                            disabledReasonById.has(
                                                permission.id,
                                            );
                                        const checked = isChecked(
                                            permission.id,
                                        );
                                        const showEntitlementIndicator =
                                            !inherited &&
                                            !readOnly &&
                                            !uiDisabled &&
                                            unavailableSet.has(permission.id);
                                        const interactive =
                                            !locked &&
                                            !blockedByEntitlement(
                                                permission.id,
                                            );
                                        return (
                                            <label
                                                key={permission.id}
                                                data-permission-id={
                                                    permission.id
                                                }
                                                className={cn(
                                                    "flex items-start gap-2 rounded-md px-2 py-1.5 text-sm",
                                                    interactive &&
                                                        "cursor-pointer hover:bg-accent/50")}
                                            >
                                                <Checkbox
                                                    checked={checked}
                                                    onCheckedChange={() =>
                                                        toggle(permission.id)
                                                    }
                                                    disabled={!interactive}
                                                    className="mt-0.5"
                                                />
                                                <span className="flex-1">
                                                    <span className="flex items-center gap-1.5">
                                                        {permission.displayName}
                                                        {inherited ||
                                                        readOnly ? (
                                                            <PermissionInheritanceIndicator
                                                                kind={
                                                                    inherited
                                                                        ? "inherited"
                                                                        : "readOnly"
                                                                }
                                                            />
                                                        ) : uiDisabled ? (
                                                            <PermissionDisabledIndicator
                                                                reason={disabledReasonById.get(
                                                                    permission.id,
                                                                )}
                                                            />
                                                        ) : showEntitlementIndicator ? (
                                                            <PermissionEntitlementIndicator />
                                                        ) : null}
                                                    </span>
                                                </span>
                                            </label>
                                        );
                                    })}
                                </CollapsibleContent>
                            </Collapsible>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export function PermissionInheritanceIndicator({
    kind,
}: {
    kind: "inherited" | "readOnly";
}) {
    const { t } = useTranslation();
    const label = t(
        kind === "inherited" ? "assignment.inherited" : "assignment.readOnly",
    );
    return (
        <Tooltip content={label}>
            <Lock
                className="size-3 shrink-0 text-muted-foreground"
                aria-label={label}
            />
        </Tooltip>
    );
}

/**
 * Shown on a `PermissionDefinition.status === "disabled"` permission
 */
export function PermissionDisabledIndicator({ reason }: { reason?: string }) {
    const { t } = useTranslation();
    const label = reason ?? t("assignment.disabledDefaultReason");
    return (
        <Tooltip content={label}>
            <Ban
                className="size-3 shrink-0 text-muted-foreground"
                aria-label={label}
            />
        </Tooltip>
    );
}

/**
 * Shown on a permission the tenant doesn't currently own
 */
export function PermissionEntitlementIndicator() {
    const { t } = useTranslation();
    const label = t("assignment.unavailable");
    return (
        <Tooltip content={label}>
            <Ban
                className="size-3 shrink-0 text-amber-600 dark:text-amber-500"
                aria-label={label}
            />
        </Tooltip>
    );
}
