// The SDK's one class. It has every call of the API (MultifactorBase, made
// from the document), and makes by itself what only the API key's kept half
// can: a portal's two halves, and a session's link, keyed
// code, and start token (items 7 and 7a). An app never needs the command to
// do any of it.

import type { ApiClient, ClientOptions, RequestOptions } from "./core/client";
import { MultifactorError } from "./core/errors";
import {
  newPortalSalt,
  newSessionLink,
  openShareKey,
  portalHalves,
  sessionCode,
  sessionCodeKey,
  startToken,
} from "./crypto";
import { MultifactorBase } from "./generated/client";
import type { CreatePortal, Portal, StartSession } from "./generated/models";
import {
  AccountsResource,
  PortalsResource,
  SessionsResource,
} from "./generated/resources";
import { AppSecrets } from "./secrets";
import { StartedSession } from "./session";

/** What a developer gives to make a portal: everything but what the SDK
 *  makes itself. */
export type CreatePortalInput = Omit<
  CreatePortal,
  "n" | "api_half" | "page_half" | "secret_version"
>;

/** A portal, and the page's half for the developer's page to hand the window
 *  (`openPortal` in `multifactor/browser`). A phone portal's halves both went
 *  to our API, so it has none. */
export type CreatedPortal = Portal & { page_half: string | null };

/** What a developer gives to start a session: everything but what the SDK
 *  makes itself. */
export type StartSessionInput = Omit<
  StartSession,
  "link" | "code" | "secret_version" | "start_token"
>;

/** A call refused because it named a replaced version of the app's secret. */
function secretReplaced(error: unknown): boolean {
  return error instanceof MultifactorError && error.code === "secret_replaced";
}

export class Portals extends PortalsResource {
  readonly #secrets: AppSecrets;

  constructor(client: ApiClient, secrets: AppSecrets) {
    super(client);
    this.#secrets = secrets;
  }

  /** Make a portal: the SDK picks its `n`, derives its two halves from the
   *  app's current secret, and sends our API its half (both, for a phone
   *  app). The answer carries the page's half for the developer's page. */
  override async create(
    input: CreatePortalInput,
    options?: RequestOptions
  ): Promise<CreatedPortal> {
    for (let attempt = 0; ; attempt++) {
      const current = await this.#secrets.current();
      const n = newPortalSalt();
      const halves = await portalHalves(current.secret, n);
      const phone = input.form === "phone";
      const body: CreatePortal = {
        ...input,
        n,
        api_half: halves.apiHalf,
        ...(phone ? { page_half: halves.pageHalf } : {}),
        secret_version: current.version,
      };
      try {
        // A new body is a new call: it carries a retry key of its own.
        const portal = await super.create(
          body,
          attempt === 0 ? options : { ...options, idempotencyKey: undefined }
        );
        return { ...portal, page_half: phone ? null : halves.pageHalf };
      } catch (error) {
        if (attempt > 0 || !secretReplaced(error)) throw error;
        this.#secrets.forget();
      }
    }
  }
}

export class Sessions extends SessionsResource {
  readonly #secrets: AppSecrets;
  readonly #accounts: AccountsResource;

  constructor(
    client: ApiClient,
    secrets: AppSecrets,
    accounts: AccountsResource
  ) {
    super(client);
    this.#secrets = secrets;
    this.#accounts = accounts;
  }

  /**
   * Start a session on a connected account: one visit, by one browser.
   * The SDK opens the share with the halves of its own version of
   * the app's secret, makes the session's link and key itself (our API never
   * sees the key), proves the start with the share's keyed code,
   * and sends the start token of the app's current secret.
   */
  override async start(
    input: StartSessionInput,
    options?: RequestOptions
  ): Promise<StartedSession> {
    const account = await this.#accounts.get(input.account, options);
    const shareSecret = await this.#secrets.version(account.secret_version);
    const halves = await portalHalves(shareSecret, account.n);
    const shareKey = await openShareKey({ ...halves, lock: account.share_key });
    const codeKey = await sessionCodeKey(halves);
    const mode = input.mode ?? "browser";
    for (let attempt = 0; ; attempt++) {
      const link = await newSessionLink(shareKey);
      const startLink = {
        id: link.id,
        verifier: link.verifier,
        wrapped: link.wrapped,
      };
      const code = await sessionCode({
        codeKey,
        account: account.id,
        body: { link: startLink, mode },
      });
      const current = await this.#secrets.current();
      const body: StartSession = {
        ...input,
        mode,
        link: startLink,
        code,
        secret_version: current.version,
        start_token: await startToken(current.secret, current.appId),
      };
      try {
        const session = await super.start(
          body,
          attempt === 0 ? options : { ...options, idempotencyKey: undefined }
        );
        return new StartedSession(session, link.key, this);
      } catch (error) {
        if (attempt > 0 || !secretReplaced(error)) throw error;
        this.#secrets.forget();
      }
    }
  }
}

export class Multifactor extends MultifactorBase {
  override readonly portals: Portals;
  override readonly sessions: Sessions;
  readonly #secrets: AppSecrets;

  constructor(options: ClientOptions = {}) {
    super(options);
    this.#secrets = new AppSecrets(this.client, () =>
      this.accounts.secretLocks()
    );
    this.portals = new Portals(this.client, this.#secrets);
    this.sessions = new Sessions(this.client, this.#secrets, this.accounts);
  }
}
