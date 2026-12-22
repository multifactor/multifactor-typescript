// Generated from apps/api/public/openapi.json by sdks/generator. Do not edit.

import type { ApiClient, RequestOptions } from "../core/client";
import type { PagePromise } from "../core/pagination";
import type {
  Account,
  ConfirmPortal,
  CreatePortal,
  CreateWebhookEndpoint,
  Deleted,
  Event,
  EventType,
  LogLine,
  Portal,
  SecretLocks,
  SendEvent,
  Service,
  Session,
  SessionsStatus,
  StartSession,
  UpdateAccount,
  UpdateWebhookEndpoint,
  Usage,
  ViewerEnded,
  ViewerToken,
  WebhookDelivery,
  WebhookEndpoint,
  WebhookEndpointSecret,
  WebhookEndpointWithSecret,
} from "./models";

export interface ServicesListParams {
  /** Part of a name or a domain. */
  q?: string;
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}

export class ServicesResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * List services
   *
   * The sites Multifactor lists, a page at a time, with the access levels each has. Search with `q`, by name or domain.
   */
  list(
    params: ServicesListParams = {},
    options?: RequestOptions
  ): PagePromise<Service> {
    return this.client.list<Service>(
      { method: "GET", path: "/v1/services", query: { ...params } },
      options
    );
  }

  /**
   * Get a service
   *
   * One service, with its access levels, sign-in methods, and, where it has Custom, its groups and actions.
   */
  get(serviceId: string, options?: RequestOptions): Promise<Service> {
    return this.client.request<Service>(
      { method: "GET", path: `/v1/services/${encodeURIComponent(serviceId)}` },
      options
    );
  }
}

export class PortalsResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * Create a portal
   *
   * Ask one person to share an account with the app (`connect`), to repair one (`repair`), or to give one more access (`change`). It names no person: the window asks who they are. The SDK derives the portal's two halves from the app's secret and sends `n`, the API's half, and `secret_version`. A level a service does not have is refused, never turned into Full access. At the plan's number of connected accounts, a `connect` portal is refused before the window opens.
   */
  create(body: CreatePortal, options?: RequestOptions): Promise<Portal> {
    return this.client.request<Portal>(
      { method: "POST", path: "/v1/portals", body, idempotent: true },
      options
    );
  }

  /**
   * Get a portal
   *
   * A portal and where it is: open, completed with its new account, abandoned, cancelled, or ended.
   */
  get(portalId: string, options?: RequestOptions): Promise<Portal> {
    return this.client.request<Portal>(
      { method: "GET", path: `/v1/portals/${encodeURIComponent(portalId)}` },
      options
    );
  }

  /**
   * Cancel a portal
   *
   * End an open portal. Nothing it would have shared is shared.
   */
  cancel(portalId: string, options?: RequestOptions): Promise<Portal> {
    return this.client.request<Portal>(
      {
        method: "POST",
        path: `/v1/portals/${encodeURIComponent(portalId)}/cancel`,
        idempotent: true,
      },
      options
    );
  }

  /**
   * Confirm a portal
   *
   * For a `phone` or `page` portal: the share takes effect only when the app's server confirms it, with the receipt the window added to the return link and, for `phone`, the one-time value the phone app kept. Both go in the body, never in an address. A share not confirmed within 10 minutes is undone.
   */
  confirm(
    portalId: string,
    body: ConfirmPortal,
    options?: RequestOptions
  ): Promise<Portal> {
    return this.client.request<Portal>(
      {
        method: "POST",
        path: `/v1/portals/${encodeURIComponent(portalId)}/confirm`,
        body,
        idempotent: true,
      },
      options
    );
  }
}

export interface AccountsListParams {
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}

