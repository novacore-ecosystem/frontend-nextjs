"use client";

import * as React from "react";
import { isSameJson } from "./json-values";
import type {
    ConfigurationResource,
    ConfigurationService,
    ConfigurationTarget,
    JsonObject,
} from "./types";

interface ResourceDraft {
    /** Content as last loaded or saved */
    saved: ConfigurationResource;
    /** Content being edited */
    draft: ConfigurationResource;
}

type ResourceMap = Record<string, ResourceDraft>;

const RESOURCE_PARTS = ["configuration", "dictionary"] as const;

function toKey(language: string | null): string {
    return language ?? "";
}

function emptyResource(): ResourceDraft {
    return {
        saved: { configuration: {}, dictionary: {} },
        draft: { configuration: {}, dictionary: {} },
    };
}

export interface ConfigurationEditor {
    /** Loaded scope; null until the first load ends */
    target: ConfigurationTarget | null;
    /** Failure of the last load or save */
    error: unknown;
    /** Whether a save is running */
    saving: boolean;
    /** Settings being edited */
    settings: JsonObject;
    /** Language whose content is shown; null is the fallback */
    language: string | null;
    /** Languages that can be selected */
    languages: readonly (string | null)[];
    /** Content being edited for the selected language */
    resource: ConfigurationResource;
    /** Whether the content of the selected language is still loading */
    resourceLoading: boolean;
    /** Whether anything differs from the saved state */
    dirty: boolean;
    /** Stored languages whose content would be replaced without having been read */
    blindLanguages: readonly (string | null)[];
    setSettings(value: JsonObject): void;
    setResource(value: ConfigurationResource): void;
    selectLanguage(language: string | null): void;
    discard(): void;
    save(): Promise<void>;
    removeLanguage(): Promise<void>;
    reload(): Promise<void>;
}

/**
 * Draft state of one configuration scope
 */
export function useConfigurationEditor(
    service: ConfigurationService,
): ConfigurationEditor {
    const [target, setTarget] = React.useState<ConfigurationTarget | null>(
        null,
    );
    const [error, setError] = React.useState<unknown>(null);
    const [saving, setSaving] = React.useState(false);
    const [settings, setSettings] = React.useState<JsonObject>({});
    const [language, setLanguage] = React.useState<string | null>(null);
    const [resources, setResources] = React.useState<ResourceMap>({});

    const reload = React.useCallback(
        async () => {
            setError(null);
            try {
                const loaded = await service.load();
                setTarget(loaded);
                setSettings(loaded.settings);
                setResources({});
            } catch (e) {
                setError(e);
            }
        },
        [service]);

    React.useEffect(
        () => {
            void reload();
        },
        [reload]);

    const key = toKey(language);
    const current = resources[key];
    const isStored = target?.languages.includes(language) ?? false;
    const needsLoad = Boolean(service.loadResource) && isStored && !current;

    React.useEffect(
        () => {
            if (!needsLoad) return;

            let cancelled = false;
            const load = async () => {
                try {
                    const content = await service.loadResource!(language);
                    if (cancelled) return;
                    setResources(previous => ({
                        ...previous,
                        [key]: { saved: content, draft: content },
                    }));
                } catch (e) {
                    if (!cancelled) setError(e);
                }
            };
            void load();
            return () => {
                cancelled = true;
            };
        },
        [needsLoad, service, language, key]);

    const setResource = React.useCallback(
        (value: ConfigurationResource) =>
            setResources(previous => ({
                ...previous,
                [key]: { ...(previous[key] ?? emptyResource()), draft: value },
            })),
        [key]);

    const changes = React.useMemo(
        () => {
            const base = target?.settings ?? {};
            const roots = [
                ...new Set([...Object.keys(base), ...Object.keys(settings)]),
            ];
            const sections = roots
                .filter(root => !isSameJson(base[root], settings[root]))
                .map(root => [root, settings[root] ?? {}] as const);

            const languages = Object.entries(resources)
                .map(([resourceKey, value]) => {
                    const parts = RESOURCE_PARTS.filter(
                        part => !isSameJson(value.saved[part], value.draft[part]),
                    ).map(part => [part, value.draft[part]] as const);
                    return {
                        language: resourceKey || null,
                        parts: Object.fromEntries(
                            parts,
                        ) as Partial<ConfigurationResource>,
                    };
                })
                .filter(x => Object.keys(x.parts).length > 0);

            return { sections, languages };
        },
        [target, settings, resources]);

    const blindLanguages = React.useMemo(
        () => {
            if (service.loadResource) return [];
            const stored = target?.languages ?? [];
            return changes.languages
                .map(x => x.language)
                .filter(x => stored.includes(x));
        },
        [service, target, changes]);

    const save = React.useCallback(
        async () => {
            setSaving(true);
            setError(null);
            try {
                if (changes.sections.length > 0) {
                    const sections = Object.fromEntries(changes.sections);
                    await service.saveSettings(sections);
                }
                const writes = changes.languages.map(x =>
                    service.saveResource(x.language, x.parts),
                );
                await Promise.all(writes);

                const loaded = await service.load();
                setTarget(loaded);
                setSettings(loaded.settings);
                // Content that cannot be read back stays as it was typed
                setResources(previous => {
                    if (service.loadResource) return {};
                    const entries = Object.entries(previous).map(([k, x]) => [
                        k,
                        { saved: x.draft, draft: x.draft },
                    ]);
                    return Object.fromEntries(entries);
                });
            } catch (e) {
                setError(e);
            } finally {
                setSaving(false);
            }
        },
        [changes, service]);

    const removeLanguage = React.useCallback(
        async () => {
            setSaving(true);
            setError(null);
            try {
                await service.removeResource(language);
                const loaded = await service.load();
                setTarget(loaded);
                setResources(previous => {
                    const next = { ...previous };
                    delete next[key];
                    return next;
                });
            } catch (e) {
                setError(e);
            } finally {
                setSaving(false);
            }
        },
        [service, language, key]);

    const discard = React.useCallback(
        () => {
            setSettings(target?.settings ?? {});
            setResources(previous => {
                const entries = Object.entries(previous).map(([k, value]) => [
                    k,
                    { ...value, draft: value.saved },
                ]);
                return Object.fromEntries(entries);
            });
        },
        [target]);

    const languages = React.useMemo(
        () => {
            const stored = target?.languages ?? [];
            const edited = Object.keys(resources).map(x => x || null);
            return [...new Set([null, ...stored, ...edited, language])];
        },
        [target, resources, language]);

    return {
        target,
        error,
        saving,
        settings,
        language,
        languages,
        resource: (current ?? emptyResource()).draft,
        resourceLoading: needsLoad,
        dirty: changes.sections.length > 0 || changes.languages.length > 0,
        blindLanguages,
        setSettings,
        setResource,
        selectLanguage: setLanguage,
        discard,
        save,
        removeLanguage,
        reload,
    };
}
