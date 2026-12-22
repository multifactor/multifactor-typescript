// `npx multifactor init`. It opens the
// console in the browser; the developer signs in, checks the passkey, and
// picks a key; the console's page posts it here; it lands in `.env`, and the
// key is never pasted anywhere, never in an address, and never printed.
//
// The hand-over, through the console's API. It used to be a
// form post from the console's page to a listener on 127.0.0.1, but real
// Safari sends an https page's requests to http://127.0.0.1 and to
// http://localhost nowhere, so a Safari developer could never finish:
//   - The command makes a secret (32 random bytes) and sends only its
//     SHA-256 to POST <console>/api/v1/cli-handovers, which answers a short
//     code. It prints the code and opens <console>/cli?code=<code>. The code
//     opens nothing.
//   - The console's page shows the same code, and the developer picks a key
//     there, after the passkey check.
//   - The command asks POST <console>/api/v1/cli-handovers/claim with the code
//     and the secret, in the body, every 2 seconds. It gets 202 until a key
//     is picked, then the key, once. It never reads a key from an address.
//   - With the key, it writes `MULTIFACTOR_API_KEY=<key>` to `.env` in the
//     current folder (made if missing; `.env` added to `.gitignore` if git
//     would track it) and says where the key went. It gives up after 10
//     minutes.
//
// Then it installs the skill: `/docs/skill/SKILL.md`, as the docs'
// build writes it, unchanged, for each coding agent it finds in the project.

import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { parseApiKey } from "../core/key";

export const CONSOLE_ORIGIN = "https://platform.multifactor.com";
export const SKILL_URL = "https://multifactor.com/docs/skill/SKILL.md";
export const INIT_TIMEOUT_MS = 10 * 60 * 1000;
/** How often the command asks for the key. */
export const POLL_MS = 2000;
const HANDOVERS_PATH = "/api/v1/cli-handovers";
const CLAIM_PATH = "/api/v1/cli-handovers/claim";
/** A code as the console's API makes it. */
const CODE = /^[BCDFGHJKLMNPQRSTVWXZ2-9]{4}-[BCDFGHJKLMNPQRSTVWXZ2-9]{4}$/;

/** A coding agent, and the folder its own docs name for a project's skills. */
export interface SkillAgent {
  name: string;
  /** Files or folders whose presence says the project uses the agent. */
  marks: string[];
  /** Where the skill goes, from the project's folder. */
  path: string;
  /** The variable the agent sets for the commands it runs: when it is set,
   *  the agent is the one running this command, in a project that may have
   *  no mark of it yet (a new one). */
  variable?: string;
}

export const SKILL_AGENTS: SkillAgent[] = [
  {
    name: "Claude Code",
    marks: [".claude", "CLAUDE.md"],
    path: ".claude/skills/multifactor/SKILL.md",
    variable: "CLAUDECODE",
  },
  {
    name: "Cursor",
    marks: [".cursor", ".cursorrules"],
    path: ".cursor/skills/multifactor/SKILL.md",
  },
  {
    name: "Codex",
    marks: [".codex", "AGENTS.md"],
    path: ".agents/skills/multifactor/SKILL.md",
  },
];

export interface InitOptions {
  cwd: string;
  out: (text: string) => void;
  err: (text: string) => void;
  /** The console's origin: MULTIFACTOR_PLATFORM_URL, else production's. */
  consoleOrigin?: string;
  /** The skill's address: MULTIFACTOR_SKILL_URL, else the docs'. */
  skillUrl?: string;
  /** How the browser is opened; the system's own by default. */
  openBrowser?: (url: string) => void;
  timeoutMs?: number;
  /** How often to ask for the key; POLL_MS by default. */
  pollMs?: number;
  fetch?: typeof fetch;
  /** Called with the address opened and its code (the tests open it). */
  onOpened?: (url: string, code: string) => void;
  /** The environment, where a running agent's variable is read:
   *  `process.env` unless given. */
  env?: NodeJS.ProcessEnv;
}

/** Opens an address in the system's browser, or, when `BROWSER` names a
 *  command, with that command, as other tools do (a remote shell, a
 *  container, a test that plays the browser). The address holds no secret,
 *  and is only ever our console's, with a code of letters, digits and a dash. */
