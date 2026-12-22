"use client";

import * as React from "react";

export interface UseSecretFieldInput {
    onChange: (newValue: string | undefined) => void;
}

/** A secret counts as changed only when typed twice and equal; locking again drops it */
export function useSecretField({ onChange }: UseSecretFieldInput) {
    const [isEditing, setIsEditing] = React.useState(false);
    const [value, setValue] = React.useState("");
    const [confirm, setConfirm] = React.useState("");

    const isMismatch = confirm.length > 0 && value !== confirm;

    const emit = (next: string, nextConfirm: string) => {
        const isReady = next.length > 0 && next === nextConfirm;
        onChange(isReady ? next : undefined);
    };

    return {
        isEditing,
        value,
        confirm,
        isMismatch,
        onEnterNew: () => setIsEditing(true),
        onCancel: () => {
            setIsEditing(false);
            setValue("");
            setConfirm("");
            onChange(undefined);
        },
        onValueChange: (next: string) => {
            setValue(next);
            emit(next, confirm);
        },
        onConfirmChange: (next: string) => {
            setConfirm(next);
            emit(value, next);
        },
    };
}
