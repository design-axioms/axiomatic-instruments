/**
 * Same-origin iframe orchestration for `<axm-specimen>` (`@design-axioms/instruments/specimen-frame`).
 *
 * Kept as a dedicated subpath so inline Light-DOM `<axm-specimen>` pages ship
 * zero `postMessage` / iframe code while viewport-edge or top-layer specimens
 * (such as `/elements/` Stress Bench) share one typed command/telemetry protocol.
 *
 * Imports zero Lit or `@design-axioms/color` solver code.
 */
import type { AxmSpecimenElement, SpecimenLens } from "./specimen.ts";
import { getThemeStore, type ThemeStore } from "./theme-store.ts";

export interface SpecimenThemeSnapshot {
  readonly mode: "light" | "dark" | "system";
  readonly contrast: "normal" | "high" | "forced";
  readonly brandHex?: string;
  readonly accentHex?: string;
}

export interface SpecimenCommandMessage<TExtra = Record<string, unknown>> {
  readonly type: "axm-specimen-cmd";
  readonly lens: SpecimenLens;
  readonly theme: SpecimenThemeSnapshot;
  readonly payload?: TExtra;
}

export interface SpecimenStateMessage<TExtra = Record<string, unknown>> {
  readonly type: "axm-specimen-state";
  readonly sentence?: string;
  readonly activeLabel?: string;
  readonly activeTag?: string;
  readonly showingPopover?: string | null;
  readonly openDialog?: string | null;
  readonly lastEvent?: string;
  readonly matchedStates?: readonly string[];
  readonly payload?: TExtra;
  readonly [key: string]: unknown;
}

export interface ConnectSpecimenFrameOptions<
  TCommandExtra = Record<string, unknown>,
  TStateExtra = Record<string, unknown>,
> {
  /** Existing iframe inside the specimen, or omit to find/mount inside `.axm-specimen-stage`. */
  readonly iframe?: HTMLIFrameElement;
  /** Optional same-origin URL to mount when no `<iframe>` is present yet (falls back to `specimen.getAttribute("src")`). */
  readonly src?: string;
  /** Accessible title applied when mounting a new `<iframe>` (falls back to `specimen.getAttribute("label")`). */
  readonly title?: string;
  /** Optional theme store override (defaults to `specimen.themeStore ?? getThemeStore()`). */
  readonly themeStore?: ThemeStore;
  /** Optional initial extra command payload merged into each sync message. */
  readonly initialPayload?: TCommandExtra;
  /** Called whenever a validated same-origin `SpecimenStateMessage` arrives from the iframe. */
  readonly onState?: (state: SpecimenStateMessage<TStateExtra>) => void;
}

export interface SpecimenFrameConnection<
  TCommandExtra = Record<string, unknown>,
> {
  readonly iframe: HTMLIFrameElement;
  /** Merge/update the extra command payload and post immediately to the iframe. */
  send(payload?: Partial<TCommandExtra>): void;
  /** Re-send the current lens, theme, and extra payload to the iframe. */
  sync(): void;
  /** Remove all listeners and theme subscriptions. */
  dispose(): void;
}

function isSameOriginUrl(url: string): boolean {
  try {
    const resolved = new URL(url, window.location.href);
    return (
      (resolved.protocol === "http:" || resolved.protocol === "https:") &&
      resolved.origin === window.location.origin
    );
  } catch {
    return false;
  }
}

export function snapshotThemeStore(store: ThemeStore): SpecimenThemeSnapshot {
  const state = store.getState();
  return {
    mode: state.scheme,
    contrast:
      state.regime === "forced"
        ? "forced"
        : state.regime === "hc"
          ? "high"
          : "normal",
    brandHex: state.brandHex,
    accentHex: state.accentHex,
  };
}

/**
 * Connect an `<axm-specimen>` host to a same-origin `<iframe>` browsing context.
 *
 * Automatically forwards `axm-specimen-lens` changes and `ThemeStore` updates to
 * the iframe via `SpecimenCommandMessage`, and re-dispatches validated
 * `SpecimenStateMessage` telemetry as `axm-specimen-state` events on the host.
 */
export function connectSpecimenFrame<
  TCommandExtra = Record<string, unknown>,
  TStateExtra = Record<string, unknown>,
