import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const srcDir = resolve(root, "src");
const distDir = resolve(root, "dist");

mkdirSync(distDir, { recursive: true });

for (const file of [
  "controls.css",
  "tokens.css",
  "theme-popover.css",
  "specimen.css",
  "standalone.css",
]) {
  copyFileSync(resolve(srcDir, file), resolve(distDir, file));
}
