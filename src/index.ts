// `npm install multifactor`: the SDK. Every call of the API, by resource
// (generated from the API's document into ./generated), and what the SDK does
// by itself with the key's kept half (portals' halves, starting sessions).

export { MultifactorBase } from "./generated/client";
export * from "./generated/models";
export * from "./generated/resources";
export { CALLS, type CallEntry, type CallFlag, VERSION } from "./generated";
export {
  ApiClient,
  DEFAULT_API_URL,
  type ClientOptions,
  type RequestOptions,
} from "./core/client";
export {
  MultifactorConnectionError,
  MultifactorError,
  type ApiErrorBody,
} from "./core/errors";
export { InvalidApiKeyError, parseApiKey, type ApiKey } from "./core/key";
export { Page, PagePromise, type PageBody } from "./core/pagination";
export {
  Multifactor,
  Portals,
  Sessions,
  type CreatedPortal,
  type CreatePortalInput,
  type StartSessionInput,
} from "./multifactor";
export {
  SESSION_COOKIE,
  SESSION_HEADER,
  SessionClaimedError,
  StartedSession,
  type AttachCookie,
  type AttachOptions,
  type PlaywrightPageLike,
  type PuppeteerPageLike,
  type SessionCookie,
} from "./session";
export {
  verifyWebhook,
  WebhookVerificationError,
  type VerifyWebhookInput,
  type WebhookHeaders,
} from "./webhooks";
