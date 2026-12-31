/**
 * Light-DOM `<axm-specimen>` frame, width control, 4-lens inspection bar,
 * and optional same-origin iframe synchronization.
 *
 * Imports zero Lit code so static documentation routes stay lightweight.
 */
import { getThemeStore, type ThemeStore } from "./theme-store.ts";

export const minimumWidth = 160;
export const maximumWidth = 880;

export type SpecimenLens = "normal" | "structure" | "focus" | "agent";
export type EpistemicStatus = "observed" | "simulated" | "illustrative";

export interface SpecimenThemeSnapshot {
  readonly mode: "light" | "dark" | "system";
  readonly contrast: "normal" | "high" | "forced";
}

export interface SpecimenCommandMessage {
  readonly type: "axm-specimen-cmd";
  readonly lens: SpecimenLens;
  readonly theme: SpecimenThemeSnapshot;
}

export interface SpecimenStateMessage {
  readonly type: "axm-specimen-state";
  readonly activeLabel?: string;
  readonly showingPopover?: string | null;
  readonly openDialog?: string | null;
  readonly lastEvent?: string;
  readonly matchedStates?: readonly string[];
  readonly [key: string]: unknown;
}

/** Clamp a requested inline width to whole pixels between `[min, max]`. */
export function clampWidth(
  width: number,
  maximum: number,
  minimum: number = minimumWidth,
): number {
  const effectiveMin = Math.min(minimum, maximum);
  return Math.round(Math.min(maximum, Math.max(effectiveMin, width)));
}

export interface WidthControlOptions {
  /** Right-edge drag grip element. */
  readonly handle: HTMLElement;
  /** The box whose inline size is being requested. */
  readonly viewport: HTMLElement;
  /** Numeric pixel field showing and setting width. */
  readonly input: HTMLInputElement;
  /** Optional range slider synced alongside the number field. */
  readonly range?: HTMLInputElement;
  /** The widest request the surrounding stage currently allows. */
  limit(): number;
  /** Called with requested width (`settled` is false during pointer drag). */
  request(width: number, settled: boolean, maximum?: number): void;
  /** Restores the actual width display when the reader leaves the number field. */
  restore(): void;
  readonly signal: AbortSignal;
}

export interface WidthControl {
  readonly dragging: boolean;
  cancel(): void;
}

/**
 * Coordinates a pointer drag grip, numeric pixel `<input type="number">`,
 * and optional `<input type="range">` for requesting specimen width.
 */
export function widthControl({
  handle,
  viewport,
  input,
  range,
  limit,
  request,
  restore,
  signal,
}: WidthControlOptions): WidthControl {
  let frame = 0;
  let drag:
    | {
        pointer: number;
        direction: number;
        x: number;
        width: number;
        maximum: number;
        nextWidth: number;
      }
    | undefined;

  input.addEventListener(
    "input",
    () => {
      if (Number.isFinite(input.valueAsNumber)) {
        request(input.valueAsNumber, true);
      }
    },
    { signal },
  );
  input.addEventListener(
    "change",
    () => {
      if (Number.isFinite(input.valueAsNumber)) {
        request(input.valueAsNumber, true);
      } else {
        restore();
      }
    },
    { signal },
  );
  input.addEventListener("blur", () => restore(), { signal });
  input.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Enter") input.blur();
    },
    { signal },
  );

  if (range) {
    range.addEventListener(
      "input",
      () => {
        if (Number.isFinite(range.valueAsNumber)) {
          request(range.valueAsNumber, true);
        }
      },
      { signal },
    );
  }

  handle.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return;
      const initialWidth = viewport.getBoundingClientRect().width;
      drag = {
        pointer: event.pointerId,
        direction: getComputedStyle(viewport).direction === "rtl" ? -1 : 1,
        x: event.clientX,
        width: initialWidth,
        nextWidth: initialWidth,
        maximum: limit(),
      };
      handle.dataset["dragging"] = "true";
      handle.style.setProperty("--grip-y", `${event.clientY}px`);
      viewport.style.setProperty("--grip-y", `${event.clientY}px`);
      try {
        handle.setPointerCapture(event.pointerId);
      } catch {
        // Ignore synthetic pointer events without an active pointer ID.
      }
      event.preventDefault();
    },
    { signal },
  );

  handle.addEventListener(
    "pointermove",
    (event) => {
      if (drag?.pointer !== event.pointerId) return;
      drag.nextWidth = drag.width + (event.clientX - drag.x) * drag.direction;
      handle.style.setProperty("--grip-y", `${event.clientY}px`);
      viewport.style.setProperty("--grip-y", `${event.clientY}px`);
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (drag) request(drag.nextWidth, false, drag.maximum);
        });
      }
    },
    { signal },
  );

  const release = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    drag = undefined;
    delete handle.dataset["dragging"];
    handle.style.removeProperty("--grip-y");
    viewport.style.removeProperty("--grip-y");
  };

  const end = () => {
    if (!drag) return;
    cancelAnimationFrame(frame);
    frame = 0;
    request(drag.nextWidth, true, drag.maximum);
    release();
  };

  handle.addEventListener("pointerup", end, { signal });
  handle.addEventListener("pointercancel", end, { signal });
  handle.addEventListener("lostpointercapture", end, { signal });

  return {
    get dragging() {
      return drag !== undefined;
    },
    cancel: release,
  };
}

