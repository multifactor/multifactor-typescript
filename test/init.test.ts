/**
 * @jest-environment node
 */
// `npx multifactor init`, the command's side, once
// it has the key: `.env`, `.gitignore` and the skill; and the browser it
// opens. The hand-over itself (the code, the console's page, the claim) runs
// against the real stack: the API's side in test/cloudflare/cli-handover.test.ts,
// and the whole command with the console's own page in e2e/platform/cli.spec.ts.
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { newApiKey } from "../../../packages/shared/lib/crypto/platform/index";
import {
  finishInit,
  gitEnvironment,
  openInBrowser,
  saveKey,
} from "../src/cli/init";

const SKILL =
  "---\nname: multifactor\ndescription: Multifactor.\n---\n\n# Multifactor\n";

function folder(): string {
  return mkdtempSync(join(tmpdir(), "multifactor-init-"));
}

async function skillServer(): Promise<{ url: string; close: () => void }> {
  const server = createServer((req, res) => {
    if (req.url === "/docs/skill/SKILL.md")
      res.writeHead(200, { "content-type": "text/markdown" }).end(SKILL);
    else res.writeHead(404).end();
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/docs/skill/SKILL.md`,
    close: () => server.close(),
  };
}

/** The command's last part, with `key`: what it printed and its exit code. */
async function finish(
  cwd: string,
  skillUrl: string,
  key: string,
  // No running agent's variable, whichever agent runs these tests.
  env: NodeJS.ProcessEnv = {}
) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await finishInit(
    {
      cwd,
      out: text => out.push(text),
      err: text => err.push(text),
      skillUrl,
      env,
    },
    key
  );
  return { code, out: out.join(""), err: err.join("") };
}

describe("npx multifactor init, with the key", () => {
  it("saves the key in .env, and never prints it", async () => {
    const cwd = folder();
    const skill = await skillServer();
    try {
      const { key } = newApiKey();
      const done = await finish(cwd, skill.url, key);
      expect(done.code).toBe(0);
      expect(readFileSync(join(cwd, ".env"), "utf8")).toBe(
        `MULTIFACTOR_API_KEY=${key}\n`
      );
      expect(done.out).toContain(
        "Saved your API key as MULTIFACTOR_API_KEY in .env"
      );
      expect(done.out + done.err).not.toContain(key);
    } finally {
      skill.close();
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("adds .env to .gitignore when git would track it, and not when it is ignored already", async () => {
    const cwd = folder();
    const skill = await skillServer();
    try {
      // Never the hook's repository: no GIT_* variable, and the temp folder.
      spawnSync("git", ["init", "-q"], { cwd, env: gitEnvironment() });
      writeFileSync(join(cwd, ".gitignore"), "node_modules");
      const done = await finish(cwd, skill.url, newApiKey().key);
      expect(done.code).toBe(0);
      expect(readFileSync(join(cwd, ".gitignore"), "utf8")).toBe(
        "node_modules\n.env\n"
      );
      expect(done.out).toContain("added .env to .gitignore");
      expect(
        spawnSync("git", ["check-ignore", "-q", ".env"], {
          cwd,
          env: gitEnvironment(),
        }).status
      ).toBe(0);

      const again = await finish(cwd, skill.url, newApiKey().key);
      expect(again.code).toBe(0);
      expect(readFileSync(join(cwd, ".gitignore"), "utf8")).toBe(
        "node_modules\n.env\n"
      );
    } finally {
      skill.close();
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("outside a repository it adds .env to .gitignore too, and only once", async () => {
    const cwd = folder();
    const skill = await skillServer();
    try {
      for (let i = 0; i < 2; i++)
        expect((await finish(cwd, skill.url, newApiKey().key)).code).toBe(0);
      expect(readFileSync(join(cwd, ".gitignore"), "utf8")).toBe(".env\n");
    } finally {
      skill.close();
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("installs the skill for the agent running it, by its variable, in a new project with no mark of it", async () => {
    const cwd = folder();
    const skill = await skillServer();
    try {
      const done = await finish(cwd, skill.url, newApiKey().key, {
        CLAUDECODE: "1",
      });
      expect(done.code).toBe(0);
      expect(
        readFileSync(join(cwd, ".claude/skills/multifactor/SKILL.md"), "utf8")
      ).toBe(SKILL);
      expect(existsSync(join(cwd, ".agents"))).toBe(false);
      expect(existsSync(join(cwd, ".cursor"))).toBe(false);
    } finally {
      skill.close();
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("installs the skill, unchanged, for each coding agent it finds, and for no other", async () => {
    const cwd = folder();
    const skill = await skillServer();
    try {
      mkdirSync(join(cwd, ".claude"));
      writeFileSync(join(cwd, "AGENTS.md"), "# Agents\n");
      const done = await finish(cwd, skill.url, newApiKey().key);
      expect(done.code).toBe(0);
      expect(
        readFileSync(join(cwd, ".claude/skills/multifactor/SKILL.md"), "utf8")
      ).toBe(SKILL);
      expect(
        readFileSync(join(cwd, ".agents/skills/multifactor/SKILL.md"), "utf8")
      ).toBe(SKILL);
      expect(existsSync(join(cwd, ".cursor"))).toBe(false);
      expect(done.out).toContain(
        "Installed the Multifactor skill for Claude Code: .claude/skills/multifactor/SKILL.md"
      );
      expect(done.out).toContain(
        "Installed the Multifactor skill for Codex: .agents/skills/multifactor/SKILL.md"
      );
    } finally {
      skill.close();
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});

it("hands the console's address to the command in BROWSER, when one is named, in place of the system's browser", async () => {
  const cwd = folder();
  try {
    // The command: a script that writes the address it was given.
    const script = join(cwd, "browser.js");
    const got = join(cwd, "address.txt");
    writeFileSync(
      script,
      `require("node:fs").writeFileSync(${JSON.stringify(got)}, process.argv[2]);`
    );
    const url = "https://platform.multifactor.com/cli?code=BCDF-2345";
    openInBrowser(url, `node ${JSON.stringify(script)}`);
    for (let i = 0; i < 100 && !existsSync(got); i++)
      await new Promise(resolve => setTimeout(resolve, 100));
    expect(readFileSync(got, "utf8")).toBe(url);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

it("keeps every other line of .env, and writes only the one key", () => {
  const cwd = folder();
  try {
    writeFileSync(
      join(cwd, ".env"),
      "A=1\r\nexport MULTIFACTOR_API_KEY=old\r\nB=2"
    );
    saveKey(cwd, "mf_new");
    expect(readFileSync(join(cwd, ".env"), "utf8")).toBe(
      "A=1\nMULTIFACTOR_API_KEY=mf_new\nB=2\n"
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
