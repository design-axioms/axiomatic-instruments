import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_CONFIG,
  solve,
  type SolvedSurface,
} from "@design-axioms/color";

function fmt(n: number): string {
  return n.toFixed(4);
}

function oklchTaper(l: number): string {
  const s = fmt(l);
  return `oklch(${s} calc(var(--axm-chroma) * (1 - abs(2 * ${s} - 1))) var(--axm-hue))`;
}

function lightDark(lightL: number, darkL: number): string {
  return `light-dark(${oklchTaper(lightL)}, ${oklchTaper(darkL)})`;
}

function requireSurface(
  surfaces: readonly SolvedSurface[],
  slug: string,
): SolvedSurface {
  const found = surfaces.find((s) => s.slug === slug);
  if (!found) {
    throw new Error(
      `Missing solved surface "${slug}" from @design-axioms/color`,
    );
  }
  return found;
}

const out = solve(DEFAULT_CONFIG);
const lightPage = requireSurface(out.light.surfaces, "page");
const darkPage = requireSurface(out.dark.surfaces, "page");
const lightWorkspace = requireSurface(out.light.surfaces, "workspace");
const darkWorkspace = requireSurface(out.dark.surfaces, "workspace");

function requireValue<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new Error(`Missing solved ${label} from @design-axioms/color`);
  }
  return value;
}

const lightBorders = requireValue(lightPage.borderValues, "light page borders");
const darkBorders = requireValue(darkPage.borderValues, "dark page borders");
const lightHcL = requireValue(
  lightPage.lightnessHighContrast,
  "light HC page lightness",
);
const darkHcL = requireValue(
  darkPage.lightnessHighContrast,
  "dark HC page lightness",
);
const lightWsHcL = requireValue(
  lightWorkspace.lightnessHighContrast,
  "light HC workspace lightness",
);
const darkWsHcL = requireValue(
  darkWorkspace.lightnessHighContrast,
  "dark HC workspace lightness",
);
const lightHcText = requireValue(
  lightPage.textValuesHighContrast,
  "light HC page text",
);
const darkHcText = requireValue(
  darkPage.textValuesHighContrast,
  "dark HC page text",
);
const lightHcBorders = requireValue(
  lightPage.borderValuesHighContrast,
  "light HC page borders",
);
const darkHcBorders = requireValue(
  darkPage.borderValuesHighContrast,
  "dark HC page borders",
);

