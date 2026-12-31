import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");

let bundleCode = "";
let standaloneCss = "";
let tokensCss = "";
let specimenCss = "";

test.beforeAll(async () => {
  const result = await build({
    stdin: {
      contents: `
        export * from "./src/json/index.ts";
        export * from "./src/prose/index.ts";
        export * from "./src/specimen.ts";
        export * from "./src/tokens.ts";
      `,
      resolveDir: root,
      loader: "ts",
    },
    bundle: true,
    format: "esm",
    write: false,
    target: "es2024",
  });
  bundleCode = result.outputFiles[0]!.text;
  standaloneCss = readFileSync(resolve(root, "dist/standalone.css"), "utf8");
  tokensCss = readFileSync(resolve(root, "dist/tokens.css"), "utf8");
  specimenCss = readFileSync(resolve(root, "dist/specimen.css"), "utf8");
});

function buildFixtureHtml(options?: {
  htmlClass?: string;
  tailwindProse?: boolean;
}): string {
  const htmlClass = options?.htmlClass ? ` class="${options.htmlClass}"` : "";
  const proseCss = options?.tailwindProse
    ? `
      .prose :where(p):not(:where([class~="not-prose"], [class~="not-prose"] *)) { color: rgb(180, 0, 120); font-size: 22px; }
      .prose :where(pre):not(:where([class~="not-prose"], [class~="not-prose"] *)) { background: rgb(255, 220, 0); padding: 40px; }
      .prose :where(button):not(:where([class~="not-prose"], [class~="not-prose"] *)) { color: rgb(255, 0, 0); border: 4px dashed rgb(255, 0, 0); }
    `
    : "";

  return `<!doctype html>
<html lang="en"${htmlClass}>
<head>
  <meta charset="utf-8" />
  <style>${standaloneCss}</style>
  <style>${tokensCss}</style>
  <style>${specimenCss}</style>
  <style>
    body { margin: 24px; background: var(--axm-surface); color: var(--axm-text-high); font-family: system-ui, sans-serif; }
    .stage-target { color: rgb(10, 90, 60); }
    ${proseCss}
  </style>
</head>
<body>
  <main class="${options?.tailwindProse ? "prose" : ""}">
    <p id="prose-lead">
      Inline pill:
      <span class="axm-token-pill axm-token-surface border-decorative"><code class="text-high">.surface-raised</code></span>
    </p>

    <div class="${options?.tailwindProse ? "not-prose" : ""}">
      <axm-specimen id="spec" label="Focus handoff" lenses="normal structure focus agent" width="480" data-epistemic="illustrative">
        <p class="stage-target">Authored specimen content</p>
      </axm-specimen>
    </div>

    <axm-json id="decl-json" label="Focus telemetry" data-epistemic="illustrative">
      <script type="application/json">
        {
          "activeLabel": "Filter services",
          "showingPopover": null,
          "nested": { "count": 2, "nestedJson": "{\\"ok\\":true,\\"step\\":3}" }
        }
      </script>
      <pre id="fallback-pre">{"activeLabel": "Filter services"}</pre>
    </axm-json>

    <axm-json id="bad-json" label="Broken payload">
      <script type="application/json">{ not valid json</script>
    </axm-json>

    <axm-prose id="decl-prose" data-epistemic="illustrative">
      <script type="application/json">
        {
          "previous": "Always force focus back to the trigger.",
          "text": "Leave focus where the user clicked on pointer light-dismiss."
        }
      </script>
    </axm-prose>
  </main>
  <script type="module">
    ${bundleCode}
    window.__ready = true;
  </script>
</body>
</html>`;
}

