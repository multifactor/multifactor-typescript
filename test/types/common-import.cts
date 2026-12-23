// The same file for `node16`, where TypeScript takes no `require` of an ES module: `import()` instead.
export async function calls(): Promise<void> {
  const { Multifactor } = await import("multifactor");
  const multifactor = new Multifactor({ apiKey: "from the environment" });
  // @ts-expect-error no such call
  void multifactor.portals.thisCallDoesNotExist();
}
