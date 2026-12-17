import type * as React from "react";

export type NotificationStatus = "read" | "unread";

/**
 * The shape this module renders
 */
export interface NotificationItem {
    id: string;
    title: string;
    description?: string;
    createdAt: string;
    status: NotificationStatus;
    /** Used by the default `getRenderKey` to look up a `renderConfig` entry */
    category?: string;
}

export interface NotificationRenderComponentProps<
    T extends NotificationItem = NotificationItem,
> {
    notification: T;
}

/**
 * Per-type/category override for how one notification's title and/or description render
 */
export interface NotificationTypeRenderConfig<
    T extends NotificationItem = NotificationItem,
> {
    title?: React.ComponentType<NotificationRenderComponentProps<T>> | null;
    description?: React.ComponentType<NotificationRenderComponentProps<T>>;
}

export type NotificationRenderRegistry<
    T extends NotificationItem = NotificationItem,
> = Record<string, NotificationTypeRenderConfig<T>>;