test("declarative <axm-json>, <axm-prose>, and <axm-specimen> upgrade and isolate across engines", async ({
  page,
}) => {
  await page.setContent(buildFixtureHtml({ tailwindProse: true }));
  await page.waitForFunction(
    () => (window as unknown as { __ready?: boolean }).__ready === true,
  );

  // 1. Declarative JSON parsed and rendered inside Shadow DOM, replacing unslotted fallback.
  const jsonInfo = await page.evaluate(() => {
    const el = document.querySelector<
      HTMLElement & {
        value: unknown;
        hasExpandedDetails: boolean;
        collapseDetails(): void;
      }
    >("#decl-json")!;
    const root = el.shadowRoot!;
    const label = root.querySelector(".json-label")?.textContent?.trim();
    const copyBtn = root.querySelector<HTMLButtonElement>(".json-copy")!;
    const pre = root.querySelector<HTMLElement>(".json-string-text");
    return {
      hasShadow: !!root,
      label,
      valueActive: (el.value as { activeLabel?: string })?.activeLabel,
      copyBorderStyle: getComputedStyle(copyBtn).borderStyle,
      preBg: pre ? getComputedStyle(pre).backgroundColor : null,
      fallbackHeight: document
        .getElementById("fallback-pre")!
        .getBoundingClientRect().height,
    };
  });
  expect(jsonInfo.hasShadow).toBe(true);
  expect(jsonInfo.label).toBe("Focus telemetry");
  expect(jsonInfo.valueActive).toBe("Filter services");
  // Shadow DOM shields <axm-json> from unlayered Tailwind .prose pre/button rules.
  expect(jsonInfo.copyBorderStyle).not.toBe("dashed");
  expect(jsonInfo.preBg).not.toBe("rgb(255, 220, 0)");
  // Unslotted Light-DOM <pre> fallback stops rendering once Shadow DOM attaches.
  expect(jsonInfo.fallbackHeight).toBe(0);

  // 2. Malformed declarative JSON renders an explicit role="alert" error state.
  const parseAlert = await page.evaluate(() => {
    const el = document.querySelector("#bad-json")!;
    return el.shadowRoot!.querySelector('[role="alert"]')?.textContent ?? "";
  });
  expect(parseAlert).toContain("Invalid declarative JSON payload");
  expect(parseAlert).toContain("{ not valid json");

  // 3. Declarative <axm-prose> renders word-level <ins>/<del> diff.
  const proseInfo = await page.evaluate(() => {
    const el = document.querySelector("#decl-prose")!;
    const root = el.shadowRoot!;
    return {
      hasIns: !!root.querySelector("ins"),
      hasDel: !!root.querySelector("del"),
    };
  });
  expect(proseInfo.hasIns).toBe(true);
  expect(proseInfo.hasDel).toBe(true);

  // 4. Light-DOM <axm-specimen> isolates chrome from stage via donut @scope, updates lens & width,
  // and recovers cleanly if the numeric field is cleared.
  const specimenInfo = await page.evaluate(() => {
    const el = document.querySelector<
      HTMLElement & {
        lens: string;
        currentWidth: number;
        setWidth(w: number): void;
      }
    >("#spec")!;
    const stageTarget = el.querySelector<HTMLElement>(".stage-target")!;
    const badge = el.querySelector<HTMLElement>(".axm-specimen-epistemic")!;
    const numInput = el.querySelector<HTMLInputElement>(
      ".axm-specimen-number",
    )!;
    el.lens = "focus";
    el.setWidth(360);
    numInput.value = "";
    numInput.dispatchEvent(new Event("change", { bubbles: true }));
    return {
      stageColor: getComputedStyle(stageTarget).color,
      badgeText: badge.textContent,
      lens: el.dataset["lens"],
      width: el.currentWidth,
      restoredInput: numInput.value,
    };
  });
  expect(specimenInfo.stageColor).toBe("rgb(10, 90, 60)");
  expect(specimenInfo.badgeText).toBe("Illustrative");
  expect(specimenInfo.lens).toBe("focus");
  expect(specimenInfo.width).toBe(360);
  expect(specimenInfo.restoredInput).toBe("360");

  // 5. Reactive label/identity updates work without shadowed Lit accessors, and lone surrogate keys render safely.
  const reactiveInfo = await page.evaluate(async () => {
    const el = document.querySelector<
      HTMLElement & {
        label: string | null;
        identity: string | null;
        value: unknown;
        updateComplete: Promise<boolean>;
      }
    >("#decl-json")!;
    el.label = "Live audit";
    el.identity = "run-2";
    el.value = { "\ud800": 42, ok: true };
    await el.updateComplete;
    return {
      label: el.shadowRoot!.querySelector(".json-label")?.textContent?.trim(),
      text: el.shadowRoot!.querySelector(".json-content")?.textContent ?? "",
    };
  });
  expect(reactiveInfo.label).toBe("Live audit");
  expect(reactiveInfo.text).toContain("42");

  // 6. Late-arriving declarative <script type="application/json"> children still hydrate when custom element is pre-registered.
  const lateHydrated = await page.evaluate(async () => {
    const el = document.createElement("axm-json") as HTMLElement & {
      value: unknown;
      updateComplete: Promise<boolean>;
    };
    document.body.append(el);
    const script = document.createElement("script");
    script.type = "application/json";
    script.textContent = JSON.stringify({ hydratedLate: true });
    el.append(script);
    await new Promise((r) => setTimeout(r, 20));
    await el.updateComplete;
    return {
      val: (el.value as { hydratedLate?: boolean })?.hydratedLate ?? false,
      text: el.shadowRoot!.querySelector(".json-content")?.textContent ?? "",
    };
  });
  expect(lateHydrated.val).toBe(true);
  expect(lateHydrated.text).toContain("hydratedLate");

  // 7. Specimen viewport gives the stage the exact reported width (grip sits outside),
  // adopts late children, and reacts to post-connection label/lenses attribute updates.
  const narrowInfo = await page.evaluate(async () => {
    const el = document.createElement("axm-specimen");
    el.setAttribute("min-width", "80");
    el.setAttribute("width", "120");
    document.body.append(el);
    el.setAttribute("label", "Dynamic specimen");
    el.setAttribute("lenses", "normal focus");
    const lateChild = document.createElement("p");
    lateChild.className = "late-child";
    lateChild.textContent = "Arrived after connection";
    el.append(lateChild);
    await new Promise((r) => setTimeout(r, 20));
    const stage = el.querySelector<HTMLElement>(".axm-specimen-stage")!;
    return {
      stageWidth: Math.round(stage.getBoundingClientRect().width),
      inStage: stage.contains(lateChild),
      labelText: el.querySelector(".axm-specimen-label")?.textContent,
      lensCount: el.querySelectorAll('.axm-specimen-lenses input[type="radio"]')
        .length,
    };
  });
  expect(narrowInfo.stageWidth).toBe(120);
  expect(narrowInfo.inStage).toBe(true);
  expect(narrowInfo.labelText).toBe("Dynamic specimen");
  expect(narrowInfo.lensCount).toBe(2);
});

