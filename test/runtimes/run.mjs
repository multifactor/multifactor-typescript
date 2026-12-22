// The shared cases in Deno and Bun: the SDK runs unchanged in Workers, Node,
// Deno, Bun, and browsers. It bundles the
// runner and the SDK's cryptography into one ES module, as the package is
// built, and runs it in the runtime named:
//
//   node sdks/typescript/test/runtimes/run.mjs deno
//   node sdks/typescript/test/runtimes/run.mjs bun
//
// Node runs the same runner under jest, Workers under vitest on Cloudflare,
// and Chromium, Firefox, and WebKit under Playwright
// (e2e/sdk/shared-cases.spec.ts, which bundles it the same way).

import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const CASES_FILE = resolve(
  here,
  "../../../../packages/shared/lib/crypto/platform/cases.json"
);

/** The runner and the SDK's cryptography as one ES module's text. */
async function bundleCases() {
  const result = await build({
    entryPoints: [join(here, "../shared-cases.ts")],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    write: false,
    logLevel: "warning",
  });
  return result.outputFiles[0].text;
}

async function main() {
  const runtime = process.argv[2];
  if (runtime !== "deno" && runtime !== "bun") {
    console.error("usage: node run.mjs deno|bun");
    process.exit(2);
  }
  const out = join(here, ".out");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "shared-cases.mjs"), await bundleCases());
  writeFileSync(
    join(out, "main.mjs"),
    `import { runSharedCases } from "./shared-cases.mjs";
const path = ${JSON.stringify(CASES_FILE)};
const text = typeof Deno !== "undefined" ? await Deno.readTextFile(path) : await Bun.file(path).text();
const file = JSON.parse(text);
const total = Object.values(file.cases).reduce((sum, cases) => sum + cases.length, 0);
const report = await runSharedCases(file);
for (const failure of report.failed) console.error(failure);
console.log(\`\${report.ran - report.failed.length} of \${total} shared cases passed in ${runtime}.\`);
if (report.failed.length > 0 || report.ran !== total) throw new Error("shared cases failed");
`
  );
  const args =
    runtime === "deno"
      ? ["run", `--allow-read=${out},${CASES_FILE}`, join(out, "main.mjs")]
      : ["run", join(out, "main.mjs")];
  const run = spawnSync(runtime, args, { stdio: "inherit" });
  if (run.error) throw run.error;
  process.exit(run.status ?? 1);
}

await main();