export class AccountsResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * List accounts
   *
   * The app's connected accounts whose share has not ended, newest first. Keep each account's id beside your own user: it is the only way to know whose an account is.
   */
  list(
    params: AccountsListParams = {},
    options?: RequestOptions
  ): PagePromise<Account> {
    return this.client.list<Account>(
      { method: "GET", path: "/v1/accounts", query: { ...params } },
      options
    );
  }

  /**
   * Get an account
   *
   * One account: its service, its masked sign-in name, its access, its end, and whether it is working, needs repair, is archived, has ended, or was stopped.
   */
  get(accountId: string, options?: RequestOptions): Promise<Account> {
    return this.client.request<Account>(
      { method: "GET", path: `/v1/accounts/${encodeURIComponent(accountId)}` },
      options
    );
  }

  /**
   * Update an account
   *
   * Lower the app's access, or bring the share's end forward. Every running session above the new level, or past the new end, ends at once. More access is a `change` portal.
   */
  update(
    accountId: string,
    body: UpdateAccount,
    options?: RequestOptions
  ): Promise<Account> {
    return this.client.request<Account>(
      {
        method: "PATCH",
        path: `/v1/accounts/${encodeURIComponent(accountId)}`,
        body,
      },
      options
    );
  }

  /**
   * Disconnect an account
   *
   * Stop sharing: the app can no longer use the account, and its running sessions end.
   */
  disconnect(accountId: string, options?: RequestOptions): Promise<Account> {
    return this.client.request<Account>(
      {
        method: "POST",
        path: `/v1/accounts/${encodeURIComponent(accountId)}/disconnect`,
        idempotent: true,
      },
      options
    );
  }

  /**
   * Get the app's secret, locked to this key
   *
   * Every version of the app's secret, each locked to the calling key's kept half, and the current version. The SDK reads it to open accounts and to make portals and sessions; you never call it yourself.
   */
  secretLocks(options?: RequestOptions): Promise<SecretLocks> {
    return this.client.request<SecretLocks>(
      { method: "GET", path: "/v1/secret_locks" },
      options
    );
  }
}

export class SessionsViewerTokensResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * Create a viewer token
   *
   * A token for one view of this session: its live view while it runs, or its replay for 14 days after. Spent on its first use, within 5 minutes. Who may watch is your call.
   */
  create(sessionId: string, options?: RequestOptions): Promise<ViewerToken> {
    return this.client.request<ViewerToken>(
      {
        method: "POST",
        path: `/v1/sessions/${encodeURIComponent(sessionId)}/viewer_tokens`,
        idempotent: true,
      },
      options
    );
  }
}

export class SessionsViewersResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * End every view of a session
   *
   * Every open view of the session ends within 15 minutes.
   */
  end(sessionId: string, options?: RequestOptions): Promise<ViewerEnded> {
    return this.client.request<ViewerEnded>(
      {
        method: "POST",
        path: `/v1/sessions/${encodeURIComponent(sessionId)}/viewers/end`,
        idempotent: true,
      },
      options
    );
  }
}

export interface SessionsListParams {
  /** Only this account's sessions. */
  account?: string;
  /** `waiting` to be claimed, `live`, or `ended`. */
  status?: SessionsStatus;
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}
export interface SessionsLogParams {
  /** Only lines after this line's number. */
  after?: number | null;
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}

export class SessionsResource {
  readonly viewerTokens: SessionsViewerTokensResource;
  readonly viewers: SessionsViewersResource;
  constructor(protected readonly client: ApiClient) {
    this.viewerTokens = new SessionsViewerTokensResource(client);
    this.viewers = new SessionsViewersResource(client);
  }

  /**
   * List sessions
   *
   * The app's sessions, newest first, kept for 30 days after they end. Narrow it to one account or one status.
   */
  list(
    params: SessionsListParams = {},
    options?: RequestOptions
  ): PagePromise<Session> {
    return this.client.list<Session>(
      { method: "GET", path: "/v1/sessions", query: { ...params } },
      options
    );
  }

  /**
   * Start a session
   *
   * Start one visit by the app's agent to one account. The SDK makes the session's address and key itself, proves the start with the share's keyed code, and sends the current secret's start token; our API never sees the session's key. One hour unless asked, 24 hours at most, and never past the share's end. An account can have several sessions at a time, and each counts by itself toward the plan. One at a time is best: they share one sign-in, and some sites sign out an account that two browsers use at once.
   */
  start(body: StartSession, options?: RequestOptions): Promise<Session> {
    return this.client.request<Session>(
      { method: "POST", path: "/v1/sessions", body, idempotent: true },
      options
    );
  }

