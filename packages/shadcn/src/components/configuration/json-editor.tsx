"use client";

import * as React from "react";
import { useTranslation } from "../../i18n";
import { Textarea } from "../ui/textarea";
import { isSameJson, parseJsonObject } from "./json-values";
import type { JsonObject } from "./types";

interface JsonEditorProps {
    value: JsonObject;
    disabled?: boolean;
    onChange: (value: JsonObject) => void;
}

/**
 * Raw editor that only emits text which parses to an object
 */
export function JsonEditor({ value, disabled, onChange }: JsonEditorProps) {
    const { t } = useTranslation();
    const [text, setText] = React.useState(() => format(value));
    const emitted = React.useRef(value);

    // Outside changes only, so typing is not reformatted
    React.useEffect(
        () => {
            if (isSameJson(value, emitted.current)) return;
            emitted.current = value;
            setText(format(value));
        },
        [value]);

    const invalid = parseJsonObject(text) === null;
    const change = (next: string) => {
        setText(next);
        const parsed = parseJsonObject(next);
        if (!parsed) return;
        emitted.current = parsed;
        onChange(parsed);
    };

    return (
        <div className="space-y-2">
            <Textarea
                aria-label={t("configuration.sections.json")}
                aria-invalid={invalid}
                className="min-h-[24rem] font-mono text-xs"
                spellCheck={false}
                value={text}
                disabled={disabled}
                onChange={e => change(e.target.value)}
            />
            {invalid ? (
                <p role="alert" className="text-xs text-destructive">
                    {t("configuration.invalidJson")}
                </p>
            ) : null}
        </div>
    );
}

function format(value: JsonObject): string {
    return JSON.stringify(value, null, 4);
}
