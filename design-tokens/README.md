# Design tokens

One source of truth for the look of the **mobile app** (`client/`) and the **website** (`website/`):
colours (light and dark), spacing, font sizes and weights, corner radius, component sizes, fonts and shadows.

## Change a token

1. Edit `design-tokens/tokens.mjs`.
2. From the repo root run:

   ```bash
   node design-tokens/build.mjs
   ```

3. Commit `tokens.mjs` together with the regenerated files:
   - `client/src/theme/tokens.generated.ts`: used by `client/src/theme` (`useColors()`, `Spacing`, `Typography`, `BorderRadius`, `Fonts`, `Sizes`)
   - `website/app/tokens.generated.css`: CSS variables and the Tailwind theme
   - `website/lib/tokens.generated.ts`: the same values for website TypeScript

CI runs `node design-tokens/build.mjs --check` and fails if a generated file is out of date. Never edit them by hand.

## Using tokens on the website

Every app colour becomes a Tailwind colour in kebab-case: `bg-card`, `text-muted-foreground`,
`bg-button-primary text-on-button-primary`, `text-purple-accent`, and so on.

| App | Website |
| --- | --- |
| `BorderRadius.md` on buttons and inputs | `rounded-control` |
| `BorderRadius.lg` on cards | `rounded-card` |
| `BorderRadius.xl` on sheets | `rounded-sheet` |
| pill chips and badges | `rounded-chip` |
| Button/Input height 52 | `h-control` |
| Chip height 36 | `h-chip` |
| `Fonts.heading` | `font-heading` (h1–h3 use it automatically) |

Dark mode follows the OS by default. Set `data-theme="dark"` or `data-theme="light"` on `<html>` to force one.

Ready-made components that match the app live in `website/components/ui`
(`Button`, `Input`, `Card`, `Chip`, `Badge`, `RoleBadge`, `VerifiedBadge`, `TabBar`).
Preview them all at `/design` (hidden from search engines).

## Roles

`client/src/utils/roles.ts` and `website/lib/roles.ts` hold the same `isHiringRole()` /
`roleLabel()` helpers ('hiring' and the older 'requester' both count as hiring partners). Keep them in step.