const VALID_LENSES = new Set<SpecimenLens>([
  "normal",
  "structure",
  "focus",
  "agent",
]);

const LENS_LABELS: Record<SpecimenLens, string> = {
  normal: "As seen",
  structure: "Structure",
  focus: "Focus",
  agent: "Agent",
};

const EPISTEMIC_LABELS: Record<EpistemicStatus, string> = {
  observed: "Live observed",
  simulated: "Simulated",
  illustrative: "Illustrative",
};

let specimenUid = 0;

const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined"
    ? (class {} as unknown as typeof HTMLElement)
    : HTMLElement;

/**
 * Light-DOM specimen frame (`<axm-specimen>`).
 *
 * Wraps authored HTML inside `.axm-specimen-stage` (isolated from chrome rules
 * via `@scope (.axm-specimen) to (.axm-specimen-stage)` in `@layer axm.instruments`),
 * providing an optional width dial, 4-lens radio bar, theme-store sync, and
 * optional same-origin iframe command/telemetry bridging.
 */
export class AxmSpecimenElement extends BaseElement {
  static readonly observedAttributes = [
    "label",
    "min-width",
    "max-width",
    "width",
    "lenses",
    "lens",
    "data-epistemic",
  ];

  #abort: AbortController | undefined;
  #themeUnsub: (() => void) | undefined;
  #resizeObserver: ResizeObserver | undefined;
  #childObserver: MutationObserver | undefined;
  #widthCtrl: WidthControl | undefined;
  #initialized = false;
  #uid = ++specimenUid;

  #requestedWidth: number | null = null;
  #actualWidth = 0;
  #lens: SpecimenLens = "normal";

  #chrome: HTMLElement | null = null;
  #header: HTMLElement | null = null;
  #labelEl: HTMLElement | null = null;
  #lensesEl: HTMLFieldSetElement | null = null;
  #track: HTMLElement | null = null;
  #viewport: HTMLElement | null = null;
  #stage: HTMLElement | null = null;
  #grip: HTMLElement | null = null;
  #rangeInput: HTMLInputElement | null = null;
  #numberInput: HTMLInputElement | null = null;
  #epistemicBadge: HTMLElement | null = null;
  #iframe: HTMLIFrameElement | null = null;
  #iframeAbort: AbortController | undefined;

  themeStore?: ThemeStore;

  get lens(): SpecimenLens {
    return this.#lens;
  }

