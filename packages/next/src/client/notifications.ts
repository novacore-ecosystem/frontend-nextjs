import {
    createRealtimeClient,
    NotificationEndpoints,
    NotificationHub,
    type NotificationItem,
} from "@novacore-ecosystem/frontend-foundation";
import * as React from "react";
import { useApi, useErrorMessage } from "./hooks";
import { useNova } from "./provider";

export interface UseNotificationsOptions {
    /** Key in `api.services` of the notification service */
    service?: string;
    /** Key in `realtime.hubs` of the notification hub */
    hub?: string;
    /** Items per page */
    pageSize?: number;
}

async function fetchRealtimeToken(basePath: string): Promise<string | null> {
    const response = await fetch(
        `${basePath}/_realtime/token`,
        {
            method: "POST",
        });
    if (!response.ok) return null;
    const body = (await response.json()) as { token: string };
    return body.token;
}

/**
 * The signed-in user's notification feed, kept live when realtime is on
 */
export function useNotifications(options: UseNotificationsOptions = {}) {
    const { service = "notifications", hub = "notifications" } = options;
    const pageSize = options.pageSize ?? 20;
    const api = useApi(service);
    const toMessage = useErrorMessage();
    const { config, state } = useNova();

    const [items, setItems] = React.useState<readonly NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = React.useState(0);
    const [cursor, setCursor] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);

    const reload = React.useCallback(
        async () => {
            setError(null);
            try {
                const [page, count] = await Promise.all([
                    api.execute(NotificationEndpoints.list, { pageSize }),
                    api.execute(NotificationEndpoints.unreadCount),
                ]);
                setItems([...page.items]);
                setCursor(page.nextCursor ?? null);
                setUnreadCount(count);
            } catch (e) {
                setError(toMessage(e));
            } finally {
                setLoading(false);
            }
        },
        [api, pageSize, toMessage]);

    const loadMore = React.useCallback(
        async () => {
            if (!cursor) return;
            try {
                const page = await api.execute(
                    NotificationEndpoints.list,
                    {
                        cursor,
                        pageSize,
                    });
                setItems(current => [...current, ...page.items]);
                setCursor(page.nextCursor ?? null);
            } catch (e) {
                setError(toMessage(e));
            }
        },
        [api, cursor, pageSize, toMessage]);

    const mutate = React.useCallback(
        async (action: () => Promise<unknown>) => {
            try {
                await action();
                await reload();
            } catch (e) {
                setError(toMessage(e));
            }
        },
        [reload, toMessage]);

    const actions = React.useMemo(
        () => ({
            markRead: (id: string) =>
                mutate(() =>
                    api.execute(NotificationEndpoints.markRead, { id }),
                ),
            markAllRead: () =>
                mutate(() => api.execute(NotificationEndpoints.markAllRead)),
            archive: (id: string) =>
                mutate(() =>
                    api.execute(NotificationEndpoints.archive, { id }),
                ),
        }),
        [api, mutate]);

    React.useEffect(
        () => {
            void reload();
        },
        [reload]);

    const hubUrl = config.realtime.enabled
        ? config.realtime.hubs[hub]
        : undefined;
    React.useEffect(
        () => {
            if (!hubUrl) return;

            const client = createRealtimeClient({
                hubUrl,
                tokenProvider: {
                    getAccessToken: () => fetchRealtimeToken(state.basePath),
                },
            });
            const unsubscribe = client
                .forHub(NotificationHub)
                .subscribe("ReceiveNotification", () => void reload());
            client.connect().catch(e => setError(toMessage(e)));

            return () => {
                unsubscribe();
                void client.dispose();
            };
        },
        [hubUrl, state.basePath, reload, toMessage]);

    return {
        items,
        unreadCount,
        hasMore: cursor !== null,
        loading,
        error,
        reload,
        loadMore,
        ...actions,
    };
}
