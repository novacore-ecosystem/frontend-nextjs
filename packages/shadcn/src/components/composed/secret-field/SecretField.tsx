"use client";

import { cn } from "../../../lib/cn";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import {
    DEFAULT_SECRET_FIELD_LABELS,
    type SecretFieldProps,
} from "./secret-field.types";
import { useSecretField } from "./useSecretField";

export function SecretField({
    id,
    maskedValue,
    onChange,
    labels,
    disabled,
    className,
}: SecretFieldProps) {
    const text = { ...DEFAULT_SECRET_FIELD_LABELS, ...labels };
    const field = useSecretField({ onChange });

    if (!field.isEditing) {
        return (
            <div className={cn("flex items-center gap-2", className)}>
                <Input id={id} value={maskedValue ?? ""} disabled readOnly />
                <Button
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    onClick={field.onEnterNew}
                >
                    {text.enterNew}
                </Button>
            </div>
        );
    }

    return (
        <div className={cn("grid gap-2", className)}>
            <Input
                id={id}
                type="password"
                autoComplete="new-password"
                placeholder={text.newValue}
                aria-label={text.newValue}
                value={field.value}
                disabled={disabled}
                onChange={e => field.onValueChange(e.target.value)}
            />
            <Input
                type="password"
                autoComplete="new-password"
                placeholder={text.confirmValue}
                aria-label={text.confirmValue}
                value={field.confirm}
                disabled={disabled}
                onChange={e => field.onConfirmChange(e.target.value)}
            />
            {field.isMismatch ? (
                <p role="alert" className="text-sm text-destructive">
                    {text.mismatch}
                </p>
            ) : null}
            <Button
                type="button"
                variant="ghost"
                className="justify-self-start"
                disabled={disabled}
                onClick={field.onCancel}
            >
                {text.cancel}
            </Button>
        </div>
    );
}