export function openInBrowser(
  url: string,
  browser = process.env.BROWSER
): void {
  const [command, args] = browser
    ? [`${browser} "${url}"`, []]
    : process.platform === "win32"
      ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  const child = spawn(command, args, {
    stdio: "ignore",
    detached: true,
    windowsHide: true,
    shell: Boolean(browser),
  });
  child.on("error", () => undefined);
  child.unref();
}

/** Writes the key to `.env`, replacing an earlier MULTIFACTOR_API_KEY line and
 *  keeping every other. */
export function saveKey(cwd: string, key: string): string {
  const file = join(cwd, ".env");
  const line = `MULTIFACTOR_API_KEY=${key}`;
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  const lines =
    before === "" ? [] : before.replace(/\r?\n$/, "").split(/\r?\n/);
  const at = lines.findIndex(text =>
    /^\s*(export\s+)?MULTIFACTOR_API_KEY\s*=/.test(text)
  );
  if (at === -1) lines.push(line);
  else lines[at] = line;
  writeFileSync(file, `${lines.join("\n")}\n`, { mode: 0o600 });
  return file;
}

/** The environment for a git about the folder itself: without any `GIT_*`
 *  variable, which a git hook (or a parent git) would otherwise point at
 *  another repository. */
export function gitEnvironment(
  env: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(env).filter(
      ([name]) => !name.toUpperCase().startsWith("GIT_")
    )
  );
}

/** Adds `.env` to `.gitignore`, unless git ignores it already or the file
 *  lists it; answers whether it did. */
export function ignoreEnv(cwd: string): boolean {
  const git = { cwd, env: gitEnvironment(), windowsHide: true };
  const inside = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], {
    ...git,
    encoding: "utf8",
  });
  // In a repository, only when git would track .env. Outside one, too: a
  // folder that becomes a repository later still keeps the key out of it.
  if (
    inside.status === 0 &&
    inside.stdout.trim() === "true" &&
    spawnSync("git", ["check-ignore", "-q", ".env"], git).status === 0
  )
    return false;
  const file = join(cwd, ".gitignore");
  const before = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (before.split(/\r?\n/).some(line => line.trim() === ".env")) return false;
  const gap = before === "" || before.endsWith("\n") ? "" : "\n";
  writeFileSync(file, `${before}${gap}.env\n`);
  return true;
}

/** The agents whose marks are in the folder, and the agent running this
 *  command, by its variable. */
export function agentsIn(
  cwd: string,
  env: NodeJS.ProcessEnv = process.env
): SkillAgent[] {
  return SKILL_AGENTS.filter(
    agent =>
      agent.marks.some(mark => existsSync(join(cwd, mark))) ||
      (agent.variable !== undefined && Boolean(env[agent.variable]))
  );
}

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

/** Why a hand-over ended without a key. */
export class HandoverEnded extends Error {}

/** Hands a key over through the console's API: starts the hand-over, calls
 *  `onCode` with the address to open and its code, then asks for the key
 *  until it comes; answers it. Throws "timed out" after `timeoutMs`, and
 *  HandoverEnded when the console's API no longer knows the code. */
