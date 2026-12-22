// How every call reaches the API:
// JSON over `https://api.multifactor.com/v1` (or MULTIFACTOR_API_URL), the
// key's sent half as a bearer token and never the kept half, a retry key on
// every call that makes something, and one error shape. It uses only `fetch`,
// so it runs unchanged in Workers, Node, Deno, Bun, and browsers.

import {
  errorFromResponse,
  MultifactorConnectionError,
  MultifactorError,
} from "./errors";
import { parseApiKey, type ApiKey } from "./key";
import { Page, PagePromise, type PageBody } from "./pagination";

/** The API's address. Each call's path carries its version, `/v1/…`. */
export const DEFAULT_API_URL = "https://api.multifactor.com/v1";

export interface ClientOptions {
  /** The app's API key. Defaults to MULTIFACTOR_API_KEY. */
  apiKey?: string;
  /** The API's address. Defaults to MULTIFACTOR_API_URL, else
   *  https://api.multifactor.com/v1. With or without the `/v1`: each call's
   *  path carries the version itself. */
  baseUrl?: string;
  /** The fetch to call. Defaults to the runtime's own. */
  fetch?: typeof fetch;
  /** Retries of a call that failed on the way or was asked to wait: 2 by
   *  default. A call that makes something retries with the same retry key. */
  maxRetries?: number;
  /** How long one try may take, in milliseconds: 60 seconds by default. */
  timeoutMs?: number;
}

export interface RequestOptions {
  /** The retry key of a call that makes something. One is made when left out. */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

export interface RequestSpec {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** The path under the base address, its parameters already in it. */
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  /** The call takes an Idempotency-Key header. */
  idempotent?: boolean;
}

/** Reads one setting from the environment, in any runtime that has one. */
export function readEnv(name: string): string | undefined {
  const fromProcess = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env?.[name];
  if (fromProcess !== undefined && fromProcess !== "") return fromProcess;
  const deno = (
    globalThis as { Deno?: { env?: { get(key: string): string | undefined } } }
  ).Deno;
  if (deno?.env) {
    try {
      const value = deno.env.get(name);
      if (value !== undefined && value !== "") return value;
    } catch {
      // Deno without --allow-env: no setting.
    }
  }
  return undefined;
}

export class ApiClient {
  readonly baseUrl: string;
  readonly #key: ApiKey;
  readonly #fetch: typeof fetch;
  readonly #maxRetries: number;
  readonly #timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    const apiKey = options.apiKey ?? readEnv("MULTIFACTOR_API_KEY");
    if (apiKey === undefined) {
      throw new Error(
        "No API key: pass apiKey, or set MULTIFACTOR_API_KEY. Run `npx multifactor init` to save one in this project."
      );
    }
    this.#key = parseApiKey(apiKey);
    this.baseUrl = apiOrigin(
      options.baseUrl ?? readEnv("MULTIFACTOR_API_URL") ?? DEFAULT_API_URL
    );
    const runtimeFetch = options.fetch ?? globalThis.fetch;
    if (typeof runtimeFetch !== "function") {
      throw new Error(
        "This runtime has no fetch: pass one as the fetch option."
      );
    }
    // Called unbound, a browser's own fetch throws "Illegal invocation".
    this.#fetch =
      options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.#maxRetries = options.maxRetries ?? 2;
    this.#timeoutMs = options.timeoutMs ?? 60_000;
  }

  /** The key as this client holds it: its id, the sent part, and the kept
   *  half (absent when the client was given only the sent part). */
  get apiKey(): ApiKey {
    return this.#key;
  }

  url(path: string, query?: Record<string, QueryValue>): string {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(name, String(item));
      } else {
        url.searchParams.set(name, String(value));
      }
    }
    return url.toString();
  }

  async request<T>(
    spec: RequestSpec,
    options: RequestOptions = {}
  ): Promise<T> {
    const idempotencyKey = spec.idempotent
      ? (options.idempotencyKey ?? globalThis.crypto.randomUUID())
      : undefined;
    const headers: Record<string, string> = {
      accept: "application/json",
      authorization: `Bearer ${this.#key.sent}`,
    };
    if (spec.body !== undefined) headers["content-type"] = "application/json";
    if (idempotencyKey !== undefined)
      headers["idempotency-key"] = idempotencyKey;
    const url = this.url(spec.path, spec.query);
    const body =
      spec.body === undefined ? undefined : JSON.stringify(spec.body);
    // Safe to send again: a read, a removal, or a call with a retry key.
    const safe =
      spec.method === "GET" ||
      spec.method === "DELETE" ||
      idempotencyKey !== undefined;

    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await this.#fetch(url, {
          method: spec.method,
          headers,
          body,
          signal: this.#signal(options.signal),
        });
      } catch (error) {
        if (options.signal?.aborted) throw error;
        if (safe && attempt < this.#maxRetries) {
          await sleep(backoff(attempt));
          continue;
        }
        throw new MultifactorConnectionError(
          `Could not reach the Multifactor API at ${this.baseUrl}.`,
          { cause: error }
        );
      }
      if (response.ok) {
        if (response.status === 204) return undefined as T;
        const text = await response.text();
        return (text === "" ? undefined : JSON.parse(text)) as T;
      }
      const text = await response.text();
      const error = errorFromResponse(
        response.status,
        parseJson(text),
        response.headers.get("retry-after")
      );
      const wait = this.#retryWait(error, safe, attempt);
      if (wait === undefined) throw error;
      await sleep(wait);
    }
  }

  /** One page of a list call, and the way to its next. */
  list<T>(spec: RequestSpec, options: RequestOptions = {}): PagePromise<T> {
    const fetchPage = async (cursor?: string): Promise<Page<T>> => {
      const query =
        cursor === undefined ? spec.query : { ...spec.query, cursor };
      const body = await this.request<PageBody<T>>({ ...spec, query }, options);
      return new Page<T>(body, fetchPage);
    };
    return new PagePromise<T>(() => fetchPage());
  }

  #retryWait(
    error: MultifactorError,
    safe: boolean,
    attempt: number
  ): number | undefined {
    if (attempt >= this.#maxRetries) return undefined;
    if (error.status === 429) {
      // A refused call changed nothing, so it is always safe to send again,
      // when the wait is short enough to be worth it.
      const seconds = error.retryAfter ?? backoff(attempt) / 1000;
      return seconds <= 60 ? seconds * 1000 : undefined;
    }
    if (
      safe &&
      (error.status === 502 || error.status === 503 || error.status === 504)
    ) {
      return backoff(attempt);
    }
    return undefined;
  }

  #signal(user: AbortSignal | undefined): AbortSignal | undefined {
    const timeout =
      typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(this.#timeoutMs)
        : undefined;
    if (user === undefined) return timeout;
    if (timeout === undefined || typeof AbortSignal.any !== "function")
      return user;
    return AbortSignal.any([user, timeout]);
  }
}

/** The address calls are made under: the given one without a trailing `/`
 *  or `/v1`, since each call's path starts with its version. */
export function apiOrigin(address: string): string {
  return address.replace(/\/+$/, "").replace(/\/v1$/, "");
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function backoff(attempt: number): number {
  const base = Math.min(8_000, 500 * 2 ** attempt);
  return base / 2 + Math.random() * (base / 2);
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