>(
  specimen: AxmSpecimenElement,
  options?: ConnectSpecimenFrameOptions<TCommandExtra, TStateExtra>,
): SpecimenFrameConnection<TCommandExtra> {
  const stage =
    specimen.stage ??
    specimen.querySelector<HTMLElement>(".axm-specimen-stage") ??
    specimen;

  let iframe =
    options?.iframe ?? stage.querySelector<HTMLIFrameElement>("iframe") ?? null;

  if (!iframe) {
    const src = options?.src ?? specimen.getAttribute("src");
    if (!src) {
      throw new Error(
        "connectSpecimenFrame requires an <iframe> inside the specimen stage or a same-origin `src` option/attribute.",
      );
    }
    if (!isSameOriginUrl(src)) {
      throw new Error(
        `connectSpecimenFrame only permits same-origin http(s) URLs (got ${JSON.stringify(src)}).`,
      );
    }
    iframe = document.createElement("iframe");
    iframe.className = "axm-specimen-iframe";
    iframe.style.display = "block";
    iframe.style.inlineSize = "100%";
    iframe.style.border = "0";
    iframe.src = src;
    iframe.title =
      options?.title ?? specimen.getAttribute("label") ?? "Live specimen";
    stage.append(iframe);
  } else if (options?.src) {
    if (!isSameOriginUrl(options.src)) {
      throw new Error(
        `connectSpecimenFrame only permits same-origin http(s) URLs (got ${JSON.stringify(options.src)}).`,
      );
    }
    iframe.src = options.src;
  }

  const store = options?.themeStore ?? specimen.themeStore ?? getThemeStore();
  specimen.themeStore = store;

  let currentPayload = options?.initialPayload;
  const abort = new AbortController();
  const { signal } = abort;

  const post = () => {
    const win = iframe.contentWindow;
    if (!win) return;
    const msg: SpecimenCommandMessage<TCommandExtra> = {
      type: "axm-specimen-cmd",
      lens: specimen.lens,
      theme: snapshotThemeStore(store),
      ...(currentPayload !== undefined ? { payload: currentPayload } : {}),
    };
    win.postMessage(msg, window.location.origin);
  };

  iframe.addEventListener("load", () => post(), { signal });
  specimen.addEventListener("axm-specimen-lens", () => post(), { signal });
  const unsubTheme = store.subscribe(() => post());

  window.addEventListener(
    "message",
    (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframe.contentWindow) return;
      const data = event.data as SpecimenStateMessage<TStateExtra> | null;
      if (!data || data.type !== "axm-specimen-state") return;
      options?.onState?.(data);
      specimen.dispatchEvent(
        new CustomEvent("axm-specimen-state", {
          bubbles: true,
          detail: data,
        }),
      );
    },
    { signal },
  );

  post();

  return {
    iframe,
    send(payload?: Partial<TCommandExtra>) {
      if (payload !== undefined) {
        if (
          currentPayload !== undefined &&
          currentPayload !== null &&
          typeof currentPayload === "object" &&
          !Array.isArray(currentPayload) &&
          payload !== null &&
          typeof payload === "object" &&
          !Array.isArray(payload)
        ) {
          currentPayload = {
            ...currentPayload,
            ...payload,
          } as TCommandExtra;
        } else {
          currentPayload = payload as TCommandExtra;
        }
      }
      post();
    },
    sync: post,
    dispose() {
      abort.abort();
      unsubTheme();
    },
  };
}

/**
 * Apply a `SpecimenThemeSnapshot` to an iframe's document root (`data-theme`,
 * `color-scheme`, `.hc-simulate`, `.fc-simulate`).
 */
export function applySpecimenTheme(
  theme: SpecimenThemeSnapshot,
  root: HTMLElement = document.documentElement,
): void {
  if (theme.mode === "dark") {
    root.dataset["theme"] = "dark";
    root.style.colorScheme = "dark";
  } else if (theme.mode === "light") {
    root.dataset["theme"] = "light";
    root.style.colorScheme = "light";
  } else {
    delete root.dataset["theme"];
    root.style.colorScheme = "light dark";
  }
  root.classList.toggle("hc-simulate", theme.contrast === "high");
  root.classList.toggle("fc-simulate", theme.contrast === "forced");
}

export interface SpecimenIframeBridgeOptions<
  TCommandExtra = Record<string, unknown>,
> {
  /** Automatically apply incoming `theme` snapshots to `root` (default: `true`). */
  readonly applyTheme?: boolean;
  /** Document root receiving theme classes/attributes (default: `document.documentElement`). */
  readonly root?: HTMLElement;
  /** Called for every validated same-origin `SpecimenCommandMessage` from the parent window. */
  readonly onCommand?: (msg: SpecimenCommandMessage<TCommandExtra>) => void;
}

export interface SpecimenIframeBridge<TStateExtra = Record<string, unknown>> {
  /** Post a `SpecimenStateMessage` to the same-origin parent window. */
  emitState(state: Omit<SpecimenStateMessage<TStateExtra>, "type">): void;
  /** Remove the message listener. */
  dispose(): void;
}

/**
 * Child-side bridge for a same-origin specimen `<iframe>` document.
 *
 * Receives `SpecimenCommandMessage` commands from `window.parent` (validating
 * same-origin and `event.source === window.parent`), applies theme state, and
 * emits `SpecimenStateMessage` telemetry back to the host `<axm-specimen>`.
 */
export function createSpecimenIframeBridge<
  TCommandExtra = Record<string, unknown>,
  TStateExtra = Record<string, unknown>,
>(
  options?: SpecimenIframeBridgeOptions<TCommandExtra>,
): SpecimenIframeBridge<TStateExtra> {
  const abort = new AbortController();
  const autoTheme = options?.applyTheme !== false;
  const root = options?.root ?? document.documentElement;

  window.addEventListener(
    "message",
    (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== window.parent) return;
      const msg = event.data as SpecimenCommandMessage<TCommandExtra> | null;
      if (!msg || msg.type !== "axm-specimen-cmd") return;
      if (autoTheme && msg.theme) {
        applySpecimenTheme(msg.theme, root);
      }
      options?.onCommand?.(msg);
    },
    { signal: abort.signal },
  );

  return {
    emitState(state) {
      if (window.parent && window.parent !== window) {
        const message: SpecimenStateMessage<TStateExtra> = {
          ...state,
          type: "axm-specimen-state",
        };
        window.parent.postMessage(message, window.location.origin);
      }
    },
    dispose() {
      abort.abort();
    },
  };
}