export async function receiveKey(options: {
  consoleOrigin: string;
  timeoutMs: number;
  pollMs?: number;
  fetch?: typeof fetch;
  onCode: (url: string, code: string) => void;
}): Promise<string> {
  const ask = options.fetch ?? fetch;
  const json = { "content-type": "application/json" };
  // The secret never leaves this process but to claim the key, in a body.
  const secret = randomBytes(32).toString("base64url");
  const started = await ask(`${options.consoleOrigin}${HANDOVERS_PATH}`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({
      secret_hash: createHash("sha256").update(secret).digest("base64url"),
    }),
  });
  if (started.status !== 201)
    throw new Error(`the console's API answered ${started.status}`);
  const { code } = (await started.json()) as { code?: unknown };
  if (typeof code !== "string" || !CODE.test(code))
    throw new Error("the console's API answered no code");
  options.onCode(`${options.consoleOrigin}/cli?code=${code}`, code);

  const until = Date.now() + options.timeoutMs;
  while (Date.now() < until) {
    await sleep(Math.min(options.pollMs ?? POLL_MS, until - Date.now()));
    let answer: Response;
    try {
      answer = await ask(`${options.consoleOrigin}${CLAIM_PATH}`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ code, secret }),
      });
    } catch {
      continue; // The network, for a moment: ask again.
    }
    if (answer.status === 202 || answer.status === 429 || answer.status >= 500)
      continue;
    if (answer.status === 404) throw new HandoverEnded("ended");
    if (answer.status !== 200)
      throw new Error(`the console's API answered ${answer.status}`);
    const { key } = (await answer.json()) as { key?: unknown };
    if (typeof key !== "string")
      throw new Error("the console's API sent no key");
    try {
      if (parseApiKey(key).kept === undefined) throw new Error();
    } catch {
      throw new Error("the console's API sent no whole key");
    }
    return key;
  }
  throw new Error("timed out");
}

/** Downloads the skill and writes it, unchanged, for each agent found. */
export async function installSkill(
  options: Pick<InitOptions, "cwd" | "out" | "err" | "fetch" | "env"> & {
    skillUrl: string;
  }
): Promise<string[]> {
  const agents = agentsIn(options.cwd, options.env);
  if (agents.length === 0) {
    options.out(
      "No coding agent's folder here (.claude, .cursor, .codex), so no skill was installed.\n"
    );
    return [];
  }
  let skill: string;
  try {
    const response = await (options.fetch ?? fetch)(options.skillUrl);
    if (!response.ok) throw new Error(String(response.status));
    skill = await response.text();
  } catch (error) {
    options.err(
      `Could not download the skill from ${options.skillUrl} (${error instanceof Error ? error.message : String(error)}).\n`
    );
    return [];
  }
  const written: string[] = [];
  for (const agent of agents) {
    const file = join(options.cwd, agent.path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, skill);
    written.push(file);
    options.out(
      `Installed the Multifactor skill for ${agent.name}: ${relative(options.cwd, file).replaceAll("\\", "/")}\n`
    );
  }
  return written;
}

/** `npx multifactor init`; answers the exit code. */
export async function runInit(options: InitOptions): Promise<number> {
  const consoleOrigin = (options.consoleOrigin ?? CONSOLE_ORIGIN).replace(
    /\/+$/,
    ""
  );
  let key: string;
  try {
    key = await receiveKey({
      consoleOrigin,
      timeoutMs: options.timeoutMs ?? INIT_TIMEOUT_MS,
      pollMs: options.pollMs,
      fetch: options.fetch,
      onCode: (url, code) => {
        // DRAFT: the line with the code.
        options.out(
          `Opening the Multifactor console to pick your app's API key.\nIf your browser did not open, go to ${url}\nYour code is ${code}. Pick a key only on a page that shows it.\n`
        );
        (options.openBrowser ?? openInBrowser)(url);
        options.onOpened?.(url, code);
      },
    });
  } catch (error) {
    options.err(
      error instanceof Error && error.message === "timed out"
        ? "No key came within 10 minutes. Run npx multifactor init again.\n"
        : error instanceof HandoverEnded
          ? // DRAFT.
            "This code ended before a key came. Run npx multifactor init again.\n"
          : `multifactor init: ${error instanceof Error ? error.message : String(error)}\n`
    );
    return 1;
  }
  return finishInit(options, key);
}

/** With the key: saves it in `.env`, keeps `.env` out of git, says where it
 *  went, and installs the skill. */
export async function finishInit(
  options: Pick<
    InitOptions,
    "cwd" | "out" | "err" | "fetch" | "skillUrl" | "env"
  >,
  key: string
): Promise<number> {
  const file = saveKey(options.cwd, key);
  const ignored = ignoreEnv(options.cwd);
  options.out(
    `Saved your API key as MULTIFACTOR_API_KEY in ${relative(options.cwd, file) || ".env"}${ignored ? ", and added .env to .gitignore" : ""}.\n`
  );
  await installSkill({ ...options, skillUrl: options.skillUrl ?? SKILL_URL });
  return 0;
}
