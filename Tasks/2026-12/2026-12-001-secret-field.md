# 2026-12-001 Locked secret input with enter-new flow
- Status: open
- Created: 2026-12-22
- Done: -
- Commit: -

## Goal
SecretField: shows the masked value locked; an explicit 'Enter new value' action unlocks an empty input plus confirmation; only then the field counts as changed and is sent.

## Where
packages/shadcn/src/components (form)

## Reuse check
Check existing inputs/forms in the shadcn package.

## Notes
Depends on foundation 2026-12-002. Console task 2026-12-009 uses it.
