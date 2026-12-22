// Checking a webhook in one call, which refuses one that is more than five
// minutes old. Standard Webhooks' three headers (`webhook-id`,
// `webhook-timestamp`, `webhook-signature`) and the endpoint's `whsec_`
// secret, checked by the shared module (HMAC-SHA-256, as the standard fixes it,
// compared in constant time). After a roll, pass both secrets: the old one
// keeps working for 24 hours.

import {
  PlatformCryptoError,
  verifyWebhook as verifySignature,
} from "./crypto";
import type { WebhookEvent } from "./generated/models";

export type WebhookHeaders =
  | Headers
  | Record<string, string | readonly string[] | undefined>;

export interface VerifyWebhookInput {
  /** The endpoint's secret, `whsec_…`, or its two during a roll. */
  secret: string | readonly string[];
  /** The request's headers, as a `Headers` or a plain object (Node's, say). */
  headers: WebhookHeaders;
  /** The request's body, exactly as it arrived: the signature covers its
   *  bytes, so parse it only after this call. */
  body: string | Uint8Array | ArrayBuffer;
  /** Now, in seconds since 1970; the clock by default. */
  now?: number;
}

/** A webhook that is not one of ours, has changed, or is more than five
 *  minutes old. */
export class WebhookVerificationError extends Error {
  /** `too_old`, `mismatch`, or `malformed`. */
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "WebhookVerificationError";
    this.code = code;
  }
}

function header(headers: WebhookHeaders, name: string): string | undefined {
  if (typeof (headers as Headers).get === "function")
    return (headers as Headers).get(name) ?? undefined;
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(
    headers as Record<string, string | readonly string[] | undefined>
  )) {
    if (key.toLowerCase() !== wanted || value === undefined) continue;
    return typeof value === "string" ? value : value.join(" ");
  }
  return undefined;
}

function text(body: VerifyWebhookInput["body"]): string {
  if (typeof body === "string") return body;
  return new TextDecoder().decode(
    body instanceof ArrayBuffer ? new Uint8Array(body) : body
  );
}

/**
 * Checks a webhook and gives back its event; throws a
 * {@link WebhookVerificationError} for one that is not ours, has changed, or
 * is more than five minutes old.
 */
export async function verifyWebhook(
  input: VerifyWebhookInput
): Promise<WebhookEvent> {
  const id = header(input.headers, "webhook-id");
  const timestamp = header(input.headers, "webhook-timestamp");
  const signature = header(input.headers, "webhook-signature");
  if (id === undefined || timestamp === undefined || signature === undefined) {
    throw new WebhookVerificationError(
      "malformed",
      "This request has no webhook-id, webhook-timestamp, or webhook-signature header."
    );
  }
  const body = text(input.body);
  try {
    await verifySignature({
      secrets: input.secret,
      id,
      timestamp,
      signature,
      body,
      now: input.now,
    });
  } catch (error) {
    if (error instanceof PlatformCryptoError) {
      const message =
        error.code === "too_old"
          ? "This webhook is more than five minutes old, or from the future."
          : error.code === "mismatch"
            ? "This webhook's signature does not match the endpoint's secret."
            : "This webhook or the secret is not in its form.";
      throw new WebhookVerificationError(error.code, message);
    }
    throw error;
  }
  return JSON.parse(body) as WebhookEvent;
}
