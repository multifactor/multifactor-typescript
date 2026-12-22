// The command's entry point: `bin/multifactor.js` runs the build of this file.

import { run } from "./index";

process.exitCode = await run(process.argv.slice(2), {
  out: text => process.stdout.write(text),
  err: text => process.stderr.write(text),
  cwd: process.cwd(),
  env: process.env,
});
