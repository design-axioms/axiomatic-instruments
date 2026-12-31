# `@design-axioms/instruments`

Domain-blind reading, inspection, and live specimen surfaces built on Axiomatic's `--axm-*` solved token contract ([RFC 0005](https://github.com/design-axioms/axioms-site/blob/main/docs/rfcs/0005-axiomatic-instruments.md)).

## Install

```bash
pnpm add @design-axioms/instruments@beta
```

## Subpath Exports

| Subpath | Runtime Deps | DOM Model | Purpose |
| :--- | :--- | :--- | :--- |
| `@design-axioms/instruments/tokens` | Zero | Light DOM (HTML + DOM) | Static token pills (`renderTokenPillHtml`, `createTokenPill`) and APCA contrast badges (`renderApcaBadgeHtml`, `renderApcaBadge`). |
| `@design-axioms/instruments/tokens.css` | CSS only | Light DOM (`@layer axm.instruments`) | Styles for `.axm-token-pill` and `.apca-badge`. |
| `@design-axioms/instruments/controls.css` | CSS only | Light DOM (`@layer axm.instruments`) | Shared segmented native radio and helper utilities. |
| `@design-axioms/instruments/json` | `lit` | Shadow DOM | `<axm-json>` viewer (reactive `.value` + declarative `<script type="application/json">`) and `EvidenceReader` protocol. |
| `@design-axioms/instruments/json/presentation` | Zero | Pure TS | Pure JSON preview, inline formatting, and copy helpers. |
| `@design-axioms/instruments/json/structured-string` | Zero | Pure TS | Bounded embedded JSON-in-string parser. |
| `@design-axioms/instruments/prose` | `lit` | Shadow DOM | `<axm-prose>` reader and word/block diff viewer. |
| `@design-axioms/instruments/prose/changes` | Zero | Pure TS | Sequence diff and Markdown-preserving word tokenizer. |
| `@design-axioms/instruments/prose/reading` | Zero | Pure TS | Prose block parser. |
| `@design-axioms/instruments/specimen` | Zero `lit` | Light DOM | `<axm-specimen>` frame, `widthControl` / `clampWidth`, 4-lens radio bar, theme-store sync, and iframe bridge. |
| `@design-axioms/instruments/specimen.css` | CSS only | Light DOM (`@layer axm.instruments` + donut `@scope`) | Specimen frame chrome isolated from `.axm-specimen-stage`. |
| `@design-axioms/instruments/theme-store` | Zero | None | Zero-solver `createThemeStore` / `getThemeStore`. |
| `@design-axioms/instruments/theme` | `lit` + lazy `@design-axioms/color/browser` | Light DOM | Lazy `<axm-theme-popover>`, `mountEnvironmentControl`, `initReactiveThemeController`. |
| `@design-axioms/instruments/theme.css` | CSS only | Light DOM (`@layer axm.instruments`) | Styles for `<axm-theme-popover>`. |
| `@design-axioms/instruments/standalone.css` | CSS only | Host `:root` bridge | Pre-solved Axiomatic `--axm-*` defaults, Forced Colors mappings, and `.dark` `color-scheme` bridge for non-Axiomatic hosts. |

## Verification

```bash
pnpm verify
```

## License

Apache-2.0