  /**
   * Get a session
   *
   * One session: its state, its times, its two counts, and why it ended.
   */
  get(sessionId: string, options?: RequestOptions): Promise<Session> {
    return this.client.request<Session>(
      { method: "GET", path: `/v1/sessions/${encodeURIComponent(sessionId)}` },
      options
    );
  }

  /**
   * End a session
   *
   * End a session at once. Only this session ends: the account's others go on. Never refused by a limit, so an app at its cap can always free a place.
   */
  end(sessionId: string, options?: RequestOptions): Promise<Session> {
    return this.client.request<Session>(
      {
        method: "POST",
        path: `/v1/sessions/${encodeURIComponent(sessionId)}/end`,
        idempotent: true,
      },
      options
    );
  }

  /**
   * Read a session's log
   *
   * One line for each thing the agent did, allowed or blocked and why, with the requests behind it. Read on from any line with `after`, while the session runs. Kept for 30 days.
   */
  log(
    sessionId: string,
    params: SessionsLogParams = {},
    options?: RequestOptions
  ): PagePromise<LogLine> {
    return this.client.list<LogLine>(
      {
        method: "GET",
        path: `/v1/sessions/${encodeURIComponent(sessionId)}/log`,
        query: { ...params },
      },
      options
    );
  }
}

export interface WebhookEndpointsListParams {
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}

export class WebhookEndpointsResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * List webhook endpoints
   *
   * The app's endpoints, up to five.
   */
  list(
    params: WebhookEndpointsListParams = {},
    options?: RequestOptions
  ): PagePromise<WebhookEndpoint> {
    return this.client.list<WebhookEndpoint>(
      { method: "GET", path: "/v1/webhook_endpoints", query: { ...params } },
      options
    );
  }

  /**
   * Add a webhook endpoint
   *
   * Add an endpoint: an `https` address that is not a private network's, and its choice of events (all eleven by default). It answers the endpoint's new secret once.
   */
  create(
    body: CreateWebhookEndpoint,
    options?: RequestOptions
  ): Promise<WebhookEndpointWithSecret> {
    return this.client.request<WebhookEndpointWithSecret>(
      { method: "POST", path: "/v1/webhook_endpoints", body, idempotent: true },
      options
    );
  }

  /**
   * Get a webhook endpoint
   *
   * One endpoint, and whether it is failing.
   */
  get(endpointId: string, options?: RequestOptions): Promise<WebhookEndpoint> {
    return this.client.request<WebhookEndpoint>(
      {
        method: "GET",
        path: `/v1/webhook_endpoints/${encodeURIComponent(endpointId)}`,
      },
      options
    );
  }

  /**
   * Update a webhook endpoint
   *
   * Change its address or its events, or turn a switched-off endpoint on again. A change takes effect at once.
   */
  update(
    endpointId: string,
    body: UpdateWebhookEndpoint,
    options?: RequestOptions
  ): Promise<WebhookEndpoint> {
    return this.client.request<WebhookEndpoint>(
      {
        method: "PATCH",
        path: `/v1/webhook_endpoints/${encodeURIComponent(endpointId)}`,
        body,
      },
      options
    );
  }

  /**
   * Remove a webhook endpoint
   *
   * Nothing more is sent to it.
   */
  delete(endpointId: string, options?: RequestOptions): Promise<Deleted> {
    return this.client.request<Deleted>(
      {
        method: "DELETE",
        path: `/v1/webhook_endpoints/${encodeURIComponent(endpointId)}`,
      },
      options
    );
  }

  /**
   * Roll a webhook endpoint's secret
   *
   * Make a new secret, answered once. The old one keeps working for 24 hours: until then each delivery carries two signatures, the new one first.
   */
  rollSecret(
    endpointId: string,
    options?: RequestOptions
  ): Promise<WebhookEndpointWithSecret> {
    return this.client.request<WebhookEndpointWithSecret>(
      {
        method: "POST",
        path: `/v1/webhook_endpoints/${encodeURIComponent(endpointId)}/roll_secret`,
        idempotent: true,
      },
      options
    );
  }

  /**
   * Get a webhook endpoint's secret
   *
   * The endpoint's current secret, to check each delivery's signature.
   */
  getSecret(
    endpointId: string,
    options?: RequestOptions
  ): Promise<WebhookEndpointSecret> {
    return this.client.request<WebhookEndpointSecret>(
      {
        method: "GET",
        path: `/v1/webhook_endpoints/${encodeURIComponent(endpointId)}/secret`,
      },
      options
    );
  }

  /**
   * Send a test event
   *
   * Send a `test` event to this endpoint only, whatever events it chose.
   */
  test(endpointId: string, options?: RequestOptions): Promise<WebhookDelivery> {
    return this.client.request<WebhookDelivery>(
      {
        method: "POST",
        path: `/v1/webhook_endpoints/${encodeURIComponent(endpointId)}/test`,
        idempotent: true,
      },
      options
    );
  }
}