test(".dark bridge, .fc-simulate, and real forced-colors: active propagate into Shadow DOM without white-on-white borders", async ({
  page,
}) => {
  await page.setContent(buildFixtureHtml({ htmlClass: "dark" }));
  await page.waitForFunction(
    () => (window as unknown as { __ready?: boolean }).__ready === true,
  );

  const darkColors = await page.evaluate(() => {
    const el = document.querySelector("#decl-json")!;
    const root = el.shadowRoot!;
    const view = root.querySelector<HTMLElement>(".json-view")!;
    const copy = root.querySelector<HTMLElement>(".json-copy")!;
    return {
      colorScheme: getComputedStyle(el).colorScheme,
      fg: getComputedStyle(view).color,
      copyBg: getComputedStyle(copy).backgroundColor,
    };
  });
  expect(darkColors.colorScheme).toContain("dark");
  expect(darkColors.fg).not.toBe(darkColors.copyBg);

  // Switch to light + real Forced Colors and verify borders remain visible (not white-on-white in WebKit).
  await page.evaluate(() => {
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-theme", "light");
  });
  await page.emulateMedia({ colorScheme: "light", forcedColors: "active" });

  const fcColors = await page.evaluate(() => {
    const el = document.querySelector("#decl-json")!;
    const root = el.shadowRoot!;
    const copy = root.querySelector<HTMLElement>(".json-copy")!;
    const style = getComputedStyle(copy);
    return {
      bg: style.backgroundColor,
      fg: style.color,
      border: style.borderTopColor,
    };
  });
  expect(fcColors.fg).not.toBe(fcColors.bg);
  expect(fcColors.border).not.toBe(fcColors.bg);
});
