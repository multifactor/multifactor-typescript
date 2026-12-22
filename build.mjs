// Builds the package for npm: one bundled ES module per
// entry, with the shared cryptography inside it, so the package
// has no dependency; and the type declarations beside them.

import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");
rmSync(dist, { recursive: true, force: true });

const shared = {
  bundle: true,
  format: "esm",
  target: "es2022",
  sourcemap: true,
  legalComments: "inline",
  logLevel: "warning",
};

// The SDK: the same file for Workers, Node, Deno, Bun, and browsers.
await build({
  ...shared,
  platform: "neutral",
  entryPoints: { index: join(here, "src/index.ts") },
  outdir: dist,
});

// The browser's parts, each its own entry, so none reaches a server's bundle:
// the window's opener, the viewer as a plain script, and the React component.
await build({
  ...shared,
  platform: "browser",
  entryPoints: {
    browser: join(here, "src/browser/index.ts"),
    viewer: join(here, "src/viewer/index.ts"),
    react: join(here, "src/react/index.tsx"),
  },
  external: ["react", "react/jsx-runtime"],
  jsx: "automatic",
  outdir: dist,
});

// The viewer as one prebuilt file for a <script> tag: `MultifactorViewer.mountViewer`.
await build({
  ...shared,
  format: "iife",
  globalName: "MultifactorViewer",
  platform: "browser",
  entryPoints: { "viewer.global": join(here, "src/viewer/index.ts") },
  outdir: dist,
});

// The command, for Node.
await build({
  ...shared,
  platform: "node",
  entryPoints: { cli: join(here, "src/cli/main.ts") },
  outdir: dist,
});

// Declarations: `dist/types/` mirrors the repository from its root, because
// the SDK's types include the shared module.
execFileSync(
  process.execPath,
  [
    join(here, "../../node_modules/typescript/bin/tsc"),
    "-p",
    join(here, "tsconfig.build.json"),
  ],
  { stdio: "inherit" }
);
