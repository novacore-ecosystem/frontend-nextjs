"use client";

import { Plus, Trash2 } from "lucide-react";
import * as React from "react";
import { useTranslation } from "../../i18n";
import { SearchInput } from "../composed/search-input";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { flattenDictionary, unflattenDictionary } from "./json-values";
import type { JsonObject } from "./types";

const PAGE_SIZE = 50;

interface DictionaryEditorProps {
    value: JsonObject;
    disabled?: boolean;
    onChange: (value: JsonObject) => void;
}

/**
 * Key and text editor for the overrides of one language
 */
export function DictionaryEditor({
    value,
    disabled,
    onChange,
}: DictionaryEditorProps) {
    const { t } = useTranslation();
    const [search, setSearch] = React.useState("");
    const [newKey, setNewKey] = React.useState("");
    const [limit, setLimit] = React.useState(PAGE_SIZE);

    const flat = React.useMemo(() => flattenDictionary(value), [value]);
    const matches = React.useMemo(
        () => {
            const term = search.trim().toLowerCase();
            const entries = Object.entries(flat);
            return entries.filter(([key, text]) =>
                `${key}\n${text}`.toLowerCase().includes(term),
            );
        },
        [flat, search]);
    const visible = matches.slice(0, limit);

    const update = (next: Record<string, string>) =>
        onChange(unflattenDictionary(next));
    const remove = (key: string) => {
        const next = { ...flat };
        delete next[key];
        update(next);
    };

    const key = newKey.trim();
    const keys = Object.keys(flat);
    const conflicts = keys.some(
        x => x === key || x.startsWith(`${key}.`) || key.startsWith(`${x}.`),
    );
    const isValidKey = /^[^.\s]+(\.[^.\s]+)*$/.test(key);
    const canAdd = isValidKey && !conflicts;
    const add = (event: React.FormEvent) => {
        event.preventDefault();
        if (!canAdd) return;
        update({ ...flat, [key]: "" });
        setNewKey("");
        setSearch(key);
    };

    return (
        <div className="space-y-4">
            <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder={t("configuration.dictionary.search")}
            />

            {visible.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                    {t("configuration.dictionary.empty")}
                </p>
            ) : (
                <ul className="divide-y divide-border rounded-md border border-border">
                    {visible.map(([entryKey, text]) => (
                        <li
                            key={entryKey}
                            className="grid items-center gap-2 p-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto]"
                        >
                            <code className="break-all text-xs">
                                {entryKey}
                            </code>
                            <Input
                                aria-label={entryKey}
                                value={text}
                                disabled={disabled}
                                onChange={e =>
                                    update({
                                        ...flat,
                                        [entryKey]: e.target.value,
                                    })
                                }
                            />
                            <Button
                                variant="ghost"
                                size="sm"
                                disabled={disabled}
                                aria-label={`${t("configuration.dictionary.remove")} ${entryKey}`}
                                onClick={() => remove(entryKey)}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            {matches.length > limit ? (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLimit(limit + PAGE_SIZE)}
                >
                    {t(
"configuration.dictionary.more",
{
                        count: matches.length - limit,
                    })}
                </Button>
            ) : null}

            <form onSubmit={add} className="flex gap-2">
                <Input
                    value={newKey}
                    disabled={disabled}
                    placeholder={t("configuration.dictionary.newKey")}
                    onChange={e => setNewKey(e.target.value)}
                />
                <Button
                    type="submit"
                    variant="outline"
                    disabled={disabled || !canAdd}
                >
                    <Plus className="mr-1 h-4 w-4" />
                    {t("configuration.dictionary.add")}
                </Button>
            </form>
        </div>
    );
}
