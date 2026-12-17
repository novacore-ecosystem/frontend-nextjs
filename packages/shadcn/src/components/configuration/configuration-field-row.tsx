"use client";

import * as React from "react";
import { useTranslation } from "../../i18n";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, type SelectOption } from "../ui/select";
import { hexToHsl, hslToHex } from "./color-value";
import type { ConfigurationField } from "./types";

const UNSET = "__unset";

interface ConfigurationFieldRowProps {
    field: ConfigurationField;
    value: unknown;
    disabled?: boolean;
    onChange: (value: unknown) => void;
}

export function ConfigurationFieldRow({
    field,
    value,
    disabled,
    onChange,
}: ConfigurationFieldRowProps) {
    const { t } = useTranslation();
    const id = React.useId();
    const isSet = value !== undefined && value !== null;

    return (
        <div className="grid gap-2 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:gap-6">
            <div className="space-y-1">
                <label htmlFor={id} className="text-sm font-medium">
                    {t(field.label)}
                </label>
                {field.description ? (
                    <p className="text-xs text-muted-foreground">
                        {t(field.description)}
                    </p>
                ) : null}
                <code className="block text-[11px] text-muted-foreground">
                    {field.path}
                </code>
            </div>
            <div className="flex items-start gap-2">
                <FieldInput
                    id={id}
                    field={field}
                    value={value}
                    disabled={disabled}
                    onChange={onChange}
                />
                {isSet && !disabled ? (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onChange(undefined)}
                    >
                        {t("configuration.clear")}
                    </Button>
                ) : null}
            </div>
        </div>
    );
}

function FieldInput({
    id,
    field,
    value,
    disabled,
    onChange,
}: ConfigurationFieldRowProps & { id: string }) {
    const { t } = useTranslation();

    if (field.type === "boolean" || field.type === "select") {
        const isBoolean = field.type === "boolean";
        const choices: SelectOption[] = isBoolean
            ? [
                  { value: "true", label: t("configuration.on") },
                  { value: "false", label: t("configuration.off") },
              ]
            : (field.options ?? []).map(x => ({
                  value: x.value,
                  label: t(x.label),
              }));
        const options = [
            { value: UNSET, label: t("configuration.notSet") },
            ...choices,
        ];
        const change = (next: string) => {
            if (next === UNSET) return onChange(undefined);
            onChange(isBoolean ? next === "true" : next);
        };

        return (
            <Select
                id={id}
                options={options}
                value={
                    value === undefined || value === null
                        ? UNSET
                        : String(value)
                }
                disabled={disabled}
                onValueChange={change}
            />
        );
    }

    const text = typeof value === "string" ? value : "";
    const input = (
        <Input
            id={id}
            type={field.type === "url" ? "url" : "text"}
            value={text}
            placeholder={field.placeholder ?? t("configuration.notSet")}
            disabled={disabled}
            onChange={e => onChange(e.target.value || undefined)}
        />
    );
    if (field.type !== "color") return input;

    return (
        <div className="flex flex-1 items-center gap-2">
            <input
                type="color"
                aria-label={t(field.label)}
                className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
                value={hslToHex(text) ?? "#000000"}
                disabled={disabled}
                onChange={e => onChange(hexToHsl(e.target.value))}
            />
            {input}
        </div>
    );
}
