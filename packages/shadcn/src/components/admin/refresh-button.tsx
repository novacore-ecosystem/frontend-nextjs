"use client";

import { RefreshCw } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";
import { Button, type ButtonProps } from "../ui/button";

/** Runs a click handler, then blocks further clicks for a few seconds */
export function useCooldown(seconds: number) {
    const [remaining, setRemaining] = React.useState(0);

    React.useEffect(() => {
        if (remaining <= 0) return;

        const timer = window.setTimeout(
            () => setRemaining((value) => value - 1),
            1000);
        return () => window.clearTimeout(timer);
    }, [remaining]);

    const start = React.useCallback(() => setRemaining(seconds), [seconds]);

    return { remaining, isCoolingDown: remaining > 0, start };
}

export interface RefreshButtonProps
    extends Omit<ButtonProps, "onClick" | "children"> {
    onRefresh: () => void;
    /** Visible text; icon only when omitted */
    label?: string;
    /** Seconds the button stays disabled after a click */
    cooldownSeconds?: number;
    /** True while the refetch is in flight */
    isRefreshing?: boolean;
}

/** Refresh button that counts down before it can be clicked again */
export function RefreshButton({
    onRefresh,
    label,
    cooldownSeconds = 3,
    isRefreshing,
    variant = "outline",
    size,
    className,
    ...props
}: RefreshButtonProps) {
    const { remaining, isCoolingDown, start } = useCooldown(cooldownSeconds);

    function handleClick() {
        if (isCoolingDown) return;

        start();
        onRefresh();
    }

    return (
        <Button
            type="button"
            variant={variant}
            size={size ?? (label ? "sm" : "icon")}
            className={cn(className)}
            disabled={isCoolingDown || isRefreshing}
            aria-label={label ?? "Refresh"}
            onClick={handleClick}
            {...props}
        >
            <RefreshCw className={cn(isRefreshing && "animate-spin")} />
            {label ? <span>{label}</span> : null}
            {isCoolingDown ? (
                <span className="tabular-nums text-muted-foreground">
                    {remaining}s
                </span>
            ) : null}
        </Button>
    );
}
