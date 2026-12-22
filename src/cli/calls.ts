// The command's API calls: every call of the
// API is a command, read from the generated table, and every answer is JSON,
// for agents and people alike.
//
//   multifactor <resource> [<group>] <method> [<path values>] [--<field> <value>]... [--data <json>]
//
// A path value (an account's id, say) is given in order. A query parameter or
// a field of the body is a flag; a field the API takes as a list may be given
// more than once, or as one value with commas; `--data` gives the whole body
// (or the query of a call with no body) as JSON, and the flags are laid over
// it. `--all` reads every page of a list.

import type { CallEntry, CallFlag } from "../generated/operations";

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

export interface ParsedCall {
  entry: CallEntry;
  pathValues: string[];
  query: Record<string, unknown>;
  body: Record<string, unknown> | undefined;
  all: boolean;
}

/** The call whose command the words start with, the longest first. */
export function findCall(
  calls: readonly CallEntry[],
  words: readonly string[]
): CallEntry | undefined {
  let best: CallEntry | undefined;
  for (const entry of calls) {
    if (entry.command.length > words.length) continue;
    if (!entry.command.every((word, index) => words[index] === word)) continue;
    if (best === undefined || entry.command.length > best.command.length)
      best = entry;
  }
  return best;
}

function value(flag: CallFlag, raw: string): unknown {
  switch (flag.kind) {
    case "integer":
    case "number": {
      const number = Number(raw);
      if (raw.trim() === "" || !Number.isFinite(number))
        throw new UsageError(`--${flag.name} takes a number.`);
      if (flag.kind === "integer" && !Number.isInteger(number))
        throw new UsageError(`--${flag.name} takes a whole number.`);
      return number;
    }
    case "boolean":
      if (raw === "true") return true;
      if (raw === "false") return false;
      throw new UsageError(`--${flag.name} takes true or false.`);
    case "array":
      return raw
        .split(",")
        .map(item => item.trim())
        .filter(item => item !== "");
    case "json":
      try {
        return JSON.parse(raw);
      } catch {
        throw new UsageError(`--${flag.name} takes JSON.`);
      }
    default:
      return raw;
  }
}

/** Reads the words after the command's own. */
export function parseCall(
  entry: CallEntry,
  args: readonly string[]
): ParsedCall {
  const pathValues: string[] = [];
  const given = new Map<string, string[]>();
  let data: unknown;
  let all = false;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]!;
    if (arg === "--all") {
      all = true;
      continue;
    }
    if (arg.startsWith("--")) {
      const equals = arg.indexOf("=");
      // The API's own names (`--expires_in`), or the same with dashes.
      const name = arg
        .slice(2, equals === -1 ? undefined : equals)
        .replaceAll("-", "_");
      const raw = equals === -1 ? args[++index] : arg.slice(equals + 1);
      if (raw === undefined) throw new UsageError(`--${name} needs a value.`);
      if (name === "data") {
        try {
          data = JSON.parse(raw);
        } catch {
          throw new UsageError("--data takes JSON.");
        }
        continue;
      }
      given.set(name, [...(given.get(name) ?? []), raw]);
      continue;
    }
    pathValues.push(arg);
  }
  if (pathValues.length !== entry.pathParams.length) {
    const wanted = entry.pathParams.map(name => `<${name}>`).join(" ");
    throw new UsageError(
      `Usage: multifactor ${entry.command.join(" ")}${wanted === "" ? "" : ` ${wanted}`}`
    );
  }
  if (all && !entry.paginated) throw new UsageError("--all is for a list.");
  if (
    data !== undefined &&
    (data === null || typeof data !== "object" || Array.isArray(data))
  ) {
    throw new UsageError("--data takes a JSON object.");
  }

  const read = (
    flags: readonly CallFlag[],
    into: Record<string, unknown>
  ): void => {
    for (const flag of flags) {
      const raws = given.get(flag.name);
      if (raws === undefined) continue;
      given.delete(flag.name);
      into[flag.name] =
        flag.kind === "array"
          ? raws.flatMap(raw => value(flag, raw) as string[])
          : value(flag, raws[raws.length - 1]!);
    }
  };
  const hasBody = entry.input === "body" || entry.input === "both";
  const query: Record<string, unknown> = hasBody
    ? {}
    : { ...(data as Record<string, unknown> | undefined) };
  read(entry.queryParams, query);
  const body: Record<string, unknown> | undefined = hasBody
    ? { ...(data as Record<string, unknown> | undefined) }
    : undefined;
  if (body !== undefined) read(entry.bodyFields, body);
  const unknown = [...given.keys()];
  if (unknown.length > 0) {
    throw new UsageError(
      `multifactor ${entry.command.join(" ")} has no --${unknown[0]}. Run multifactor ${entry.command.join(" ")} --help.`
    );
  }
  for (const flag of [
    ...entry.queryParams,
    ...(body === undefined ? [] : entry.bodyFields),
  ]) {
    const holder = entry.queryParams.includes(flag) ? query : body!;
    if (flag.required && holder[flag.name] === undefined)
      throw new UsageError(`--${flag.name} is required.`);
  }
  return { entry, pathValues, query, body, all };
}

/** The arguments the SDK's method takes, in its order (see the emitter). */
export function methodArguments(parsed: ParsedCall): unknown[] {
  const args: unknown[] = [...parsed.pathValues];
  switch (parsed.entry.input) {
    case "query":
      args.push(parsed.query);
      break;
    case "body":
      args.push(parsed.body);
      break;
    case "both":
      args.push({ ...parsed.query, body: parsed.body });
      break;
    default:
      break;
  }
  return args;
}

/** The help of one command. */
export function callHelp(entry: CallEntry): string {
  const lines = [
    `multifactor ${entry.command.join(" ")}${entry.pathParams.map(name => ` <${name}>`).join("")}`,
  ];
  if (entry.summary !== "") lines.push("", entry.summary);
  const flags = [...entry.queryParams, ...entry.bodyFields];
  if (flags.length > 0) {
    lines.push("");
    for (const flag of flags)
      lines.push(
        `  --${flag.name} <${flag.kind}>${flag.required ? " (required)" : ""}`
      );
  }
  if (entry.paginated) lines.push("  --all  every page");
  if (entry.input !== "none") lines.push("  --data <json>");
  return lines.join("\n");
}
