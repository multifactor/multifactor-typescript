// Generated from apps/api/public/openapi.json by sdks/generator. Do not edit.

export interface WebhookAccountConnected {
  /** The event's id. */
  id: string;
  event: "account.connected";
  /** When it happened, in UTC. */
  at: string;
  /** The account's id. */
  account: string;
}

export interface WebhookAccountAccessChanged {
  /** The event's id. */
  id: string;
  event: "account.access_changed";
  /** When it happened, in UTC. */
  at: string;
  /** The account's id. */
  account: string;
}

export interface WebhookAccountNeedsRepair {
  /** The event's id. */
  id: string;
  event: "account.needs_repair";
  /** When it happened, in UTC. */
  at: string;
  /** The account's id. */
  account: string;
}

export interface WebhookAccountRepaired {
  /** The event's id. */
  id: string;
  event: "account.repaired";
  /** When it happened, in UTC. */
  at: string;
  /** The account's id. */
  account: string;
}

export interface WebhookAccountDisconnected {
  /** The event's id. */
  id: string;
  event: "account.disconnected";
  /** When it happened, in UTC. */
  at: string;
  /** The account's id. */
  account: string;
  reason: WebhookAccountDisconnectedReason;
}

export interface WebhookPortalCompleted {
  /** The event's id. */
  id: string;
  event: "portal.completed";
  /** When it happened, in UTC. */
  at: string;
  /** The portal's id. */
  portal: string;
  /** The account's id. */
  account: string;
}

export interface WebhookPortalAbandoned {
  /** The event's id. */
  id: string;
  event: "portal.abandoned";
  /** When it happened, in UTC. */
  at: string;
  /** The portal's id. */
  portal: string;
  reason: WebhookPortalAbandonedReason;
}

export interface WebhookSessionStarted {
  /** The event's id. */
  id: string;
  event: "session.started";
  /** When it happened, in UTC. */
  at: string;
  /** The session's id. */
  session: string;
  /** The account's id. */
  account: string;
}

export interface WebhookSessionEnded {
  /** The event's id. */
  id: string;
  event: "session.ended";
  /** When it happened, in UTC. */
  at: string;
  /** The session's id. */
  session: string;
  /** The account's id. */
  account: string;
  reason: WebhookSessionEndedReason;
}

export interface WebhookAppSuspended {
  /** The event's id. */
  id: string;
  event: "app.suspended";
  /** When it happened, in UTC. */
  at: string;
  /** The app's id. */
  app: string;
}

export interface WebhookAppUnsuspended {
  /** The event's id. */
  id: string;
  event: "app.unsuspended";
  /** When it happened, in UTC. */
  at: string;
  /** The app's id. */
  app: string;
}

export interface WebhookTest {
  /** The event's id. */
  id: string;
  event: "test";
  /** When it happened, in UTC. */
  at: string;
  /** The app's id. */
  app: string;
}

/** A site Multifactor lists. */
export interface Service {
  /** The service's id. */
  id: string;
  name: string;
  /** Its domains; the first is the one people know it by. */
  domains: string[];
  logo_url: string;
  /** `full`: every level it lists works. `partial`: it works with Full access only, or with limits. */
  support: ServiceSupport;
  /** The access levels it has. A portal may ask only for one of these. */
  access: Access[];
  /** How a person signs in to it. */
  sign_in_methods: string[];
  /** Where it has Custom: its groups and actions, by their lasting ids. Null where it has no Custom. */
  custom: ServiceCustom | null;
}