  set lens(next: SpecimenLens) {
    if (!VALID_LENSES.has(next)) return;
    if (this.#lens === next && this.dataset["lens"] === next) return;
    this.#lens = next;
    this.dataset["lens"] = next;
    this.#syncLensRadios();
    this.#postToIframe();
    this.dispatchEvent(
      new CustomEvent("axm-specimen-lens", {
        bubbles: true,
        detail: { lens: next },
      }),
    );
  }

  get currentWidth(): number {
    return this.#actualWidth;
  }

  setWidth(width: number): void {
    this.#requestedWidth = width;
    this.#applyWidth(true);
  }

  connectedCallback(): void {
    this.classList.add("axm-specimen");
    if (!this.#initialized) {
      this.#buildChrome();
      this.#initialized = true;
    }

    const initialLens = this.getAttribute("lens");
    if (initialLens && VALID_LENSES.has(initialLens as SpecimenLens)) {
      this.#lens = initialLens as SpecimenLens;
    }
    this.dataset["lens"] = this.#lens;

    const initialWidthAttr = this.getAttribute("width");
    if (initialWidthAttr !== null && this.#requestedWidth === null) {
      const parsed = Number(initialWidthAttr);
      if (Number.isFinite(parsed)) this.#requestedWidth = parsed;
    }

    this.#abort?.abort();
    this.#abort = new AbortController();
    const { signal } = this.#abort;

    if (this.#grip && this.#viewport && this.#numberInput) {
      this.#widthCtrl = widthControl({
        handle: this.#grip,
        viewport: this.#viewport,
        input: this.#numberInput,
        ...(this.#rangeInput ? { range: this.#rangeInput } : {}),
        limit: () => this.#upperLimit(),
        request: (width, settled, max) => {
          this.#requestedWidth = width;
          this.#applyWidth(settled, max);
        },
        restore: () => this.#applyWidth(true),
        signal,
      });
    }

    this.#resizeObserver?.disconnect();
    if (this.#track && typeof ResizeObserver !== "undefined") {
      this.#resizeObserver = new ResizeObserver(() => {
        if (!this.#widthCtrl?.dragging) this.#applyWidth(true);
      });
      this.#resizeObserver.observe(this.#track);
    }

