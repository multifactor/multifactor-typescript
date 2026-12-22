// Generated from apps/api/public/openapi.json by sdks/generator. Do not edit.

import { ApiClient, type ClientOptions } from "../core/client";
import {
  AccountsResource,
  EventsResource,
  PortalsResource,
  ServicesResource,
  SessionsResource,
  UsageResource,
  WebhookDeliveriesResource,
  WebhookEndpointsResource,
} from "./resources";

/** Every call of the API, by resource. `Multifactor` adds what the SDK does by itself. */
export class MultifactorBase {
  readonly client: ApiClient;
  readonly services: ServicesResource;
  readonly portals: PortalsResource;
  readonly accounts: AccountsResource;
  readonly sessions: SessionsResource;
  readonly webhookEndpoints: WebhookEndpointsResource;
  readonly webhookDeliveries: WebhookDeliveriesResource;
  readonly events: EventsResource;
  readonly usage: UsageResource;

  constructor(options: ClientOptions = {}) {
    this.client = new ApiClient(options);
    this.services = new ServicesResource(this.client);
    this.portals = new PortalsResource(this.client);
    this.accounts = new AccountsResource(this.client);
    this.sessions = new SessionsResource(this.client);
    this.webhookEndpoints = new WebhookEndpointsResource(this.client);
    this.webhookDeliveries = new WebhookDeliveriesResource(this.client);
    this.events = new EventsResource(this.client);
    this.usage = new UsageResource(this.client);
  }
}
