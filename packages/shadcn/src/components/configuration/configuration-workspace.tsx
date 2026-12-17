"use client";

import { Plus } from "lucide-react";
import * as React from "react";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/cn";
import { ConfirmDialog } from "../composed/confirm-dialog";
import { SearchInput } from "../composed/search-input";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { ConfigurationFieldRow } from "./configuration-field-row";
import { DictionaryEditor } from "./dictionary-editor";
import { JsonEditor } from "./json-editor";
import { getPath, setPath } from "./json-values";
import { defaultConfigurationSections } from "./sections";
import type { ConfigurationSection, ConfigurationService } from "./types";
import {
    useConfigurationEditor,
    type ConfigurationEditor,
} from "./use-configuration-editor";

const DICTIONARY_ID = "dictionary";
const JSON_ID = "json";

interface NavigationEntry {
    id: string;
    group: string;
    title: string;
    description?: string;
    searchText: string;
}

export interface ConfigurationWorkspaceProps {
    /** Data access of the edited scope; keep the reference stable */
    service: ConfigurationService;
    /** Form sections, in navigation order */
    sections?: readonly ConfigurationSection[];
    /** Hides every way to change a value */
    readOnly?: boolean;
    /** Turns a failure into the text shown to the user */
    describeError?: (error: unknown) => string;
}

/**
 * Editor for the configuration of an app or of a tenant inside an app
 */