export interface WebhookDeliveriesListParams {
  /** Only this endpoint's deliveries. */
  endpoint?: string;
  /** Only this event's deliveries. */
  event?: string;
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}

export class WebhookDeliveriesResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * List deliveries
   *
   * Where events went, what came back, and their tries, newest first.
   */
  list(
    params: WebhookDeliveriesListParams = {},
    options?: RequestOptions
  ): PagePromise<WebhookDelivery> {
    return this.client.list<WebhookDelivery>(
      { method: "GET", path: "/v1/webhook_deliveries", query: { ...params } },
      options
    );
  }

  /**
   * Get a delivery
   *
   * One delivery: where it went, what we sent, what came back, and its tries.
   */
  get(deliveryId: string, options?: RequestOptions): Promise<WebhookDelivery> {
    return this.client.request<WebhookDelivery>(
      {
        method: "GET",
        path: `/v1/webhook_deliveries/${encodeURIComponent(deliveryId)}`,
      },
      options
    );
  }
}

export interface EventsListParams {
  /** Only events of this kind. */
  type?: EventType;
  /** How many to answer, 1 to 100. */
  limit?: number;
  /** The `next_cursor` of the page before, to read the next one. */
  cursor?: string;
}

export class EventsResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * List events
   *
   * The app's events of the last 30 days, newest first.
   */
  list(
    params: EventsListParams = {},
    options?: RequestOptions
  ): PagePromise<Event> {
    return this.client.list<Event>(
      { method: "GET", path: "/v1/events", query: { ...params } },
      options
    );
  }

  /**
   * Get an event
   *
   * One event of the last 30 days.
   */
  get(eventId: string, options?: RequestOptions): Promise<Event> {
    return this.client.request<Event>(
      { method: "GET", path: `/v1/events/${encodeURIComponent(eventId)}` },
      options
    );
  }

  /**
   * Send an event again
   *
   * Send an event of the last 30 days to one endpoint again. It keeps its id.
   */
  send(
    eventId: string,
    body: SendEvent,
    options?: RequestOptions
  ): Promise<WebhookDelivery> {
    return this.client.request<WebhookDelivery>(
      {
        method: "POST",
        path: `/v1/events/${encodeURIComponent(eventId)}/send`,
        body,
        idempotent: true,
      },
      options
    );
  }
}

export class UsageResource {
  constructor(protected readonly client: ApiClient) {}

  /**
   * Get usage
   *
   * The organization's developer plan, and its three counts against it, counted across all of its apps: connected accounts, bandwidth this month, and sessions at a time, each with this app's part. And the stop in force, if any.
   */
  get(options?: RequestOptions): Promise<Usage> {
    return this.client.request<Usage>(
      { method: "GET", path: "/v1/usage" },
      options
    );
  }
}
