# Spin Compose Spec

## Route

- `/spin/compose` is the single canonical case builder entrypoint.
- The page is guarded by the `auth` middleware and uses the shared compose flow.

## Panels

- Header: compact title, short description, and the `equal odds` badge.
- Case preview: selected count, active count, and the result/reveal state.
- Controls: promo/gift code input, quote, and the primary spin action.
- Catalog panel: selected items with include/exclude/remove actions and a shortcut to the catalog.

## Data Flow

- Page state lives in `useSpinComposePage`.
- Products and AB flags load once through the existing canonical bootstrap.
- The UI only renders the shared compose flow; there is no separate mock or alternate compose branch.

## Non-Goals

- No duplicate compose implementation.
- No secondary tips panel or decorative chrome.
- No demo/MVP branding in the compose surface.
