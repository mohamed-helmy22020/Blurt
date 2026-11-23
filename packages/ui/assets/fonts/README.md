# Blurt UI fonts

Self-hosted variable-ish woff2 fonts for the "Paper and ink" design:

- `SchibstedGrotesk-400.woff2` / `SchibstedGrotesk-700.woff2` — UI font (weights 400/700).
- `Newsreader-Normal.woff2` / `Newsreader-Italic.woff2` — thought font (weights 400–700, italic included).

WOFF2 files are served via `@font-face` declarations in `packages/ui/src/theme.css` (paths relative to that file, served from `../assets/fonts/`).

License files: `SchibstedGrotesk-OFL.txt` and `Newsreader-OFL.txt` (SIL Open Font License 1.1). Fonts are licensed under the OFL; retain attribution with the font project (see upstream `google/fonts` entries for each family).
