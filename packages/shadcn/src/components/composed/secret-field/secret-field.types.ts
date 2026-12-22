export interface SecretFieldLabels {
    enterNew: string;
    cancel: string;
    newValue: string;
    confirmValue: string;
    mismatch: string;
}

export const DEFAULT_SECRET_FIELD_LABELS: SecretFieldLabels = {
    enterNew: "Enter new value",
    cancel: "Keep current value",
    newValue: "New value",
    confirmValue: "Confirm new value",
    mismatch: "Values do not match",
};

export interface SecretFieldProps {
    id?: string;
    /** Masked value from the server, shown locked */
    maskedValue?: string | null;
    /** Called with the new value once typed twice and equal; undefined when unchanged or incomplete */
    onChange: (newValue: string | undefined) => void;
    labels?: Partial<SecretFieldLabels>;
    disabled?: boolean;
    className?: string;
}
