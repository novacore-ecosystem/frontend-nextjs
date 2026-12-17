# NovaCore frontend for Next.js

| Package | Contents |
|---|---|
| `@novacore/frontend-next` | Sessions, API proxy, middleware, provider and UI-free hooks |
| `@novacore/frontend-next-shadcn` | Components, theme, admin layout, configuration editor |
| `@novacore/frontend-next-mui` | Components on MUI; not connected to the runtime yet |

`@novacore/frontend-foundation` `^0.2.0` is a peer dependency of all three.

## Set up an app

### 1. Config

```ts
// nova.config.ts
import { defineAppConfig } from "@novacore/frontend-foundation/config";

export const config = defineAppConfig({
    app: { name: "Shop", id: "shop" },
    api: {
        services: {
            accounts: "/api/accounts",
            tenancy: "/api/tenancy",
            notifications: "/api/notifications",
        },
    },
    bootstrap: { enabled: true },
    i18n: { locales: ["vi", "en"], defaultLocale: "vi" },
    theme: { color: "violet" },
});

export const options = {
    gatewayUrl: process.env.GATEWAY_URL!,
    cookieSecret: process.env.COOKIE_SECRET!,
    clientKey: process.env.CLIENT_KEY,
    secureCookies: process.env.NODE_ENV === "production",
};
```

### 2. Server, route and middleware

```ts
// nova.server.ts
import { createNovaServer } from "@novacore/frontend-next/server";
import { config, options } from "./nova.config";

export const nova = createNovaServer(config, options);
```

```ts
// app/api/nova/[...path]/route.ts
import { nova } from "@/nova.server";

export const { GET, POST, PUT, PATCH, DELETE } = nova.handlers;
```

```ts
// middleware.ts
import { createNovaMiddleware } from "@novacore/frontend-next/middleware";
import { config as app, options } from "./nova.config";

export default createNovaMiddleware(app, options);
```

### 3. Provider

```tsx
// app/providers.tsx
"use client";

import type { NovaState } from "@novacore/frontend-next/server";
import { NovaUiProvider } from "@novacore/frontend-next-shadcn/nova";
import { config } from "@/nova.config";

export function Providers({
    state,
    children,
}: {
    state: NovaState;
    children: React.ReactNode;
}) {
    return (
        <NovaUiProvider config={config} state={state}>
            {children}
        </NovaUiProvider>
    );
}
```

```tsx
// app/layout.tsx
import "@novacore/frontend-next-shadcn/styles.css";
import { nova } from "@/nova.server";
import { Providers } from "./providers";

export default async function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    const state = await nova.getState();
    return (
        <html lang={state.locale}>
            <body>
                <Providers state={state}>{children}</Providers>
            </body>
        </html>
    );
}
```

An app without the shadcn package uses `NovaProvider` from `@novacore/frontend-next/client` with the same props.

## Hooks

From `@novacore/frontend-next/client`:

| Hook | Returns |
|---|---|
| `useSession` | `user`, `isAuthenticated`, `login`, `logout`, `reload` |
| `usePermission` | Checks against the signed-in user |
| `useT` | `t(key, values)`; bootstrap overrides win |
| `useLocale` | `locale`, `locales`, `setLocale`, for a language switcher |
| `useThemeMode` | Light, dark or system, persisted |
| `useApi(service)` | HTTP client that goes through the proxy |
| `useAppSetting` | A value from bootstrap |
| `useFeature` | A feature flag |
| `useFormat` | Date and number formatting in the active locale |
| `useErrorMessage` | Text of a caught error |
| `useNotifications` | Feed, unread count, read and archive actions |

## How a session works

- Sign-in goes to the app's own route, which calls the backend and stores both tokens in encrypted `httpOnly` cookies that expire with the tokens
- Middleware renews an expiring access token before the page renders
- `getState` loads the user once per request on the server, so the first HTML already contains it
- Browser calls go to `/api/nova/<service>/...`; the route attaches the token

## Configuration editor

```tsx
"use client";

import { useApi } from "@novacore/frontend-next/client";
import {
    ConfigurationWorkspace,
    createAppConfigurationService,
} from "@novacore/frontend-next-shadcn/configuration";
import { useMemo } from "react";

export function AppConfigurationPage({ appId }: { appId: string }) {
    const api = useApi("tenancy");
    const service = useMemo(
        () => createAppConfigurationService(api, appId),
        [api, appId]);
    return <ConfigurationWorkspace service={service} />;
}
```

- `createTenantAppConfigurationService(api, tenantAppId)` edits what one tenant overrides
- Built-in sections: branding, registration, theme, text overrides, raw JSON
- A new form section is data, no new component:

```ts
import {
    defaultConfigurationSections,
    type ConfigurationSection,
} from "@novacore/frontend-next-shadcn/configuration";

const checkout: ConfigurationSection = {
    id: "checkout",
    group: "Commerce",
    title: "Checkout",
    source: "configuration",
    fields: [
        { path: "checkout.guest", type: "boolean", label: "Guest checkout" },
    ],
};

export const sections = [...defaultConfigurationSections, checkout];
```

- `service.loadResource` is optional. Without it the editor asks before it replaces stored content of a language

## Development

```bash
pnpm install
pnpm -r typecheck
pnpm -r test
pnpm -r build
pnpm format
```
