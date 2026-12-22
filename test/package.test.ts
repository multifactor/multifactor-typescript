/**
 * @jest-environment node
 */
// The package as npm will publish it:
// `npm install multifactor` gives the library and the command `multifactor`
// (never `mf`), the README's first line is that install line, and the
// version is the one all eight SDKs share (sdks/VERSION).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { VERSION } from "../src/generated";

const here = join(__dirname, "..");
const pkg = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));

it("is `multifactor` on npm, and brings the command `multifactor` only", () => {
  expect(pkg.name).toBe("multifactor");
  expect(Object.keys(pkg.bin)).toEqual(["multifactor"]);
  expect(pkg.license).toBe("MIT");
});

it("starts its README with the exact install line", () => {
  const [first] = readFileSync(join(here, "README.md"), "utf8").split("\n");
  expect(first).toBe("npm install multifactor");
});

it("has the one version of all eight SDKs, in the package and in the code", () => {
  const version = readFileSync(join(here, "../VERSION"), "utf8").trim();
  expect(pkg.version).toBe(version);
  expect(VERSION).toBe(version);
});

it("depends on nothing: the cryptography is bundled in", () => {
  expect(pkg.dependencies ?? {}).toEqual({});
});