export function ConfigurationWorkspace({
    service,
    sections = defaultConfigurationSections,
    readOnly,
    describeError,
}: ConfigurationWorkspaceProps) {
    const { t } = useTranslation();
    const editor = useConfigurationEditor(service);
    const [activeId, setActiveId] = React.useState(
        sections[0]?.id ?? DICTIONARY_ID,
    );
    const [search, setSearch] = React.useState("");
    const [confirming, setConfirming] = React.useState<
        "save" | "remove" | null
    >(null);

    useLeaveWarning(editor.dirty);

    const entries = React.useMemo<NavigationEntry[]>(
        () => {
            const forms = sections.map(section => {
                const fields = section.fields.map(x => `${t(x.label)} ${x.path}`);
                return {
                    id: section.id,
                    group: t(section.group),
                    title: t(section.title),
                    description: section.description && t(section.description),
                    searchText: [t(section.title), ...fields].join(" "),
                };
            });
            const builtIn = [
                {
                    id: DICTIONARY_ID,
                    group: t("configuration.groups.content"),
                    title: t("configuration.sections.dictionary"),
                    description: t("configuration.sections.dictionaryDescription"),
                    searchText: t("configuration.sections.dictionary"),
                },
                {
                    id: JSON_ID,
                    group: t("configuration.groups.advanced"),
                    title: t("configuration.sections.json"),
                    description: t("configuration.sections.jsonDescription"),
                    searchText: t("configuration.sections.json"),
                },
            ];
            return [...forms, ...builtIn];
        },
        [sections, t]);

    const groups = React.useMemo(
        () => {
            const term = search.trim().toLowerCase();
            const matches = entries.filter(x =>
                x.searchText.toLowerCase().includes(term),
            );
            const names = [...new Set(matches.map(x => x.group))];
            return names.map(name => ({
                name,
                items: matches.filter(x => x.group === name),
            }));
        },
        [entries, search]);

    if (!editor.target) {
        return editor.error ? (
            <div role="alert" className="space-y-3 text-sm">
                <p className="text-destructive">
                    {describe(editor.error, describeError)}
                </p>
                <Button variant="outline" onClick={() => void editor.reload()}>
                    {t("configuration.retry")}
                </Button>
            </div>
        ) : (
            <Skeleton className="h-64 w-full" />
        );
    }

    const active = entries.find(x => x.id === activeId) ?? entries[0];
    const section = sections.find(x => x.id === active.id);
    const isLocalized = section?.source !== "settings";

    const requestSave = () => {
        if (editor.blindLanguages.length > 0) return setConfirming("save");
        void editor.save();
    };
    const confirm = async () => {
        const action = confirming;
        setConfirming(null);
        if (action === "remove") return editor.removeLanguage();
        return editor.save();
    };

    return (
        <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
            <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
                <SearchInput
                    value={search}
                    onValueChange={setSearch}
                    placeholder={t("configuration.search")}
                />
                <nav
                    aria-label={t("configuration.navigation")}
                    className="space-y-4"
                >
                    {groups.map(group => (
                        <div key={group.name} className="space-y-1">
                            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                {group.name}
                            </p>
                            {group.items.map(item => (
                                <button
                                    key={item.id}
                                    type="button"
                                    aria-current={
                                        item.id === active.id
                                            ? "page"
                                            : undefined
                                    }
                                    className={cn(
                                        "block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent",
                                        item.id === active.id &&
                                            "bg-accent font-medium text-accent-foreground")}
                                    onClick={() => setActiveId(item.id)}
                                >
                                    {item.title}
                                </button>
                            ))}
                        </div>
                    ))}
                </nav>
            </aside>

            <div className="min-w-0 space-y-4">
                <header className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                        <h2 className="text-lg font-semibold">
                            {active.title}
                        </h2>
                        {active.description ? (
                            <p className="text-sm text-muted-foreground">
                                {active.description}
                            </p>
                        ) : null}
                    </div>
                    <Badge variant="outline">
                        {t(
"configuration.revision",
{
                            revision: editor.target.revision,
                        })}
                    </Badge>
                </header>

                {isLocalized ? (
                    <LanguageBar
                        editor={editor}
                        readOnly={readOnly}
                        onRemove={() => setConfirming("remove")}
                    />
                ) : null}

                {editor.error ? (
                    <p role="alert" className="text-sm text-destructive">
                        {describe(editor.error, describeError)}
                    </p>
                ) : null}

                {isLocalized && editor.resourceLoading ? (
                    <Skeleton className="h-48 w-full" />
                ) : (
                    <SectionBody
                        key={`${active.id}:${editor.language ?? ""}`}
                        id={active.id}
                        section={section}
                        editor={editor}
                        disabled={readOnly || editor.saving}
                    />
                )}

                {editor.dirty && !readOnly ? (
                    <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 shadow-md">
                        <span className="text-sm">
                            {t("configuration.unsaved")}
                        </span>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                disabled={editor.saving}
                                onClick={editor.discard}
                            >
                                {t("configuration.discard")}
                            </Button>
                            <Button
                                loading={editor.saving}
                                onClick={requestSave}
                            >
                                {t("configuration.save")}
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>

            <ConfirmDialog
                open={confirming !== null}
                onOpenChange={open => !open && setConfirming(null)}
                title={
                    confirming === "remove"
                        ? t("configuration.removeLanguage.title")
                        : t("configuration.replace.title")
                }
                description={
                    confirming === "remove"
                        ? t("configuration.removeLanguage.description")
                        : t("configuration.replace.description")
                }
                confirmLabel={
                    confirming === "remove"
                        ? t("configuration.removeLanguage.confirm")
                        : t("configuration.replace.confirm")
                }
                cancelLabel={t("configuration.cancel")}
                onConfirm={confirm}
            />
        </div>
    );
}

function SectionBody({
    id,
    section,
    editor,
    disabled,
}: {
    id: string;
    section: ConfigurationSection | undefined;
    editor: ConfigurationEditor;
    disabled?: boolean;
}) {
    const { resource, setResource } = editor;

    if (id === DICTIONARY_ID) {
        return (
            <DictionaryEditor
                value={resource.dictionary}
                disabled={disabled}
                onChange={dictionary =>
                    setResource({
                        ...resource,
                        dictionary,
                    })
                }
            />
        );
    }
    if (!section) {
        return (
            <JsonEditor
                value={resource.configuration}
                disabled={disabled}
                onChange={configuration =>
                    setResource({
                        ...resource,
                        configuration,
                    })
                }
            />
        );
    }

    const isSettings = section.source === "settings";
    const document = isSettings ? editor.settings : resource.configuration;
    const change = (path: string, value: unknown) => {
        const next = setPath(document, path, value);
        if (isSettings) return editor.setSettings(next);
        setResource({ ...resource, configuration: next });
    };

    return (
        <div className="divide-y divide-border rounded-lg border border-border bg-card px-4">
            {section.fields.map(field => (
                <ConfigurationFieldRow
                    key={field.path}
                    field={field}
                    value={getPath(document, field.path)}
                    disabled={disabled}
                    onChange={value => change(field.path, value)}
                />
            ))}
        </div>
    );
}

function LanguageBar({
    editor,
    readOnly,
    onRemove,
}: {
    editor: ConfigurationEditor;
    readOnly?: boolean;
    onRemove: () => void;
}) {
    const { t } = useTranslation();
    const [code, setCode] = React.useState("");

    const isStored = editor.target?.languages.includes(editor.language);
    const add = (event: React.FormEvent) => {
        event.preventDefault();
        const next = code.trim();
        if (!next) return;
        editor.selectLanguage(next);
        setCode("");
    };

    return (
        <div className="flex flex-wrap items-center gap-2">
            {editor.languages.map(language => (
                <Button
                    key={language ?? ""}
                    size="sm"
                    variant={
                        language === editor.language ? "primary" : "outline"
                    }
                    aria-pressed={language === editor.language}
                    onClick={() => editor.selectLanguage(language)}
                >
                    {language ?? t("configuration.fallbackLanguage")}
                </Button>
            ))}
            {readOnly ? null : (
                <form onSubmit={add} className="flex items-center gap-1">
                    <Input
                        className="h-8 w-24"
                        value={code}
                        aria-label={t("configuration.addLanguage")}
                        placeholder="ja"
                        onChange={e => setCode(e.target.value)}
                    />
                    <Button
                        type="submit"
                        size="sm"
                        variant="ghost"
                        aria-label={t("configuration.addLanguage")}
                    >
                        <Plus className="h-4 w-4" />
                    </Button>
                </form>
            )}
            {isStored && !readOnly ? (
                <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto text-destructive"
                    disabled={editor.saving}
                    onClick={onRemove}
                >
                    {t("configuration.removeLanguage.action")}
                </Button>
            ) : null}
        </div>
    );
}

function describe(
    error: unknown,
    describeError: ((error: unknown) => string) | undefined): string {
    if (describeError) return describeError(error);
    return error instanceof Error ? error.message : String(error);
}

function useLeaveWarning(active: boolean) {
    React.useEffect(
        () => {
            if (!active) return;
            const warn = (event: BeforeUnloadEvent) => event.preventDefault();
            window.addEventListener("beforeunload", warn);
            return () => window.removeEventListener("beforeunload", warn);
        },
        [active]);
}
