import * as React from "react";
import { cn } from "../../lib/cn";
import type { NotificationItem, NotificationRenderRegistry } from "./types";

export interface NotificationItemContentProps<
    T extends NotificationItem = NotificationItem,
> {
    notification: T;
    /** Keyed by `getRenderKey(notification)` */
    renderConfig?: NotificationRenderRegistry<T>;
    /** Resolves which `renderConfig` entry applies to `notification` */
    getRenderKey?: (notification: T) => string;
    /** `"row"` (default) clamps the description to 2 lines for a scannable list */
    variant?: "row" | "detail";
    className?: string;
}

/**
 * The one place a notification's title and description are resolved and rendered
 */
export function NotificationItemContent<
    T extends NotificationItem = NotificationItem,
>({
    notification,
    renderConfig,
    getRenderKey = item => item.category ?? "",
    variant = "row",
    className,
}: NotificationItemContentProps<T>) {
    const config = renderConfig?.[getRenderKey(notification)];

    // `config.title` unset -> default text. Explicit `null` -> no title div at all. A component -> custom title content.
    const TitleComponent = config?.title;
    const titleSuppressed = TitleComponent === null;

    const DescriptionComponent = config?.description;
    const hasDescriptionContent =
        Boolean(DescriptionComponent) || Boolean(notification.description);

    return (
        <div className={cn("flex flex-col gap-0.5", className)}>
            {titleSuppressed ? null : (
                <div
                    className={cn(
                        variant === "row"
                            ? "truncate text-sm font-medium"
                            : "text-sm font-semibold",
                    )}
                >
                    {TitleComponent ? (
                        <TitleComponent notification={notification} />
                    ) : (
                        notification.title
                    )}
                </div>
            )}
            {hasDescriptionContent ? (
                <div
                    className={cn(
                        "whitespace-pre-wrap text-sm",
                        variant === "row"
                            ? "line-clamp-2 text-muted-foreground"
                            : "text-foreground")}
                >
                    {DescriptionComponent ? (
                        <DescriptionComponent notification={notification} />
                    ) : (
                        notification.description
                    )}
                </div>
            ) : null}
        </div>
    );
}