const css = `/*
 * GENERATED FILE — DO NOT EDIT DIRECTLY.
 * Run \`pnpm generate:standalone\` to regenerate from @design-axioms/color.
 *
 * Pre-solved Axiomatic \`--axm-*\` token bridge for hosts that do not load
 * @design-axioms/color (such as Next.js, Tailwind, or standalone dashboards).
 * Provides APCA-verified light/dark defaults via \`light-dark()\`, high-contrast
 * and Forced Colors overrides, and \`.dark\` / \`[data-theme]\` \`color-scheme\`
 * bridges so Shadow-DOM and Light-DOM instruments adapt without host glue.
 */
@layer axm.tokens,
       axm.surfaces,
       axm.states,
       axm.utilities,
       axm.layout,
       axm.elements,
       axm.typebook,
       axm.instruments,
       axm.site,
       axm.sim,
       axm.regimes;

@property --axm-hue {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}

@property --axm-chroma {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}

@layer axm.tokens {
  :root {
    color-scheme: light dark;
    --axm-hue: 0;
    --axm-chroma: 0;
    --axm-surface: ${lightDark(lightPage.lightness, darkPage.lightness)};
    --axm-surface-subtle: ${lightDark(lightWorkspace.lightness, darkWorkspace.lightness)};
    --axm-text-high: ${lightDark(lightPage.textValues.high, darkPage.textValues.high)};
    --axm-text-strong: ${lightDark(lightPage.textValues.strong, darkPage.textValues.strong)};
    --axm-text-subtle: ${lightDark(lightPage.textValues.subtle, darkPage.textValues.subtle)};
    --axm-text-subtlest: ${lightDark(lightPage.textValues.subtlest, darkPage.textValues.subtlest)};
    --axm-text-link: light-dark(oklch(0.45 0.16 250), oklch(0.76 0.14 250));
    --axm-text-disabled: ${lightDark(lightPage.textValues.subtlest, darkPage.textValues.subtlest)};
    --axm-border-decorative: ${lightDark(lightBorders.decorative, darkBorders.decorative)};
    --axm-border-interactive: ${lightDark(lightBorders.interactive, darkBorders.interactive)};
    --axm-border-critical: ${lightDark(lightBorders.critical, darkBorders.critical)};
    --axm-positive: light-dark(oklch(0.47 0.14 148), oklch(0.78 0.15 148));
    --axm-negative: light-dark(oklch(0.50 0.19 25), oklch(0.74 0.16 22));
  }

  .dark,
  [data-theme="dark"] {
    color-scheme: dark;
  }

  [data-theme="light"] {
    color-scheme: light;
  }
}

@layer axm.sim {
  :where(.hc-simulate) {
    --axm-surface: ${lightDark(lightHcL, darkHcL)};
    --axm-surface-subtle: ${lightDark(lightWsHcL, darkWsHcL)};
    --axm-text-high: ${lightDark(lightHcText.high, darkHcText.high)};
    --axm-text-strong: ${lightDark(lightHcText.strong, darkHcText.strong)};
    --axm-text-subtle: ${lightDark(lightHcText.subtle, darkHcText.subtle)};
    --axm-text-subtlest: ${lightDark(lightHcText.subtlest, darkHcText.subtlest)};
    --axm-border-decorative: ${lightDark(lightHcBorders.decorative, darkHcBorders.decorative)};
    --axm-border-interactive: ${lightDark(lightHcBorders.interactive, darkHcBorders.interactive)};
    --axm-border-critical: ${lightDark(lightHcBorders.critical, darkHcBorders.critical)};
  }

  :where(.fc-simulate) {
    --axm-surface: light-dark(#ffffff, #000000);
    --axm-surface-subtle: light-dark(#ffffff, #000000);
    --axm-text-high: light-dark(#000000, #ffffff);
    --axm-text-strong: light-dark(#000000, #ffffff);
    --axm-text-subtle: light-dark(#000000, #ffffff);
    --axm-text-subtlest: light-dark(#000000, #ffffff);
    --axm-text-link: light-dark(#0000ee, #ffff00);
    --axm-border-decorative: light-dark(#000000, #ffffff);
    --axm-border-interactive: light-dark(#000000, #ffffff);
    --axm-border-critical: light-dark(#000000, #ffffff);
    --axm-positive: light-dark(#000000, #ffffff);
    --axm-negative: light-dark(#000000, #ffffff);
  }
}

@layer axm.regimes {
  @media (prefers-contrast: more) {
    :root {
      --axm-surface: ${lightDark(lightHcL, darkHcL)};
      --axm-surface-subtle: ${lightDark(lightWsHcL, darkWsHcL)};
      --axm-text-high: ${lightDark(lightHcText.high, darkHcText.high)};
      --axm-text-strong: ${lightDark(lightHcText.strong, darkHcText.strong)};
      --axm-text-subtle: ${lightDark(lightHcText.subtle, darkHcText.subtle)};
      --axm-text-subtlest: ${lightDark(lightHcText.subtlest, darkHcText.subtlest)};
      --axm-border-decorative: ${lightDark(lightHcBorders.decorative, darkHcBorders.decorative)};
      --axm-border-interactive: ${lightDark(lightHcBorders.interactive, darkHcBorders.interactive)};
      --axm-border-critical: ${lightDark(lightHcBorders.critical, darkHcBorders.critical)};
    }
  }

  @media (forced-colors: active) {
    :root {
      --axm-surface: Canvas;
      --axm-surface-subtle: Canvas;
      --axm-text-high: CanvasText;
      --axm-text-strong: CanvasText;
      --axm-text-subtle: CanvasText;
      --axm-text-subtlest: CanvasText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      /* Use CanvasText/ButtonText rather than ButtonBorder: WebKit resolves
         ButtonBorder to white-on-white in light Forced Colors. */
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: ButtonText;
      --axm-border-critical: CanvasText;
      --axm-positive: CanvasText;
      --axm-negative: CanvasText;
    }
  }
}
`;

const target = resolve(import.meta.dirname, "../src/standalone.css");
writeFileSync(target, css, "utf8");
console.log(`Generated ${target}`);