export interface ServiceList {
  data: Service[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

/** The one error shape. */
export interface ErrorObject {
  error: ErrorError;
}

/** The error of a 402 or a 429: the one shape, with which limit was reached, the count now, the number allowed, and when it starts again. */
export interface LimitError {
  error: LimitErrorError;
}

/** What Custom access allows: groups and actions by their lasting ids, as the service lists them. */
export interface Custom {
  /** The ids of the service's groups of actions. */
  groups: string[];
  /** The ids of single actions, beside the groups. */
  actions: string[];
}

/** A request for one person to share one account with the app, repair it, or give it more access. It names no person. */
export interface Portal {
  /** The portal's id. */
  id: string;
  /** `connect` a new account (the default), `repair` an account whose sign-in stopped working, or `change` an account to more access or a later end. */
  purpose: PortalPurpose;
  /** The services it allows; null for any service. */
  services: string[] | null;
  access: Access;
  custom: Custom | null;
  /** When the share it makes ends; null for none. */
  expires_at: string | null;
  /** `popup` from a listed page (the default); `phone` for a phone app, opened in the phone's own browser sheet; `page` where no popup can open, as a whole page from a form a listed page posts. */
  form: PortalForm;
  /** For `phone` and `page`: the address to open. Null for `popup`, which the SDK opens. */
  url: string | null;
  /** Where the portal is. */
  status: PortalStatus;
  /** Why it did not complete; null otherwise. */
  reason: PortalReason | null;
  /** The account it made, repairs, or changes, once known; null until then. */
  account: string | null;
  /** When an open portal ends by itself: an hour after it was made. */
  open_until: string;
  created_at: string;
}

export interface CreatePortal {
  /** `connect` a new account (the default), `repair` an account whose sign-in stopped working, or `change` an account to more access or a later end. */
  purpose?: CreatePortalPurpose;
  /** For `connect`: the services the person may pick from, each a service's id or one of its domains. Leave it out for any service. */
  services?: string[];
  /** The access to ask for, a level every named service has. For `connect` and `change`. */
  access?: Access;
  custom?: CreatePortalCustom;
  /** When the share ends. Leave it out for a share that lasts until it is stopped. */
  expires_at?: string | null;
  /** For `repair` and `change`: the account. */
  account?: string;
  /** `popup` from a listed page (the default); `phone` for a phone app, opened in the phone's own browser sheet; `page` where no popup can open, as a whole page from a form a listed page posts. */
  form?: CreatePortalForm;
  /** For `phone` and `page`: one of the app's return links, exactly, where the window sends the person back. */
  return_url?: string;
  /** The portal's random 32 bytes, base64url, from which the SDK derived the halves. Not a secret. */
  n: string;
  /** The half that goes through our API, base64url. The SDK makes it. */
  api_half: string;
  /** For `phone` only: the page's half too, since a phone app has no page. */
  page_half?: string;
  /** For `phone` only: the SHA-384 of the one-time value the phone app made and keeps, base64url. */
  app_value_fingerprint?: string;
  /** The version of the app's secret the halves came from: the current one. */
  secret_version: number;
}

export interface ConfirmPortal {
  /** The receipt the window added to the return link, base64url. Always in the body, never in an address. */
  receipt: string;
  /** For `phone`: the one-time value the phone app made and kept, base64url. */
  app_value?: string;
}

/** The share's key, locked with the portal's two halves. Only the SDK, with the app's secret, opens it. */
export interface Locked {
  /** The method. Today always `mf.v1.aes256gcm`. */
  m: string;
  /** The IV, base64url. */
  iv: string;
  /** The ciphertext and its tag, base64url. */
  ct: string;
}

/** One person's account on one service, shared with the app. Nothing else about the person. */
export interface Account {
  /** The account's id. */
  id: string;
  service: AccountService;
  /** The masked sign-in name. */
  identifier: string;
  /** The access the app may use now: the person's, or a lower one the app set. */
  access: Access;
  custom: Custom | null;
  /** When the share ends: the earlier of the person's end and the app's, or null for none. */
  expires_at: string | null;
  /** `working`; `needs_repair`, when its sign-in stopped working; `archived`, while the person keeps it archived; `ended`, at its end date; `stopped`, when sharing was stopped. */
  status: AccountStatus;
  /** Why it ended or was stopped; null otherwise. */
  reason: AccountReason | null;
  /** The portal that connected it. */
  portal: string;
  connected_at: string;
  /** The connecting portal's random value, from which the SDK derives the halves again. */
  n: string;
  share_key: Locked;
  /** The version of the app's secret the halves came from. */
  secret_version: number;
}

export interface AccountList {
  data: Account[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

export interface UpdateAccount {
  /** A lower level the service has. More access is a `change` portal. */
  access?: Access;
  custom?: UpdateAccountCustom;
  /** An earlier end. A later one is a `change` portal. */
  expires_at?: string;
}

/** The app's secret, every version, each locked to the calling key's kept half. The SDK reads it and opens the versions it needs; our API cannot open them. */
export interface SecretLocks {
  /** The app's id. */
  app: string;
  /** The calling key's id, safe to show. */
  key: string;
  /** The current version of the app's secret. */
  secret_version: number;
  locks: SecretLocksLock[];
}

/** One run of the app's agent on one account, one visit long. */
export interface Session {
  /** The session's id. */
  id: string;
  /** The account's id. */
  account: string;
  /** `waiting` to be claimed, `live`, or `ended`. */
  status: SessionStatus;
  /** The session's own address. It opens once, for one browser, with its key. */
  address: string;
  /** `browser` (the default): entered by a cookie or a typed key, with a live view and a replay. `header`: for a tool that keeps no cookies, entered by a request header, with no live view and no replay. */
  mode: SessionMode;
  created_at: string;
  /** When it was claimed and went live. */
  started_at: string | null;
  ended_at: string | null;
  /** Why it ended; null until it ends. */
  ended_reason: SessionEndedReason | null;
  /** When it ends if nothing ends it first. */
  expires_at: string;
  /** Actions the agent took. */
  actions: number;
  /** Actions that were blocked. */
  blocked: number;
  /** Who claimed it: their network address and browser. */
  claimed_by: SessionClaimedBy | null;
}

/** Proves that the start comes from the app: made by the SDK with the share's code key. Our API passes it on; it cannot make one. */
export interface KeyedCode {
  /** When the code was made, in whole seconds since 1970 (UTC). */
  at: number;
  /** 16 random bytes, base64url. */
  nonce: string;
  /** HMAC-SHA-384 of the code's lines with the share's code key, base64url. */
  mac: string;
}

export interface StartSession {
  /** The account to use. */
  account: string;
  /** Less access than the account allows, for this session only. */
  access?: Access;
  custom?: StartSessionCustom;
  /** How long it may last, such as `30m` or `2h`: one hour if left out, 24 hours at most, and never past the share's end. */
  expires_in?: string;
  /** `browser` (the default): entered by a cookie or a typed key, with a live view and a replay. `header`: for a tool that keeps no cookies, entered by a request header, with no live view and no replay. */
  mode?: StartSessionMode;
  /** The session link, made by the SDK. Our API never receives the session's key. */
  link: StartSessionLink;
  code: KeyedCode;
  /** The current version of the app's secret. */
  secret_version: number;
  /** The current secret's start token, base64url. */
  start_token: string;
}

export interface SessionList {
  data: Session[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

/** One thing the agent did. */
export interface LogLine {
  /** Its number, from 1. */
  line: number;
  at: string;
  /** What happened, as a sentence. */
  text: string;
  outcome: LogLineOutcome;
  /** Why it was blocked, or why the session ended. */
  reason: string | null;
  level: Access;
  /** The requests behind it. Never a cookie, a header, or a query. */
  requests: LogLineRequest[];
}

export interface LogLineList {
  data: LogLine[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

export interface ViewerToken {
  /** For one view of this session: spent on its first use, within 5 minutes. */
  token: string;
  expires_at: string;
}

export interface ViewerEnded {
  /** The session's id. */
  session: string;
  views_ended_at: string;
}

/** Where the app's events are sent. Up to five; `https` only. Its secret is never in this answer. */
export interface WebhookEndpoint {
  /** The webhook endpoint's id. */
  id: string;
  url: string;
  /** `all` (the default), or a list of kinds. */
  events: "all" | EventType[];
  /** False once switched off after five days of only failures. */
  enabled: boolean;
  failing_since: string | null;
  created_at: string;
}

export interface WebhookEndpointList {
  data: WebhookEndpoint[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

/** Where the app's events are sent. Up to five; `https` only. Its secret is never in this answer. */
export interface WebhookEndpointWithSecret extends WebhookEndpoint {
  /** The endpoint's new secret, `whsec_…`. Answered once. */
  secret: string;
}

export interface CreateWebhookEndpoint {
  url: string;
  /** `all` (the default), or a list of kinds. */
  events?: "all" | EventType[];
}

export interface UpdateWebhookEndpoint {
  url?: string;
  /** `all` (the default), or a list of kinds. */
  events?: "all" | EventType[];
  /** `true` turns a switched-off endpoint on again. */
  enabled?: boolean;
}

export interface Deleted {
  id: string;
  deleted: true;
}

export interface WebhookEndpointSecret {
  secret: string;
}

/** One event sent to one endpoint. */
export interface WebhookDelivery {
  /** The delivery's id. */
  id: string;
  /** The event's id. */
  event: string;
  /** The webhook endpoint's id. */
  endpoint: string;
  /** Where it went. */
  url: string;
  /** What we sent. */
  request_body: string;
  status: WebhookDeliveryStatus;
  /** Its tries so far, up to ten. */
  attempts: number;
  /** The last try's answer code; null when none came. */
  response_status: number | null;
  /** The first 1,024 bytes of the last try's answer. */
  response_body: string | null;
  last_attempt_at: string | null;
  next_attempt_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

export interface WebhookDeliveryList {
  data: WebhookDelivery[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

/** A thin event: its id, its kind, when, and the id of what it is about. Ask the API for the thing as it is now. */
export interface Event {
  /** The event's id. */
  id: string;
  event: EventEvent;
  /** When it happened, in UTC. */
  at: string;
  /** The account's id. */
  account?: string;
  /** The portal's id. */
  portal?: string;
  /** The session's id. */
  session?: string;
  /** The app's id. */
  app?: string;
  /** Why, on the events that end something: `account.disconnected`, `session.ended`, and `portal.abandoned`. */
  reason?: string;
}

export interface EventList {
  data: Event[];
  /** Pass it as `cursor` for the next page; null on the last. */
  next_cursor: string | null;
}

export interface SendEvent {
  /** Where to send it. */
  endpoint: string;
}

/** The organization's plan and its three counts against it, counted across all of its apps, with this app's part. */
export interface Usage {
  /** The organization's developer plan. */
  plan: UsagePlan;
  accounts: UsageAccount;
  bandwidth: UsageBandwidth;
  sessions: UsageSession;
  /** The stop in force, if any. */
  stop: UsageStop | null;
}

export interface UsageAccount {
  /** Connected accounts, across the organization's apps. */
  used: number;
  /** What the plan allows, or `null` when it has no limit. */
  allowed: number | null;
  /** This app's part. */
  app: number;
}

export interface UsageBandwidth {
  /** Bytes this month, across the organization's apps. */
  used: number;
  /** What the plan allows, or `null` when it has no limit. */
  allowed: number | null;
  /** This app's part. */
  app: number;
  /** When the month turns, in UTC. */
  resets_at: string;
}

export interface UsageSession {
  /** Sessions running now, across the organization's apps. */
  used: number;
  /** What the plan allows, or `null` when it has no limit. */
  allowed: number | null;
  /** This app's part. */
  app: number;
}

export interface LogLineRequest {
  method: string;
  /** Without its query. */
  url: string;
  status: number | null;
}

/** The session link, made by the SDK. Our API never receives the session's key. */
export interface StartSessionLink {
  /** The session link's id, the label of its address. */
  id: string;
  /** The session key's verifier, in Parallax's link format. */
  verifier: string;
  /** The share's key, locked with the session's key. */
  wrapped: Locked;
}

export interface SecretLocksLock {
  version: number;
  /** That version of the app's secret, locked to this key's kept half. */
  lock: Locked;
}

export interface AccountService {
  /** The service's id. */
  id: string;
  domain: string;
}

export interface LimitErrorError {
  /** What went wrong, for code to act on: one of `ErrorCode`. */
  code: string;
  /** A sentence a person can read. */
  message: string;
  /** The code's entry on the errors page. */
  docs_url: string;
  /** Which limit. */
  limit: LimitErrorErrorLimit;
  /** The count now. */
  used: number;
  /** The number allowed. */
  allowed: number;
  /** When it starts again; null when only an upgrade or a disconnected account frees it. */
  resets_at: string | null;
}

export interface ErrorError {
  /** What went wrong, for code to act on: one of `ErrorCode`. */
  code: string;
  /** A sentence a person can read. */
  message: string;
  /** The code's entry on the errors page. */
  docs_url: string;
  /** For `internal_error`: the request's id, for support. */
  request_id?: string;
}

/** Where it has Custom: its groups and actions, by their lasting ids. Null where it has no Custom. */
export interface ServiceCustom {
  groups: ServiceCustomGroup[];
  actions: ServiceCustomAction[];
}

export interface ServiceCustomGroup {
  id: string;
  name: string;
  /** The ids of the actions in the group. */
  actions: string[];
}

export interface ServiceCustomAction {
  id: string;
  name: string;
}

export type CreatePortalCustom = Custom;

export type UpdateAccountCustom = Custom;

/** Who claimed it: their network address and browser. */
export interface SessionClaimedBy {
  ip: string;
  browser: string;
}

export type StartSessionCustom = Custom;

/** The stop in force, if any. */
export interface UsageStop {
  limit: UsageStopLimit;
  since: string;
  resets_at: string | null;
}

/** Every error code, each with its own entry at https://multifactor.com/docs/api/errors#<code>. */
export type ErrorCode =
  | "invalid_request"
  | "level_not_offered"
  | "unauthorized"
  | "key_sent_whole"
  | "key_revoked"
  | "secret_replaced"
  | "app_suspended"
  | "opener_not_allowed"
  | "app_cannot_connect"
  | "not_found"
  | "account_limit"
  | "bandwidth_limit"
  | "account_needs_repair"
  | "account_archived"
  | "account_ended"
  | "portal_ended"
  | "idempotency_conflict"
  | "webhook_endpoint_limit"
  | "no_live_view"
  | "replay_past_period"
  | "rate_limited"
  | "internal_error";

/** An access level: Read only, Read and write, Full access, or Custom (the actions in `custom`). */
export type Access = "read_only" | "read_write" | "full" | "custom";

/** A kind of event an endpoint may choose. */
export type EventType =
  | "account.connected"
  | "account.access_changed"
  | "account.needs_repair"
  | "account.repaired"
  | "account.disconnected"
  | "portal.completed"
  | "portal.abandoned"
  | "session.started"
  | "session.ended"
  | "app.suspended"
  | "app.unsuspended";

export type WebhookAccountDisconnectedReason =
  | "disconnected_by_app"
  | "stopped_by_person"
  | "expired"
  | "disconnected_by_multifactor"
  | "app_deleted"
  | "account_deleted"
  | "unconfirmed";

export type WebhookPortalAbandonedReason =
  | "declined"
  | "cancelled"
  | "expired"
  | "account_limit"
  | "unconfirmed";

export type WebhookSessionEndedReason =
  | "tab_closed"
  | "idle"
  | "ended_by_app"
  | "time_ran_out"
  | "unused"
  | "ended_by_person"
  | "share_stopped"
  | "share_expired"
  | "access_lowered"
  | "needs_repair"
  | "account_archived"
  | "account_deleted"
  | "app_deleted"
  | "key_revoked"
  | "app_suspended"
  | "bandwidth_used_up";

/** `full`: every level it lists works. `partial`: it works with Full access only, or with limits. */
export type ServiceSupport = "full" | "partial";

/** `connect` a new account (the default), `repair` an account whose sign-in stopped working, or `change` an account to more access or a later end. */
export type PortalPurpose = "connect" | "repair" | "change";

/** `popup` from a listed page (the default); `phone` for a phone app, opened in the phone's own browser sheet; `page` where no popup can open, as a whole page from a form a listed page posts. */
export type PortalForm = "popup" | "phone" | "page";

/** Where the portal is. */
export type PortalStatus =
  | "open"
  | "completed"
  | "abandoned"
  | "cancelled"
  | "ended";

/** Why it did not complete; null otherwise. */
export type PortalReason =
  | "declined"
  | "cancelled"
  | "expired"
  | "account_limit"
  | "unconfirmed";

/** `connect` a new account (the default), `repair` an account whose sign-in stopped working, or `change` an account to more access or a later end. */
export type CreatePortalPurpose = "connect" | "repair" | "change";

/** `popup` from a listed page (the default); `phone` for a phone app, opened in the phone's own browser sheet; `page` where no popup can open, as a whole page from a form a listed page posts. */
export type CreatePortalForm = "popup" | "phone" | "page";

/** `working`; `needs_repair`, when its sign-in stopped working; `archived`, while the person keeps it archived; `ended`, at its end date; `stopped`, when sharing was stopped. */
export type AccountStatus =
  | "working"
  | "needs_repair"
  | "archived"
  | "ended"
  | "stopped";

/** Why it ended or was stopped; null otherwise. */
export type AccountReason =
  | "disconnected_by_app"
  | "stopped_by_person"
  | "expired"
  | "disconnected_by_multifactor"
  | "app_deleted"
  | "account_deleted"
  | "unconfirmed";

/** `waiting` to be claimed, `live`, or `ended`. */
export type SessionStatus = "waiting" | "live" | "ended";

/** `browser` (the default): entered by a cookie or a typed key, with a live view and a replay. `header`: for a tool that keeps no cookies, entered by a request header, with no live view and no replay. */
export type SessionMode = "browser" | "header";

/** Why it ended; null until it ends. */
export type SessionEndedReason =
  | "tab_closed"
  | "idle"
  | "ended_by_app"
  | "time_ran_out"
  | "unused"
  | "ended_by_person"
  | "share_stopped"
  | "share_expired"
  | "access_lowered"
  | "needs_repair"
  | "account_archived"
  | "account_deleted"
  | "app_deleted"
  | "key_revoked"
  | "app_suspended"
  | "bandwidth_used_up";

/** `browser` (the default): entered by a cookie or a typed key, with a live view and a replay. `header`: for a tool that keeps no cookies, entered by a request header, with no live view and no replay. */
export type StartSessionMode = "browser" | "header";

export type LogLineOutcome = "allowed" | "blocked" | "ended";

export type WebhookDeliveryStatus = "pending" | "delivered" | "failed";

export type EventEvent =
  | "account.connected"
  | "account.access_changed"
  | "account.needs_repair"
  | "account.repaired"
  | "account.disconnected"
  | "portal.completed"
  | "portal.abandoned"
  | "session.started"
  | "session.ended"
  | "app.suspended"
  | "app.unsuspended"
  | "test";

/** The organization's developer plan. */
export type UsagePlan = "free" | "starter" | "growth" | "scale" | "enterprise";

/** Which limit. */
export type LimitErrorErrorLimit =
  | "api_calls_per_minute"
  | "new_sessions_per_minute"
  | "account_sessions_per_minute"
  | "sessions_at_a_time"
  | "connected_accounts"
  | "bandwidth";

export type UsageStopLimit = "connected_accounts" | "bandwidth";

/** `waiting` to be claimed, `live`, or `ended`. */
export type SessionsStatus = "waiting" | "live" | "ended";

/** An event a webhook endpoint receives. */
export type WebhookEvent =
  | WebhookAccountConnected
  | WebhookAccountAccessChanged
  | WebhookAccountNeedsRepair
  | WebhookAccountRepaired
  | WebhookAccountDisconnected
  | WebhookPortalCompleted
  | WebhookPortalAbandoned
  | WebhookSessionStarted
  | WebhookSessionEnded
  | WebhookAppSuspended
  | WebhookAppUnsuspended
  | WebhookTest;
