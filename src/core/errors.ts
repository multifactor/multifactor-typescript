// One error shape: every error the API answers
// carries its code, a sentence a person can read, and the link to the code's
// entry on the errors page. `402` and `429` add which limit, the count now,
// what is allowed, and when it starts again; `429` also sends Retry-After.

export interface ApiErrorBody {
  code: string;
  message: string;
  docs_url: string;
  limit?: string;
  used?: number;
  allowed?: number;
  resets_at?: string;
  [extra: string]: unknown;
}

const ERRORS_PAGE = "https://multifactor.com/docs/api/errors";

/** An answer from the API that is not a success. */
export class MultifactorError extends Error {
  /** The HTTP status. */
  readonly status: number;
  /** The API's code, such as `not_found` or `rate_limited`. */
  readonly code: string;
  /** The code's entry on the errors page. */
  readonly docsUrl: string;
  /** For `402` and `429`: which limit. */
  readonly limit: string | undefined;
  /** For `402` and `429`: the count now. */
  readonly used: number | undefined;
  /** For `402` and `429`: the count allowed. */
  readonly allowed: number | undefined;
  /** For `402` and `429`: when the limit starts again. */
  readonly resetsAt: string | undefined;
  /** For `429`: how many seconds to wait, from Retry-After. */
  readonly retryAfter: number | undefined;
  /** The whole `error` object the API answered. */
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody, retryAfter?: number) {
    super(`${body.message} (${body.code}: ${body.docs_url})`);
    this.name = "MultifactorError";
    this.status = status;
    this.code = body.code;
    this.docsUrl = body.docs_url;
    this.limit = body.limit;
    this.used = body.used;
    this.allowed = body.allowed;
    this.resetsAt = body.resets_at;
    this.retryAfter = retryAfter;
    this.body = body;
  }
}

/** The API could not be reached, or did not answer in time. */
export class MultifactorConnectionError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "MultifactorConnectionError";
  }
}

/** Reads an error answer. An answer that is not the API's shape (a proxy's
 *  page, say) still becomes a MultifactorError, with the code `http_<status>`,
 *  or `rate_limited` for a `429`: one IP address that calls too often is
 *  refused before the API, which can then add no code. */
export function errorFromResponse(
  status: number,
  parsed: unknown,
  retryAfterHeader: string | null
): MultifactorError {
  const retryAfter = parseRetryAfter(retryAfterHeader);
  const inner = (parsed as { error?: unknown } | null)?.error;
  if (
    inner !== null &&
    typeof inner === "object" &&
    typeof (inner as ApiErrorBody).code === "string" &&
    typeof (inner as ApiErrorBody).message === "string"
  ) {
    const body = inner as ApiErrorBody;
    return new MultifactorError(
      status,
      {
        ...body,
        docs_url:
          typeof body.docs_url === "string"
            ? body.docs_url
            : `${ERRORS_PAGE}#${body.code}`,
      },
      retryAfter
    );
  }
  const limited = status === 429;
  const code = limited ? "rate_limited" : `http_${status}`;
  return new MultifactorError(
    status,
    {
      code,
      message: `The API answered ${status} without an error of its own.`,
      docs_url: limited ? `${ERRORS_PAGE}#${code}` : ERRORS_PAGE,
    },
    retryAfter
  );
}

function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}
