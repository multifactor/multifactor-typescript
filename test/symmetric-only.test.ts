/**
 * @jest-environment node
 */
// No public-key code, and no secret compared in anything but constant time,
// as in all eight SDKs. It reads what the package ships (its two
// bundles, the shared module inside them) and the source the SDK is made of.
import { build } from "esbuild";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

const SDK = join(__dirname, "..");
const ROOT = join(SDK, "../..");
const MODULE = join(ROOT, "packages/shared/lib/crypto/platform/index.ts");

/** WebCrypto's public-key algorithms, Node's public-key functions, and the
 *  usual public-key packages. */
const PUBLIC_KEY = [
  /\bRSA-OAEP\b/,
  /\bRSA-PSS\b/,
  /\bRSASSA-PKCS1/,
  /\bECDSA\b/,
  /\bECDH\b/,
  /\bEd25519\b/i,
  /\bX25519\b/i,
  /\bEd448\b/i,
  /\bX448\b/i,
  /\bP-(256|384|521)\b/,
  /\b(generateKeyPair|generateKeyPairSync|createSign|createVerify|publicEncrypt|privateDecrypt|privateEncrypt|publicDecrypt|createECDH|diffieHellman|createDiffieHellman|createPublicKey|createPrivateKey)\b/,
  /\.(publicKey|privateKey)\b/,
  /["'](openpgp|tweetnacl|elliptic|node-forge|jsrsasign|@noble\/curves|@noble\/ed25519|@noble\/secp256k1)["'/]/,
];

async function bundle(
  entry: string,
  platform: "neutral" | "node"
): Promise<string> {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform,
    target: "es2022",
    write: false,
    logLevel: "silent",
  });
  return result.outputFiles.map(file => file.text).join("\n");
}

function sources(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...sources(path));
    else if (/\.tsx?$/.test(name)) found.push(path);
  }
  return found;
}

/** A name that holds a secret value, by its last part. */
const SECRET_NAME =
  /(key|secret|half|mac|token|signature|verifier|fingerprint|receipt|nonce|value)s?$/i;

function lastName(node: ts.Expression): string | undefined {
  if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (
    ts.isElementAccessExpression(node) &&
    ts.isStringLiteral(node.argumentExpression)
  )
    return node.argumentExpression.text;
  if (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node))
    return lastName(node.expression);
  return undefined;
}

/** A side that is not a value at all: a literal, undefined, a type's name, a length. */
function plain(node: ts.Expression): boolean {
  if (ts.isParenthesizedExpression(node)) return plain(node.expression);
  return (
    ts.isLiteralExpression(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    node.kind === ts.SyntaxKind.NullKeyword ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword ||
    (ts.isIdentifier(node) && node.text === "undefined") ||
    ts.isTypeOfExpression(node) ||
    (ts.isPropertyAccessExpression(node) && node.name.text === "length") ||
    (ts.isPrefixUnaryExpression(node) && ts.isNumericLiteral(node.operand))
  );
}

/** Each `===`, `!==`, `==`, or `!=` with a secret-named value on one side and
 *  a value, not a literal, on the other: `file:line: text`. */
export function plainSecretComparisons(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (
        op === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        op === ts.SyntaxKind.EqualsEqualsToken ||
        op === ts.SyntaxKind.ExclamationEqualsToken
      ) {
        const sides = [node.left, node.right];
        const secret = sides.some(side =>
          SECRET_NAME.test(lastName(side) ?? "")
        );
        if (secret && !sides.some(plain)) {
          const { line } = source.getLineAndCharacterOfPosition(
            node.getStart()
          );
          found.push(
            `${relative(ROOT, file).replaceAll("\\", "/")}:${line + 1}: ${node.getText()}`
          );
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("the TypeScript SDK is symmetric only", () => {
  it("ships no public-key code: neither bundle names a public-key algorithm, function, or package", async () => {
    const shipped = [
      await bundle(join(SDK, "src/index.ts"), "neutral"),
      await bundle(join(SDK, "src/cli/main.ts"), "node"),
    ].join("\n");
    expect(shipped).toContain("AES-GCM");
    expect(
      PUBLIC_KEY.filter(pattern => pattern.test(shipped)).map(String)
    ).toEqual([]);
  });

  it("names no public-key code in any source file", () => {
    const found: string[] = [];
    for (const file of [...sources(join(SDK, "src")), MODULE]) {
      const text = readFileSync(file, "utf8");
      for (const pattern of PUBLIC_KEY)
        if (pattern.test(text))
          found.push(
            `${relative(ROOT, file).replaceAll("\\", "/")}: ${pattern}`
          );
    }
    expect(found).toEqual([]);
  });

  it("compares no secret value with == or ===: only in constant time", () => {
    const found = [...sources(join(SDK, "src")), MODULE].flatMap(
      plainSecretComparisons
    );
    expect(found).toEqual([]);
  });

  it("the comparison check finds a plain comparison of a secret", () => {
    const fixture = join(__dirname, "fixtures/plain-comparison.ts");
    // The file and the comparison; the line moves when the file is formatted.
    expect(
      plainSecretComparisons(fixture).map(found => found.replace(/:\d+:/, ":"))
    ).toEqual([
      "sdks/typescript/test/fixtures/plain-comparison.ts: expected.mac === given.mac",
      "sdks/typescript/test/fixtures/plain-comparison.ts: signature != offered",
    ]);
  });
});
