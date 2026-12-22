# 2026-12-001 Locked secret input with enter-new flow
- Status: done
- Created: 2026-12-22
- Done: 2026-12-22
- Commit: -

## Goal
SecretField: shows the masked value locked; an explicit 'Enter new value' action unlocks an empty input plus confirmation; only then the field counts as changed and is sent.

## Where
packages/shadcn/src/components (form)

## Reuse check
Check existing inputs/forms in the shadcn package.

## Notes
Depends on foundation 2026-12-002. Console task 2026-12-009 uses it.

Done 2026-12-22: `SecretField` (components/composed/secret-field: render, `useSecretField`, types, index). Locked masked input + "Enter new value"; unlocked = new value typed twice; `onChange(value)` fires only when both match and are non-empty, else `undefined`; "Keep current value" drops it. Labels are props (English defaults). 4 tests pass (tests/secret-field). tsc clean, dist rebuilt. Environment note: the WSL build/test needed the linux esbuild/rollup binaries added next to the Windows ones in the git-ignored node_modules (pnpm store); the vitest run takes ~3 min on /mnt/d.
