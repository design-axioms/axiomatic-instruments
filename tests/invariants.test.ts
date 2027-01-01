import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { clampWidth, maximumWidth, minimumWidth } from "../src/specimen.ts";

describe("specimen and static subpath invariants", () => {
  it("clampWidth rounds and bounds requests safely", () => {
    assert.equal(clampWidth(50, 720), minimumWidth);
    assert.equal(clampWidth(999, 720), 720);
    assert.equal(clampWidth(400.6, 720), 401);
    assert.equal(clampWidth(200, 120), 120);
    assert.ok(maximumWidth > minimumWidth);
  });

  it("pure static subpaths import zero lit or color solver code", () => {
    const distRoot = resolve(import.meta.dirname, "../dist");
    for (const rel of [
      "tokens.js",
      "theme-store.js",
      "specimen.js",
      "specimen-frame.js",
      "json/presentation.js",
      "json/structured-string.js",
      "prose/changes.js",
      "prose/reading.js",
    ]) {
      const code = readFileSync(resolve(distRoot, rel), "utf8");
      assert.equal(
        /\bfrom\s+["']lit\b/.test(code),
        false,
        `${rel} must not import lit`,
      );
      assert.equal(
        /\bfrom\s+["']@design-axioms\/color\b/.test(code),
        false,
        `${rel} must not import @design-axioms/color`,
      );
    }

    const inlineSpecimen = readFileSync(
      resolve(distRoot, "specimen.js"),
      "utf8",
    );
    assert.equal(
      inlineSpecimen.includes("postMessage"),
      false,
      "inline specimen.js must not bundle iframe postMessage orchestration",
    );
  });

  it("all CSS entrypoints declare @layer axm.instruments above axm.typebook and below axm.site", () => {
    const distRoot = resolve(import.meta.dirname, "../dist");
    for (const rel of [
      "tokens.css",
      "controls.css",
      "theme-popover.css",
      "specimen.css",
      "standalone.css",
    ]) {
      const css = readFileSync(resolve(distRoot, rel), "utf8");
      const match = /@layer\s+([^;]+);/.exec(css);
      assert.ok(match, `${rel} must start with an explicit @layer preamble`);
      const layers = match[1]!
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const typebookIdx = layers.indexOf("axm.typebook");
      const instrumentsIdx = layers.indexOf("axm.instruments");
      const siteIdx = layers.indexOf("axm.site");
      const regimesIdx = layers.indexOf("axm.regimes");
      assert.ok(
        typebookIdx >= 0 &&
          instrumentsIdx > typebookIdx &&
          siteIdx > instrumentsIdx &&
          regimesIdx > siteIdx,
        `${rel} has unexpected layer order: ${layers.join(", ")}`,
      );
    }
  });

  it("standalone.css emits solved algebraic state & semantic diff tokens and avoids ButtonBorder", () => {
    const standalone = readFileSync(
      resolve(import.meta.dirname, "../dist/standalone.css"),
      "utf8",
    );
    assert.ok(standalone.includes("@media (forced-colors: active)"));
    assert.ok(standalone.includes("--axm-border-interactive: ButtonText;"));
    assert.equal(
      /:\s*ButtonBorder\b/.test(standalone),
      false,
      "standalone.css must not emit ButtonBorder",
    );
    for (const token of [
      "--axm-focus",
      "--axm-arrival",
      "--axm-selection-surface",
      "--axm-selection-text",
      "--axm-selection-border",
      "--axm-positive",
      "--axm-negative",
      "--axm-warning",
      "--axm-invalid",
    ]) {
      assert.ok(
        standalone.includes(`${token}:`),
        `standalone.css must emit ${token}`,
      );
    }
    assert.ok(
      standalone.includes(
        "@supports (color: SelectedItem) and (color: SelectedItemText)",
      ),
      "standalone.css must include SelectedItem Forced Colors upgrade",
    );
  });
});
