import { css } from "lit";

/**
 * Shared Shadow-DOM stylesheet for opaque data-in inspection viewers
 * (`<axm-json>`, `<axm-prose>`).
 *
 * Reads inherited solved `--axm-*` tokens and `color-scheme` from the host
 * (`@design-axioms/color` or `@design-axioms/instruments/standalone.css`).
 * Uses `CanvasText` / `ButtonText` (never `ButtonBorder`) under Forced Colors
 * so light-mode WebKit retains visible control outlines.
 */
export const evidenceStyles = css`
  :host {
    display: block;
    min-width: 0;
    --evidence-fg: var(
      --axm-text-high,
      var(--axm-text-strong, light-dark(#25282d, #ededed))
    );
    --evidence-muted: var(
      --axm-text-subtle,
      var(--axm-text-subtlest, light-dark(#6b6b6b, #a3a3a3))
    );
    --evidence-bg: var(--axm-surface, light-dark(#ffffff, #121212));
    --evidence-surface: var(
      --axm-surface-subtle,
      color-mix(in oklch, var(--evidence-fg) 4%, var(--evidence-bg))
    );
    --evidence-border: var(
      --axm-border-decorative,
      light-dark(#e3e3e3, #303030)
    );
    --evidence-border-interactive: var(
      --axm-border-interactive,
      var(--evidence-border)
    );
    --evidence-accent: var(
      --axm-text-link,
      var(
        --axm-focus,
        var(--axm-border-interactive, light-dark(#006bd6, #529fff))
      )
    );
    --evidence-focus: var(--axm-focus, var(--evidence-accent));
    --evidence-positive: var(--axm-positive, light-dark(#29833d, #60dd7f));
    --evidence-negative: var(--axm-negative, light-dark(#cb2930, #f6777b));
    --evidence-font: var(--axm-font-sans, inherit);
    --evidence-mono: var(
      --axm-font-mono,
      ui-monospace,
      SFMono-Regular,
      Consolas,
      monospace
    );
    --evidence-type-body: 13px/1.55 var(--evidence-font);
    --evidence-type-interface: 12px/1.6 var(--evidence-font);
    --evidence-type-caption: 11px/1.5 var(--evidence-font);
    --evidence-type-data: 12px/1.7 var(--evidence-mono);
    color: var(--evidence-fg);
    font: var(--evidence-type-body);
    text-align: start;
    text-transform: none;
    letter-spacing: normal;
    white-space: normal;
  }

  :host([hidden]) {
    display: none;
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  [hidden] {
    display: none !important;
  }

  button,
  summary {
    touch-action: manipulation;
  }

  button {
    color: var(--evidence-muted);
    background: transparent;
    border: 0;
    border-radius: 3px;
    padding: 3px 6px;
    font: var(--evidence-type-interface);
    white-space: normal;
    cursor: pointer;
  }

  button:hover {
    color: var(--evidence-fg);
    background: var(--evidence-surface);
  }

  :is(button, summary, a):focus-visible {
    outline: 2px solid var(--evidence-focus);
    outline-offset: 2px;
  }

  pre,
  code {
    font-family: var(--evidence-mono);
  }

  p,
  pre {
    margin: 0;
  }

  details {
    min-width: 0;
  }

  summary {
    cursor: pointer;
    color: var(--evidence-muted);
    padding-block: 6px;
    font: inherit;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  details > summary::before {
    content: "";
    display: inline-block;
    width: 6px;
    height: 6px;
    border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor;
    margin-inline: 3px 11px;
    vertical-align: 2px;
    transform: rotate(-45deg);
  }

  details[open] > summary::before {
    transform: translateY(-2px) rotate(45deg);
  }

  .details-body {
    margin-inline-start: 6px;
    border-inline-start: 1px solid var(--evidence-border);
    padding: 4px 0 8px 18px;
    min-width: 0;
  }

  .evidence-parse-error {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--evidence-negative);
    border-radius: 6px;
    background: var(--evidence-bg);
    color: var(--evidence-fg);
  }

  .evidence-parse-error-title {
    font: var(--evidence-type-caption);
    font-weight: 600;
    color: var(--evidence-negative);
  }

  .evidence-parse-error pre {
    overflow-x: auto;
    font: var(--evidence-type-data);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  @media (forced-colors: active) {
    :host {
      --evidence-fg: CanvasText;
      --evidence-muted: CanvasText;
      --evidence-bg: Canvas;
      --evidence-surface: Canvas;
      --evidence-border: CanvasText;
      --evidence-border-interactive: ButtonText;
      --evidence-accent: Highlight;
      --evidence-positive: CanvasText;
      --evidence-negative: CanvasText;
    }

    button {
      color: ButtonText;
      border: 1px solid ButtonText;
    }

    a {
      color: LinkText;
    }

    :is(button, summary, a):focus-visible {
      outline: 2px solid Highlight;
    }
  }
`;
