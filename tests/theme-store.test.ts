import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createThemeStore,
  DEFAULT_ACCENT,
  DEFAULT_BRAND,
} from "../src/theme-store.ts";

function installDomEnv() {
  const local = new Map<string, string>();
  const session = new Map<string, string>();
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const dataset: Record<string, string> = {};
  const triggerAttrs = new Map<string, string>();
  const fakeTrigger = {
    title: "",
    setAttribute(k: string, v: string) {
      triggerAttrs.set(k, v);
    },
  };
  const root = {
    dataset,
    classList: {
      toggle(cls: string, force?: boolean) {
        if (force) classes.add(cls);
        else classes.delete(cls);
      },
      has: (cls: string) => classes.has(cls),
    },
    getAttribute: (k: string) => attrs.get(k) ?? null,
    setAttribute: (k: string, v: string) => {
      attrs.set(k, v);
    },
    removeAttribute: (k: string) => {
      attrs.delete(k);
    },
  };

  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    sessionStorage: globalThis.sessionStorage,
  };

  const makeStorage = (map: Map<string, string>) => ({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  });

  (globalThis as { localStorage: unknown }).localStorage = makeStorage(local);
  (globalThis as { sessionStorage: unknown }).sessionStorage =
    makeStorage(session);
  const winListeners = new Map<string, Set<(event: unknown) => void>>();
  (globalThis as { window: unknown }).window = {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      let set = winListeners.get(type);
      if (!set) {
        set = new Set();
        winListeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener: (type: string, fn: (event: unknown) => void) => {
      winListeners.get(type)?.delete(fn);
    },
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  };
  (globalThis as { document: unknown }).document = {
    documentElement: root,
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelectorAll: () => [],
    querySelector: (sel: string) =>
      sel === ".theme-trigger" || sel === ".my-btn" ? fakeTrigger : null,
  };

  return {
    local,
    session,
    attrs,
    classes,
    triggerAttrs,
    fakeTrigger,
    dispatchWindow(type: string, event: unknown) {
      for (const fn of winListeners.get(type) ?? []) fn(event);
    },
    restore() {
      Object.assign(globalThis, prev);
    },
  };
}

describe("createThemeStore", () => {
  it("supports custom storage keys, theme attribute, and trigger selector without Typebook defaults", () => {
    const env = installDomEnv();
    try {
      const store = createThemeStore({
        storageKey: "my-app-theme",
        sessionKey: "my-app-session",
        themeAttribute: "data-app-scheme",
        radioInputName: null,
        triggerSelector: ".my-btn",
        defaultBrand: "#112233",
        defaultAccent: "#445566",
      });

      assert.deepEqual(store.getState(), {
        scheme: "system",
        regime: "default",
        brandHex: "#112233",
        accentHex: "#445566",
      });
      assert.equal(store.isModified(), false);

      store.setScheme("dark");
      assert.equal(env.local.get("my-app-theme"), "dark");
      assert.equal(env.local.has("reader-theme"), false);
      assert.equal(env.attrs.get("data-app-scheme"), "dark");
      assert.equal(env.attrs.has("data-theme"), false);
      assert.equal(env.triggerAttrs.get("aria-label"), "Theme: Dark");

      store.setRegime("forced");
      assert.equal(env.classes.has("fc-simulate"), true);
      assert.equal(env.session.has("my-app-session"), true);

      store.resetAll();
      assert.equal(env.local.has("my-app-theme"), false);
      assert.equal(env.attrs.has("data-app-scheme"), false);
      assert.equal(store.isModified(), false);
      store.dispose();
    } finally {
      env.restore();
    }
  });

  it("preserves backward-compatible Typebook defaults when called with no options", () => {
    const env = installDomEnv();
    try {
      const store = createThemeStore();
      assert.equal(store.getState().brandHex, DEFAULT_BRAND);
      assert.equal(store.getState().accentHex, DEFAULT_ACCENT);

      store.setScheme("light");
      assert.equal(env.local.get("reader-theme"), "light");
      assert.equal(env.attrs.get("data-theme"), "light");
      assert.equal(env.triggerAttrs.get("aria-label"), "Theme: Light");
      store.dispose();
    } finally {
      env.restore();
    }
  });

  it("applies a previously stored scheme on initialization", () => {
    const env = installDomEnv();
    try {
      env.local.set("reader-theme", "dark");
      const store = createThemeStore();
      assert.equal(store.getState().scheme, "dark");
      assert.equal(env.attrs.get("data-theme"), "dark");
      assert.equal(env.triggerAttrs.get("aria-label"), "Theme: Dark");
      store.dispose();
    } finally {
      env.restore();
    }
  });

  it("synchronizes document attributes when another tab updates or clears storage", () => {
    const env = installDomEnv();
    try {
      const store = createThemeStore();
      store.setScheme("light");
      assert.equal(env.attrs.get("data-theme"), "light");

      env.local.set("reader-theme", "dark");
      env.dispatchWindow("storage", { key: "reader-theme" });
      assert.equal(store.getState().scheme, "dark");
      assert.equal(env.attrs.get("data-theme"), "dark");

      env.local.delete("reader-theme");
      env.dispatchWindow("storage", { key: "reader-theme" });
      assert.equal(store.getState().scheme, "system");
      assert.equal(env.attrs.has("data-theme"), false);
      store.dispose();
    } finally {
      env.restore();
    }
  });
});
