/**
 * @jest-environment node
 */
// The command's API calls: every call of the API has a
// command, read from the generated table, and its words become the SDK
// method's arguments. Its calls against the real API run in
// test/cloudflare/sdk/.
import { CALLS } from "../src/generated";
import {
  findCall,
  methodArguments,
  parseCall,
  UsageError,
} from "../src/cli/calls";
import { readDotEnv, run, setting } from "../src/cli/index";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const call = (...command: string[]) => {
  const entry = findCall(CALLS, command);
  if (entry === undefined) throw new Error(`no ${command.join(" ")}`);
  return entry;
};

describe("every call has a command", () => {
  it("one command per call, each its own words, from the document's names", () => {
    const commands = CALLS.map(entry => entry.command.join(" "));
    expect(new Set(commands).size).toBe(CALLS.length);
    expect(commands).toEqual(
      expect.arrayContaining([
        "services list",
        "portals create",
        "sessions start",
        "sessions viewer-tokens create",
        "webhook-endpoints roll-secret",
      ])
    );
  });

  it("finds the longest command the words start with", () => {
    expect(
      findCall(CALLS, [
        "sessions",
        "viewer-tokens",
        "create",
        "ses_P4tG7hM2qZ9d",
      ])?.operationId
    ).toBe("sessions.viewerTokens.create");
    expect(
      findCall(CALLS, ["sessions", "end", "ses_P4tG7hM2qZ9d"])?.operationId
    ).toBe("sessions.end");
    expect(
      findCall(CALLS, ["sessions", "viewers", "end", "ses_P4tG7hM2qZ9d"])
        ?.operationId
    ).toBe("sessions.viewers.end");
    expect(findCall(CALLS, ["nothing"])).toBeUndefined();
  });

  it("leaves out of the flags what the SDK makes itself", () => {
    const fields = (entry: ReturnType<typeof call>) =>
      entry.bodyFields.map(flag => flag.name);
    expect(fields(call("portals", "create"))).not.toEqual(
      expect.arrayContaining(["n"])
    );
    for (const filled of ["n", "api_half", "page_half", "secret_version"])
      expect(fields(call("portals", "create"))).not.toContain(filled);
    for (const filled of ["link", "code", "secret_version", "start_token"])
      expect(fields(call("sessions", "start"))).not.toContain(filled);
    expect(fields(call("sessions", "start"))).toContain("account");
  });
});

describe("a command's words", () => {
  it("path values in order, flags by the API's names or with dashes, numbers read as numbers", () => {
    const entry = call("sessions", "log");
    const parsed = parseCall(entry, [
      "ses_P4tG7hM2qZ9d",
      "--after",
      "40",
      "--limit=5",
    ]);
    expect(methodArguments(parsed)).toEqual([
      "ses_P4tG7hM2qZ9d",
      { after: 40, limit: 5 },
    ]);

    const start = parseCall(call("sessions", "start"), [
      "--account",
      "acc_Q3mZ8vT1sB6n",
      "--expires-in",
      "2h",
    ]);
    expect(methodArguments(start)).toEqual([
      { account: "acc_Q3mZ8vT1sB6n", expires_in: "2h" },
    ]);
  });

  it("a list given more than once, or with commas", () => {
    const parsed = parseCall(call("portals", "create"), [
      "--services",
      "amazon.com,ebay.com",
      "--services",
      "svc_3f1c2b7e9a4d4c1f8b2e6a5d0c9b8a7e",
      "--access",
      "read_only",
    ]);
    expect(methodArguments(parsed)).toEqual([
      {
        services: [
          "amazon.com",
          "ebay.com",
          "svc_3f1c2b7e9a4d4c1f8b2e6a5d0c9b8a7e",
        ],
        access: "read_only",
      },
    ]);
  });

  it("--data gives the whole body, and flags are laid over it", () => {
    const parsed = parseCall(call("portals", "create"), [
      "--data",
      '{"access":"custom","custom":{"groups":["orders"],"actions":[]}}',
      "--expires_at",
      "2027-01-01T00:00:00Z",
    ]);
    expect(methodArguments(parsed)).toEqual([
      {
        access: "custom",
        custom: { groups: ["orders"], actions: [] },
        expires_at: "2027-01-01T00:00:00Z",
      },
    ]);
  });

  it("refuses what the call does not take, a missing path value, and a missing required flag", () => {
    expect(() => parseCall(call("services", "list"), ["--nope", "1"])).toThrow(
      UsageError
    );
    expect(() => parseCall(call("services", "get"), [])).toThrow(
      "Usage: multifactor services get <service_id>"
    );
    expect(() => parseCall(call("sessions", "start"), [])).toThrow(
      "--account is required."
    );
    expect(() =>
      parseCall(call("sessions", "log"), [
        "ses_P4tG7hM2qZ9d",
        "--limit",
        "many",
      ])
    ).toThrow("--limit takes a number.");
    expect(() =>
      parseCall(call("services", "get"), ["svc_1", "--all"])
    ).toThrow("--all is for a list.");
  });
});

describe("the key", () => {
  it("reads MULTIFACTOR_API_KEY from the environment first, then from the folder's .env", () => {
    const dir = mkdtempSync(join(tmpdir(), "multifactor-cli-"));
    try {
      writeFileSync(
        join(dir, ".env"),
        '# saved by npx multifactor init\nOTHER=1\nexport MULTIFACTOR_API_URL="http://127.0.0.1:9620"\nMULTIFACTOR_API_KEY=from-file # a note\n'
      );
      expect(setting("MULTIFACTOR_API_KEY", dir, {})).toBe("from-file");
      expect(setting("MULTIFACTOR_API_URL", dir, {})).toBe(
        "http://127.0.0.1:9620"
      );
      expect(
        setting("MULTIFACTOR_API_KEY", dir, { MULTIFACTOR_API_KEY: "from-env" })
      ).toBe("from-env");
      expect(
        setting("MULTIFACTOR_API_KEY", join(dir, "missing"), {})
      ).toBeUndefined();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("with no key anywhere, says how to save one and calls nothing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "multifactor-cli-"));
    const err: string[] = [];
    const calls: string[] = [];
    try {
      const code = await run(["services", "list"], {
        out: () => undefined,
        err: text => err.push(text),
        cwd: dir,
        env: {},
        fetch: async input => {
          calls.push(String(input));
          return new Response("{}");
        },
      });
      expect(code).toBe(1);
      expect(err.join("")).toContain("npx multifactor init");
      expect(calls).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reads quotes and comments in a .env as dotenv does", () => {
    expect(readDotEnv("A='x y'\nB=\"z\"\nC=w # note\n# D=no\n")).toEqual({
      A: "x y",
      B: "z",
      C: "w",
    });
  });
});

describe("help", () => {
  it("lists every command with the install line, and each command's flags", async () => {
    const out: string[] = [];
    const io = {
      out: (text: string) => out.push(text),
      err: () => undefined,
      cwd: tmpdir(),
      env: {},
    };
    expect(await run(["--help"], io)).toBe(0);
    const overview = out.join("");
    expect(overview).toContain("npm install multifactor");
    for (const entry of CALLS)
      expect(overview).toContain(entry.command.join(" "));
    out.length = 0;
    expect(await run(["sessions", "start", "--help"], io)).toBe(0);
    expect(out.join("")).toContain("--account <string> (required)");
  });
});