    const store = this.themeStore ?? getThemeStore();
    this.themeStore = store;
    this.#themeUnsub?.();
    this.#themeUnsub = store.subscribe(() => {
      this.#postToIframe();
    });

    this.#bindIframe();

    this.#childObserver?.disconnect();
    if (typeof MutationObserver !== "undefined") {
      this.#childObserver = new MutationObserver(() => {
        this.#adoptLateChildren();
      });
      this.#childObserver.observe(this, { childList: true });
    }

    this.#syncEpistemicBadge();
    this.#syncLensRadios();
    this.#applyWidth(true);
  }

  disconnectedCallback(): void {
    this.#abort?.abort();
    this.#abort = undefined;
    this.#iframeAbort?.abort();
    this.#iframeAbort = undefined;
    this.#themeUnsub?.();
    this.#themeUnsub = undefined;
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = undefined;
    this.#childObserver?.disconnect();
    this.#childObserver = undefined;
    this.#widthCtrl?.cancel();
    this.#widthCtrl = undefined;
  }

  #bindIframe(): void {
    const found =
      this.#stage?.querySelector<HTMLIFrameElement>("iframe") ?? null;
    if (found === this.#iframe && this.#iframeAbort) return;
    this.#iframeAbort?.abort();
    this.#iframeAbort = undefined;
    this.#iframe = found;
    if (!found) return;

    this.#iframeAbort = new AbortController();
    const { signal } = this.#iframeAbort;
    found.addEventListener("load", () => this.#postToIframe(), { signal });
    window.addEventListener(
      "message",
      (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.source !== this.#iframe?.contentWindow) return;
        const data = event.data as SpecimenStateMessage | null;
        if (data && data.type === "axm-specimen-state") {
          this.dispatchEvent(
            new CustomEvent("axm-specimen-state", {
              bubbles: true,
              detail: data,
            }),
          );
        }
      },
      { signal },
    );
    this.#postToIframe();
  }

  #adoptLateChildren(): void {
    if (!this.#stage || !this.#chrome) return;
    const extras = [...this.childNodes].filter((node) => node !== this.#chrome);
    if (extras.length === 0) return;
    for (const node of extras) {
      if (
        node instanceof HTMLElement &&
        node.classList.contains("axm-specimen-stage")
      ) {
        this.#stage.append(...node.childNodes);
        node.remove();
      } else {
        this.#stage.append(node);
      }
    }
    this.#bindIframe();
  }

  attributeChangedCallback(
    name: string,
    _oldValue: string | null,
    newValue: string | null,
  ): void {
    if (!this.#initialized) return;
    if (
      name === "lens" &&
      newValue &&
      VALID_LENSES.has(newValue as SpecimenLens)
    ) {
      this.lens = newValue as SpecimenLens;
    } else if (name === "width" && newValue !== null) {
      const parsed = Number(newValue);
      if (Number.isFinite(parsed)) this.setWidth(parsed);
    } else if (name === "data-epistemic") {
      this.#syncEpistemicBadge();
    } else if (name === "label") {
      this.#syncLabel();
    } else if (name === "lenses") {
      this.#syncLensesChrome();
    } else if (name === "min-width" || name === "max-width") {
      this.#applyWidth(true);
    }
  }

  #minLimit(): number {
    const raw = Number(this.getAttribute("min-width"));
    return Number.isFinite(raw) && raw > 0 ? raw : minimumWidth;
  }

  #maxLimit(): number {
    const raw = Number(this.getAttribute("max-width"));
    return Number.isFinite(raw) && raw > 0 ? raw : maximumWidth;
  }

  #upperLimit(): number {
    const max = this.#maxLimit();
    const gripWidth = this.#grip ? 14 : 0;
    const rawAvailable = this.#track?.clientWidth ?? 0;
    const available =
      rawAvailable > gripWidth ? rawAvailable - gripWidth : rawAvailable;
    return available > 0 ? Math.min(max, available) : max;
  }

  #applyWidth(settled: boolean, lockedMax?: number): void {
    if (!this.#viewport) return;
    const upper = lockedMax ?? this.#upperLimit();
    const lower = Math.min(this.#minLimit(), upper);
    const desired = this.#requestedWidth ?? upper;
    const clamped = clampWidth(desired, upper, lower);
    this.#actualWidth = clamped;
    this.#viewport.style.setProperty("--axm-specimen-width", `${clamped}px`);
    this.#viewport.style.setProperty(
      "--axm-specimen-min-width",
      `${Math.round(lower)}px`,
    );
    this.#viewport.style.setProperty(
      "--axm-specimen-track-max",
      `${Math.round(upper)}px`,
    );

    const minStr = String(Math.round(lower));
    const maxStr = String(Math.round(upper));
    if (this.#rangeInput) {
      this.#rangeInput.min = minStr;
      this.#rangeInput.max = maxStr;
      this.#rangeInput.value = String(clamped);
    }
    if (this.#numberInput) {
      this.#numberInput.min = minStr;
      this.#numberInput.max = maxStr;
      if (document.activeElement !== this.#numberInput) {
        this.#numberInput.value = String(clamped);
      }
    }

    this.dispatchEvent(
      new CustomEvent("axm-specimen-width", {
        bubbles: true,
        detail: { width: clamped, settled },
      }),
    );
  }

  #declaredLenses(): SpecimenLens[] {
    const raw = this.getAttribute("lenses");
    if (raw === null) return [];
    const tokens = raw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s): s is SpecimenLens => VALID_LENSES.has(s as SpecimenLens));
    return tokens.length > 0
      ? tokens
      : ["normal", "structure", "focus", "agent"];
  }

  #buildChrome(): void {
    let stage = this.querySelector<HTMLElement>(":scope > .axm-specimen-stage");
    if (!stage) {
      stage = document.createElement("div");
      stage.className = "axm-specimen-stage";
      const existingNodes = [...this.childNodes];
      stage.append(...existingNodes);
    }
    this.#stage = stage;
    this.#iframe = stage.querySelector<HTMLIFrameElement>("iframe");

    const chrome = document.createElement("div");
    chrome.className = "axm-specimen-chrome";
    this.#chrome = chrome;

    const header = document.createElement("div");
    header.className = "axm-specimen-bar";
    this.#header = header;

    const title = document.createElement("span");
    title.className = "axm-specimen-label";
    title.hidden = true;
    this.#labelEl = title;
    header.append(title);

    const badge = document.createElement("span");
    badge.className = "axm-specimen-epistemic";
    badge.hidden = true;
    this.#epistemicBadge = badge;
    header.append(badge);

    const fieldset = document.createElement("fieldset");
    fieldset.className = "axm-specimen-lenses";
    fieldset.hidden = true;
    this.#lensesEl = fieldset;
    header.append(fieldset);

    if (!this.hasAttribute("no-width-control")) {
      const widthGroup = document.createElement("div");
      widthGroup.className = "axm-specimen-width-control";

      const range = document.createElement("input");
      range.type = "range";
      range.className = "axm-specimen-range";
      range.setAttribute("aria-label", "Specimen width");
      this.#rangeInput = range;

      const num = document.createElement("input");
      num.type = "number";
      num.className = "axm-specimen-number";
      num.setAttribute("aria-label", "Specimen width in pixels");
      this.#numberInput = num;

      const unit = document.createElement("span");
      unit.className = "axm-specimen-unit";
      unit.setAttribute("aria-hidden", "true");
      unit.textContent = "px";

      widthGroup.append(range, num, unit);
      header.append(widthGroup);
    }

    chrome.append(header);

    const track = document.createElement("div");
    track.className = "axm-specimen-track";
    this.#track = track;

    const row = document.createElement("div");
    row.className = "axm-specimen-viewport-row";

    const viewport = document.createElement("div");
    viewport.className = "axm-specimen-viewport";
    this.#viewport = viewport;
    viewport.append(stage);
    row.append(viewport);

    if (!this.hasAttribute("no-width-control")) {
      const grip = document.createElement("div");
      grip.className = "axm-specimen-grip";
      grip.setAttribute("aria-hidden", "true");
      this.#grip = grip;
      row.append(grip);
    }

    track.append(row);
    chrome.append(track);
    this.replaceChildren(chrome);

    this.#syncLabel();
    this.#syncLensesChrome();
    this.#syncHeaderVisibility();
  }

  #syncLabel(): void {
    if (!this.#labelEl) return;
    const label = this.getAttribute("label");
    if (label) {
      this.#labelEl.textContent = label;
      this.#labelEl.hidden = false;
    } else {
      this.#labelEl.textContent = "";
      this.#labelEl.hidden = true;
    }
    this.#syncHeaderVisibility();
  }

  #syncLensesChrome(): void {
    if (!this.#lensesEl) return;
    const lenses = this.#declaredLenses();
    if (lenses.length === 0) {
      this.#lensesEl.replaceChildren();
      this.#lensesEl.hidden = true;
      this.#syncHeaderVisibility();
      return;
    }
    const legend = document.createElement("legend");
    legend.className = "axm-specimen-sr-only";
    legend.textContent = "Inspection lens";
    const groupName = `axm-specimen-lens-${this.#uid}`;
    const children: Node[] = [legend];
    for (const lens of lenses) {
      const lbl = document.createElement("label");
      lbl.className = "axm-specimen-lens";
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = groupName;
      radio.value = lens;
      radio.checked = lens === this.#lens;
      radio.addEventListener("change", () => {
        if (radio.checked) this.lens = lens;
      });
      const text = document.createElement("span");
      text.textContent = LENS_LABELS[lens];
      lbl.append(radio, text);
      children.push(lbl);
    }
    this.#lensesEl.replaceChildren(...children);
    this.#lensesEl.hidden = false;
    this.#syncHeaderVisibility();
  }

  #syncHeaderVisibility(): void {
    if (!this.#header) return;
    const hasVisibleChild = [...this.#header.children].some(
      (child) => !(child as HTMLElement).hidden,
    );
    this.#header.hidden = !hasVisibleChild;
  }

  #syncLensRadios(): void {
    for (const radio of this.querySelectorAll<HTMLInputElement>(
      '.axm-specimen-lenses input[type="radio"]',
    )) {
      radio.checked = radio.value === this.#lens;
    }
  }

  #syncEpistemicBadge(): void {
    if (!this.#epistemicBadge) return;
    const raw = this.getAttribute("data-epistemic") as EpistemicStatus | null;
    if (raw && raw in EPISTEMIC_LABELS) {
      this.#epistemicBadge.textContent = EPISTEMIC_LABELS[raw];
      this.#epistemicBadge.dataset["epistemic"] = raw;
      this.#epistemicBadge.hidden = false;
    } else {
      this.#epistemicBadge.hidden = true;
    }
    this.#syncHeaderVisibility();
  }

  #postToIframe(): void {
    const win = this.#iframe?.contentWindow;
    if (!win) return;
    const state = this.themeStore?.getState();
    const theme: SpecimenThemeSnapshot = {
      mode: state?.scheme ?? "system",
      contrast:
        state?.regime === "forced"
          ? "forced"
          : state?.regime === "hc"
            ? "high"
            : "normal",
    };
    const msg: SpecimenCommandMessage = {
      type: "axm-specimen-cmd",
      lens: this.#lens,
      theme,
    };
    win.postMessage(msg, window.location.origin);
  }
}

export function defineAxmSpecimen(): void {
  if (typeof customElements === "undefined") return;
  if (!customElements.get("axm-specimen")) {
    customElements.define("axm-specimen", AxmSpecimenElement);
  }
}

defineAxmSpecimen();

declare global {
  interface HTMLElementTagNameMap {
    "axm-specimen": AxmSpecimenElement;
  }
}
