// The types of the package as npm would hold it, in a project of each kind
// that a developer has. The repository's own code can't show this: it reads
// the SDK's sources, with `moduleResolution: bundler`, and 1.0.0 was published
// with types that were `any` under `nodenext` and `node16`.
//
//   npm run build -w multifactor && node sdks/typescript/test/types/run.mjs [<folder of an unpacked package>]
//
// It packs the built package, puts it in an empty project outside the
// repository, and compiles the files beside this one there: strict, and with
// our declarations checked too (`skipLibCheck: false`).
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sdk = join(here, "../..");
const modules = join(sdk, "../../node_modules");

const PROJECTS = [
  {
    module: "nodenext",
    files: ["right.ts", "wrong.ts", "react.tsx", "common.cts"],
  },
  {
    module: "node16",
    files: ["right.ts", "wrong.ts", "react.tsx", "common-import.cts"],
  },
  {
    module: "esnext",
    moduleResolution: "bundler",
    files: ["right.ts", "wrong.ts", "react.tsx", "common.cts"],
  },
];

const project = realpathSync(mkdtempSync(join(tmpdir(), "multifactor-types-")));
let failed = false;
try {
  const installed = join(project, "node_modules/multifactor");
  mkdirSync(dirname(installed), { recursive: true });
  if (process.argv[2]) cpSync(process.argv[2], installed, { recursive: true });
  else {
    const npm = ["pack", "--silent", "--pack-destination", project];
    const packed = execFileSync("npm", npm, {
      cwd: sdk,
      encoding: "utf8",
      shell: process.platform === "win32",
    });
    const file = basename(packed.trim().split("\n").at(-1));
    execFileSync("tar", ["-xzf", file], { cwd: project });
    cpSync(join(project, "package"), installed, { recursive: true });
  }
  // React's own types, for `multifactor/react`.
  mkdirSync(join(project, "node_modules/@types"));
  symlinkSync(
    realpathSync(join(modules, "@types/react")),
    join(project, "node_modules/@types/react"),
    "junction"
  );
  writeFileSync(join(project, "package.json"), '{ "type": "module" }\n');
  for (const { files, ...options } of PROJECTS) {
    for (const file of files)
      copyFileSync(join(here, file), join(project, file));
    writeFileSync(
      join(project, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          skipLibCheck: false,
          noEmit: true,
          target: "es2023",
          lib: ["es2023", "dom", "dom.iterable"],
          jsx: "react-jsx",
          types: [],
          ...options,
        },
        files,
      })
    );
    const tsc = join(modules, "typescript/bin/tsc");
    const { status, stdout } = spawnSync(
      process.execPath,
      [tsc, "-p", project],
      { encoding: "utf8" }
    );
    console.log(`${status === 0 ? "ok    " : "FAILED"} ${options.module}`);
    if (status !== 0) {
      failed = true;
      console.log(stdout);
    }
  }
} finally {
  rmSync(project, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
