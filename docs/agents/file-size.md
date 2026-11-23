# Keep source files small

Every source file stays small and single-purpose. Prefer many small files over one large one.

## Limits

- Aim for **120 lines or fewer** per source file.
- **200 lines is the ceiling.** Split a file before adding more code, not after.
- Stylesheets follow the same rule: one concern per file (fonts, tokens, base styles, or one component).

## How to split

- **React:** one component per file, with a co-located `*.module.css`. Hooks go in `hooks/useX.ts`.
- **Theme styles:** `theme-fonts.css` (font faces), `theme-tokens.css` (the only place colors are defined), `theme.css` (base element styles and imports).
- **Theme preference:** storage/parsing in `theme-storage.ts`, resolution and subscriptions in `theme-controller.ts`.
- **Placement:** reusable primitives go in `packages/ui/src`; app composition goes in `apps/*/src`.

## When you touch a large file

Leave it smaller than you found it. If a file cannot be split safely without tests, add tests first.
