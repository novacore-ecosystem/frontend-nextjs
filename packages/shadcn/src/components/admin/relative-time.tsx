"use client";

import * as React from "react";
import {
    formatDateTime,
    parseDateInput,
    relativeTime,
    type DateInput,
} from "@novacore-ecosystem/frontend-foundation";
import { useTranslation } from "../../i18n";
import { cn } from "../../lib/cn";
import { useRelativeTimeTick } from "../../lib/relative-time-clock";
import { Tooltip } from "../ui/tooltip";

export type RelativeTimeMode = "relative" | "absolute";

export interface RelativeTimeProps {
    /** The instant to display */
    date: DateInput | null | undefined;
    /** Which representation leads */
    mode?: RelativeTimeMode;
    /** BCP 47 locale tag forwarded to `Intl` */
    locale?: string;
    /** Reveals the alternate representation in a tooltip on hover/focus */
    showTooltip?: boolean;
    /** `"auto"` (default) keeps the label live via a single app-wide shared tick */
    updateInterval?: "auto" | false;
    /** Rendered when `date` is missing or invalid, instead of throwing */
    fallback?: React.ReactNode;
    className?: string;
}

function tryParse(date: DateInput | null | undefined): Date | null {
    if (date === null || date === undefined) return null;
    try {
        return parseDateInput(date);
    } catch {
        return null;
    }
}

/**
 * Displays a timestamp as relative ("2 hours ago") or absolute ("Aug 16
 */
export function RelativeTime({
    date,
    mode = "relative",
    locale,
    showTooltip = true,
    updateInterval = "auto",
    fallback = "—",
    className,
}: RelativeTimeProps) {
    const { locale: contextLocale } = useTranslation();
    const effectiveLocale = locale ?? contextLocale;
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);
    useRelativeTimeTick(mounted && updateInterval === "auto");

    const parsed = tryParse(date);
    if (!parsed) {
        return <span className={className}>{fallback}</span>;
    }

    const isoInstant = parsed.toISOString();
    const absoluteText = formatDateTime(parsed, { locale: effectiveLocale });
    const relativeText = mounted
        ? relativeTime(parsed, { locale: effectiveLocale })
        : absoluteText;
    const primaryText = mode === "relative" ? relativeText : absoluteText;
    const alternateText = mode === "relative" ? absoluteText : relativeText;

    const timeEl = (
        <time
            dateTime={isoInstant}
            aria-label={`${relativeText}, ${absoluteText}`}
            tabIndex={showTooltip ? 0 : undefined}
            className={cn(
                "cursor-default underline decoration-dotted decoration-muted-foreground/40 underline-offset-4 transition-colors",
                "hover:decoration-foreground focus-visible:decoration-foreground focus-visible:outline-none",
                "motion-reduce:transition-none",
                className)}
        >
            {primaryText}
        </time>
    );

    return showTooltip ? (
        <Tooltip content={alternateText}>{timeEl}</Tooltip>
    ) : (
        timeEl
    );
}
