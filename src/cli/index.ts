// The command `multifactor` (`npx multifactor`; never `mf`). Its
// API calls print JSON. It reads the key from
// MULTIFACTOR_API_KEY, or from the `.env` of the current folder, where
// `npx multifactor init` saves it.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MultifactorError } from "../core/errors";
import { CALLS, VERSION } from "../generated";
import { Multifactor } from "../multifactor";
import { StartedSession } from "../session";
import { runInit } from "./init";
import {
  callHelp,
  findCall,
  methodArguments,
  parseCall,
  UsageError,
} from "./calls";

const INSTALL = "npm install multifactor";

/** NAME=value lines of a `.env` file: comments, `export`, and quotes allowed. */
export function readDotEnv(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const match =
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    let raw = match[2]!;
    if (
      (raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'"))
    ) {
      raw = raw.slice(1, -1);
    } else {
      raw = raw.replace(/\s+#.*$/, "");
    }
    values[match[1]!] = raw;
  }
  return values;
}

/** A setting from the environment, else from `.env` in the folder. */
export function setting(
  name: string,
  cwd: string,
  env: NodeJS.ProcessEnv
): string | undefined {
  const fromEnv = env[name];
  if (fromEnv !== undefined && fromEnv !== "") return fromEnv;
  try {
    const value = readDotEnv(readFileSync(join(cwd, ".env"), "utf8"))[name];
    return value === "" ? undefined : value;
  } catch {
    return undefined;
  }
}

function overview(): string {
  const lines = [
    `multifactor ${VERSION}: Multifactor's command. Install the SDK and the command with \`${INSTALL}\`.`,
    "",
    "Every call prints JSON. Run `multifactor <command> --help` for one command's flags.",
    "",
    `  ${"init".padEnd(Math.max(...CALLS.map(entry => entry.command.join(" ").length)))}  Save your app's API key in this project, and install the skill`,
  ];
  const width = Math.max(...CALLS.map(entry => entry.command.join(" ").length));
  for (const entry of CALLS)
    lines.push(`  ${entry.command.join(" ").padEnd(width)}  ${entry.summary}`);
  return lines.join("\n");
}

interface Io {
  out: (text: string) => void;
  err: (text: string) => void;
  cwd: string;
  env: NodeJS.ProcessEnv;
  fetch?: typeof fetch;
}

function print(io: Io, value: unknown): void {
  io.out(`${JSON.stringify(value, null, 2)}\n`);
}

/** Runs the command; returns its exit code. */
export async function run(argv: readonly string[], io: Io): Promise<number> {
  const [first] = argv;
  if (
    first === undefined ||
    first === "help" ||
    first === "--help" ||
    first === "-h"
  ) {
    io.out(`${overview()}\n`);
    return first === undefined ? 2 : 0;
  }
  if (first === "--version" || first === "-v" || first === "version") {
    io.out(`${VERSION}\n`);
    return 0;
  }
  if (first === "init") {
    if (argv.includes("--help") || argv.includes("-h")) {
      io.out(
        "multifactor init\n\nOpens the Multifactor console in your browser to pick your app's API key, saves it as MULTIFACTOR_API_KEY in this folder's .env, and installs the Multifactor skill for the coding agents it finds here.\n"
      );
      return 0;
    }
    return runInit({
      cwd: io.cwd,
      out: io.out,
      err: io.err,
      consoleOrigin: io.env.MULTIFACTOR_PLATFORM_URL || undefined,
      skillUrl: io.env.MULTIFACTOR_SKILL_URL || undefined,
      fetch: io.fetch,
    });
  }
  const entry = findCall(CALLS, argv);
  if (entry === undefined) {
    io.err(
      `multifactor: no command ${argv
        .filter(word => !word.startsWith("-"))
        .slice(0, 3)
        .join(" ")}. Run multifactor --help.\n`
    );
    return 2;
  }
  const rest = argv.slice(entry.command.length);
  if (rest.includes("--help") || rest.includes("-h")) {
    io.out(`${callHelp(entry)}\n`);
    return 0;
  }
  try {
    const parsed = parseCall(entry, rest);
    const apiKey = setting("MULTIFACTOR_API_KEY", io.cwd, io.env);
    if (apiKey === undefined) {
      io.err(
        "multifactor: no API key. Run `npx multifactor init` to save one in this project, or set MULTIFACTOR_API_KEY.\n"
      );
      return 1;
    }
    const client = new Multifactor({
      apiKey,
      baseUrl: setting("MULTIFACTOR_API_URL", io.cwd, io.env),
      fetch: io.fetch,
    });
    let target: unknown = client;
    for (const part of entry.path.slice(0, -1))
      target = (target as Record<string, unknown>)[part];
    const method = (target as Record<string, (...args: unknown[]) => unknown>)[
      entry.path[entry.path.length - 1]!
    ]!;
    const answer = method.apply(target, methodArguments(parsed));
    if (parsed.all) {
      const items: unknown[] = [];
      for await (const item of answer as AsyncIterable<unknown>)
        items.push(item);
      print(io, items);
    } else {
      const result = await answer;
      // A started session's key is what the agent asked for: it is printed,
      // here only, and never sent anywhere.
      print(
        io,
        result instanceof StartedSession
          ? { ...result.toJSON(), key: result.key }
          : (result ?? null)
      );
    }
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      io.err(`multifactor: ${error.message}\n`);
      return 2;
    }
    if (error instanceof MultifactorError) {
      io.err(
        `${JSON.stringify({ error: { status: error.status, ...error.body } }, null, 2)}\n`
      );
      return 1;
    }
    io.err(
      `multifactor: ${error instanceof Error ? error.message : String(error)}\n`
    );
    return 1;
  }
}
