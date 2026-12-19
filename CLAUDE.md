# OpenWolf

@.wolf/OPENWOLF.md

This project uses OpenWolf for context management. Read and follow .wolf/OPENWOLF.md every session. Check .wolf/cerebrum.md before generating code. Check .wolf/anatomy.md before reading files.


# CLAUDE.md

pnpm workspace with the Next.js packages of NovaCore. Usage is in `README.md`.

## Layout

- `packages/next`: sessions, API proxy, middleware, provider, hooks; no UI
- `packages/shadcn`: components and theme; runtime wiring only in `src/nova`
- `packages/mui`: components on MUI, not connected to the runtime
- `apps/playground`: demo of the UI packages

## Rules

- Logic an app needs regardless of its UI library goes in `packages/next`
- Tokens never reach the browser, except through the realtime token route
- New texts are added in `en`, `vi` and `zh-CN` together; placeholders are `{{name}}`
- `@novacore-ecosystem/frontend-foundation` is a peer dependency, linked from the sibling folder in development: build it before typechecking here

## Commands

```bash
pnpm install
pnpm -r typecheck
pnpm -r test
pnpm -r build
pnpm format
```
