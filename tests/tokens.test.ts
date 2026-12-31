import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyColorToken,
  compileColorDocMarkup,
  renderApcaBadgeHtml,
  renderTokenPillHtml,
  resolveApcaStatus,
} from "../src/tokens.ts";

describe("@design-axioms/instruments/tokens", () => {
  it("classifies surface, text, border, hue, wildcard, and generic tokens", () => {
    assert.deepEqual(classifyColorToken(".surface-card"), {
      kind: "surface",
      group: "surface",
      bareClass: "surface-card",
    });
    assert.deepEqual(classifyColorToken(".text-subtle"), {
      kind: "text",
      group: "text",
      bareClass: "text-subtle",
    });
    assert.deepEqual(classifyColorToken(".border-interactive"), {
      kind: "border",
      group: "border",
      bareClass: "border-interactive",
    });
    assert.deepEqual(classifyColorToken(".hue-brand"), {
      kind: "hue",
      group: "hue",
      bareClass: "hue-brand",
    });
    assert.deepEqual(classifyColorToken(".surface-*"), {
      kind: "wildcard",
      group: "surface",
      bareClass: null,
    });
    assert.deepEqual(classifyColorToken("unknown"), {
      kind: "generic",
      bareClass: null,
    });
  });

  it("renders accessible Light-DOM HTML for token pills with aria-hidden previews", () => {
    const surface = renderTokenPillHtml(".surface-card");
    assert.ok(
      surface.includes("axm-token-surface surface-card border-decorative"),
    );
    assert.ok(surface.includes('<code class="text-high">.surface-card</code>'));

    const text = renderTokenPillHtml(".text-subtle");
    assert.ok(
      text.includes(
        '<span class="axm-token-glyph text-subtle" aria-hidden="true">A</span>',
      ),
    );

    const border = renderTokenPillHtml(".border-interactive");
    assert.ok(
      border.includes(
        '<span class="axm-token-swatch border-interactive" aria-hidden="true"></span>',
      ),
    );

    const wildcard = renderTokenPillHtml(".surface-*");
    assert.ok(wildcard.includes('data-token-group="surface"'));
    assert.ok(!wildcard.includes("axm-token-dot"));
  });

  it("computes APCA badge status and renders static Light-DOM badges", () => {
    assert.equal(resolveApcaStatus(95, { target: 95 }), "met");
    assert.equal(resolveApcaStatus(88, { target: 95 }), "close");
    assert.equal(resolveApcaStatus(60, { target: 95 }), "unmet");
    assert.equal(resolveApcaStatus(72), "info");

    const linked = renderApcaBadgeHtml(95, {
      target: 95,
      label: "Body",
      href: "/color/reference/apca/",
    });
    assert.ok(
      linked.includes(
        '<a class="apca-badge apca-met surface-card hue-success text-high border-interactive" href="/color/reference/apca/"',
      ),
    );
    assert.ok(linked.includes('aria-hidden="true"'));
    assert.ok(linked.includes('<span class="apca-value">Lc 95</span>'));
    assert.ok(linked.includes('<span class="apca-label">Body</span>'));
  });

  it("compiles <Token> and <ApcaBadge> in Markdown while skipping fenced code blocks", () => {
    const input = [
      'Use <Token name=".surface-card" /> with <ApcaBadge :value="95" :target="95" />.',
      "<Token",
      '  name=".hue-brand"',
      "/>",
      "",
      "```html",
      '<Token name=".surface-card" />',
      "```",
      "",
      "~~~html",
      '<Token name=".text-high" />',
      "~~~",
      "",
      "````markdown",
      "```html",
      '<Token name=".border-interactive" />',
      "```",
      "````",
    ].join("\n");
    const output = compileColorDocMarkup(input, {
      apcaReferenceHref: "/color/reference/apca/",
    });
    assert.ok(output.includes("axm-token-surface surface-card"));
    assert.ok(output.includes("axm-token-hue surface-card hue-brand"));
    assert.ok(output.includes('href="/color/reference/apca/"'));
    assert.ok(output.includes('```html\n<Token name=".surface-card" />\n```'));
    assert.ok(output.includes('~~~html\n<Token name=".text-high" />\n~~~'));
    assert.ok(
      output.includes(
        '````markdown\n```html\n<Token name=".border-interactive" />\n```\n````',
      ),
    );
  });
});
