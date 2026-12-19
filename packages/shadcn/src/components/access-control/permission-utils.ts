import type { Translator } from "@novacore-ecosystem/frontend-foundation";
import type {
    PermissionDefinition,
    PermissionGroup,
    PermissionRecord,
    TenantEntitlementState,
} from "./types";

/**
 * The flat `id -> PermissionRecord` shape alongside the hierarchical `PermissionGroup[]` shape
 */
export interface NormalizedPermissionCatalog {
    groups: PermissionGroup[];
    recordsById: ReadonlyMap<string, PermissionRecord>;
}

/**
 * `id.split(":")[0]`
 */
export function derivePermissionCategory(id: string): string {
    const separatorIndex = id.indexOf(":");
    return separatorIndex > 0 ? id.slice(0, separatorIndex) : id;
}

/**
 * Resolves a translation key via `t`
 */
function resolveOrFallback(
    key: string | undefined,
    fallback: string,
    t: Translator): string {
    if (!key) return fallback;
    const resolved = t(key);
    return resolved === key ? fallback : resolved;
}

/**
 * Same as resolveOrFallback but returns `undefined` instead of a fallback string
 */
function resolveOptional(
    key: string | undefined,
    t: Translator): string | undefined {
    if (!key) return undefined;
    const resolved = t(key);
    return resolved === key ? undefined : resolved;
}

/**
 * Turns the consuming application's static `PermissionDefinition[]` catalog into the render-ready `PermissionGroup[]` shape `PermissionTree`/`PermissionManagement` consume
 */
export function resolvePermissionCatalog(
    definitions: PermissionDefinition[],
    t: Translator): PermissionGroup[] {
    const sorted = [...definitions].sort((a, b) => {
        const orderA = a.order ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.order ?? Number.MAX_SAFE_INTEGER;
        return orderA !== orderB ? orderA - orderB : a.id.localeCompare(b.id);
    });

    const byGroup = new Map<
        string,
        { label: string; permissions: PermissionRecord[] }
    >();
    for (const definition of sorted) {
        if (definition.status === "hidden") continue;

        const group =
            definition.group ?? derivePermissionCategory(definition.id);
        const status = definition.status ?? "enabled";
        const record: PermissionRecord = {
            id: definition.id,
            category: group,
            displayName: t(definition.translationKey),
            description: resolveOptional(
                definition.descriptionTranslationKey,
                t),
            status,
            disabledReason:
                status === "disabled"
                    ? resolveOptional(
                          definition.disabledReasonTranslationKey,
                          t)
                    : undefined,
        };
        const bucket = byGroup.get(group);
        if (bucket) bucket.permissions.push(record);
        else
            byGroup.set(
                group,
                {
                    label: resolveOrFallback(
                        definition.groupTranslationKey,
                        group,
                        t),
                    permissions: [record],
                });
    }

    return [...byGroup.entries()]
        .map(([category, { label, permissions }]) => ({
            category,
            categoryLabel: label,
            permissions,
        }))
        .sort((a, b) => a.categoryLabel.localeCompare(b.categoryLabel));
}

/**
 * Resolves once per distinct `(definitions, t)` pair
 */
export function resolveNormalizedPermissionCatalog(
    definitions: PermissionDefinition[],
    t: Translator): NormalizedPermissionCatalog {
    let byTranslator = catalogCache.get(definitions);
    if (!byTranslator) {
        byTranslator = new Map();
        catalogCache.set(definitions, byTranslator);
    }

    const cached = byTranslator.get(t);
    if (cached) return cached;

    const groups = resolvePermissionCatalog(definitions, t);
    const recordsById = new Map<string, PermissionRecord>();
    for (const group of groups) {
        for (const record of group.permissions)
            recordsById.set(record.id, record);
    }

    const normalized: NormalizedPermissionCatalog = { groups, recordsById };
    byTranslator.set(t, normalized);
    return normalized;
}

const catalogCache = new WeakMap<
    PermissionDefinition[],
    Map<Translator, NormalizedPermissionCatalog>
>();

/**
 * Which of `catalogIds` the tenant does NOT currently own, per `entitlement`
 */
export function deriveUnavailablePermissionIds(
    catalogIds: string[],
    entitlement: TenantEntitlementState): string[] {
    if (
        entitlement.status !== "ready" ||
        entitlement.entitledPermissionIds === "all"
    )
        return [];
    const entitled = new Set(entitlement.entitledPermissionIds);
    return catalogIds.filter(id => !entitled.has(id));
}

/**
 * Annotates already-resolved `PermissionRecord`s with `entitled`, given the tenant's current entitlement
 */
export function annotateEntitlement(
    records: PermissionRecord[],
    entitlement: TenantEntitlementState): PermissionRecord[] {
    if (entitlement.status === "error")
        return records.map(record => ({
            ...record,
            entitled: "unknown" as const,
        }));
    if (entitlement.status === "loading") return records;
    if (entitlement.entitledPermissionIds === "all")
        return records.map(record => ({ ...record, entitled: true as const }));
    const entitled = new Set(entitlement.entitledPermissionIds);
    return records.map(record => ({
        ...record,
        entitled: entitled.has(record.id),
    }));
}

/**
 * Case-insensitive match against a permission's id/displayName/description
 */
export function matchesPermissionSearch(
    record: PermissionRecord,
    query: string): boolean {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return (
        record.id.toLowerCase().includes(needle) ||
        record.displayName.toLowerCase().includes(needle) ||
        (record.description?.toLowerCase().includes(needle) ?? false)
    );
}
