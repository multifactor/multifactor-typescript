// What symmetric-only.test.ts must find: two secrets compared in plain time.
// Not imported by anything.
export function check(
  expected: { mac: string },
  given: { mac: string },
  signature: string,
  offered: string
) {
  const ok =
    expected.mac === given.mac &&
    typeof signature === "string" &&
    signature.length === offered.length &&
    !(signature != offered);
  return ok && given.mac !== undefined;
}
