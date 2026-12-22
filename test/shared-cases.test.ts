/**
 * @jest-environment node
 */
// The shared cases in Node: every case of the shared file,
// through the cryptography the SDK bundles. Workers, Deno, Bun, and a
// browser run the same runner (see test/runtimes/).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runSharedCases, type SharedCases } from "./shared-cases";

const FILE = join(
  __dirname,
  "../../../packages/shared/lib/crypto/platform/cases.json"
);

it("passes every shared case in Node", async () => {
  const file = JSON.parse(readFileSync(FILE, "utf8")) as SharedCases;
  const total = Object.values(file.cases).reduce(
    (sum, cases) => sum + cases.length,
    0
  );
  const report = await runSharedCases(file);
  expect(report.failed).toEqual([]);
  expect(report.ran).toBe(total);
});
