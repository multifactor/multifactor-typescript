// A started session, and the three ways in that it offers: the
// cookie a browser tool sets before it opens the address, the one header a
// tool that keeps no cookies sends with every request, and the key a tool
// that can only open an address and type types on the session's own key
// page. The address alone opens nothing: each way needs the key.

import type { RequestOptions } from "./core/client";
import type { Session, SessionsResource } from "./generated";

/** Parallax's key cookie (its `cookies.ts`): `__Host-`, so `Secure`,
 *  `Path=/`, and no `Domain`; `HttpOnly`; `SameSite=Lax`. */
export const SESSION_COOKIE = "__Host-plx-session-sync-key";

/** The header a tool that keeps no cookies sends. */
export const SESSION_HEADER = "x-multifactor-session-key";

export interface SessionCookie {
  name: string;
  value: string;
  /** The session's own host: the cookie's only host, as `__Host-` needs. */
  host: string;
  path: "/";
  secure: true;
  httpOnly: true;
  sameSite: "Lax";
}

/** The answer Parallax gives a browser that shows a session's key after
 *  another browser claimed it (PX-1: 403, `x-multifactor-session: claimed`). */
export const CLAIMED_HEADER = "x-multifactor-session";

/** Parallax's page that a session's first visit opens on: it puts the
 *  account's stored data in the browser, then moves on to the site. */
const RESTORE_PATH = "/_parallax/plugin/session-sync/restore";

/** How long that page may take: it moves on after two minutes at most. */
const RESTORE_TIMEOUT_MS = 150_000;

/** Someone else's browser claimed the session first. The SDK has
 *  ended the session; `ip` and `browser` are theirs, as the API reports
 *  them. */
export class SessionClaimedError extends Error {
  readonly session: string;
  readonly ip: string | undefined;
  readonly browser: string | undefined;
  constructor(
    session: string,
    claimedBy: { ip: string; browser: string } | null
  ) {
    super(
      claimedBy === null
        ? `Another browser claimed session ${session} first, so the SDK ended it.`
        : `Another browser claimed session ${session} first, from ${claimedBy.ip} (${claimedBy.browser}), so the SDK ended it.`
    );
    this.name = "SessionClaimedError";
    this.session = session;
    this.ip = claimedBy?.ip;
    this.browser = claimedBy?.browser;
  }
}

/** The cookie attach sets: Playwright's and Puppeteer's form, by address. */
export interface AttachCookie {
  name: string;
  value: string;
  url: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: "Lax";
}

/** The parts of a page that attach uses: Playwright's. */
export interface PlaywrightPageLike {
  context(): {
    addCookies(cookies: AttachCookie[]): Promise<void>;
    on(event: "close", listener: () => void): unknown;
    browser(): {
      on(event: "disconnected", listener: () => void): unknown;
    } | null;
  };
  goto(url: string): Promise<ResponseLike | null>;
  waitForURL(
    url: (url: URL) => boolean,
    options: { waitUntil: "commit"; timeout: number }
  ): Promise<void>;
  waitForLoadState(): Promise<void>;
}

/** The parts of a page that attach uses: Puppeteer's. */
export interface PuppeteerPageLike {
  setCookie(...cookies: AttachCookie[]): Promise<void>;
  browser(): { on(event: "disconnected", listener: () => void): unknown };
  goto(url: string): Promise<ResponseLike | null>;
  waitForFunction(
    expression: string,
    options: { polling: number; timeout: number }
  ): Promise<unknown>;
}

interface ResponseLike {
  status(): number;
  headers(): Record<string, string>;
}

export interface AttachOptions {
  /** End the session when the page's browser closes: yes, unless false. */
  endOnClose?: boolean;
}

function isPlaywright(
  page: PlaywrightPageLike | PuppeteerPageLike
): page is PlaywrightPageLike {
  return typeof (page as PlaywrightPageLike).context === "function";
}

// The session's fields, as the API answered them, are the class's own.
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging, @typescript-eslint/no-empty-object-type -- Object.assign in the constructor sets every field of Session.
export interface StartedSession extends Session {}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- see the interface above.
export class StartedSession {
  readonly #key: string;
  readonly #sessions: SessionsResource;

  constructor(session: Session, key: string, sessions: SessionsResource) {
    Object.assign(this, session);
    this.#key = key;
    this.#sessions = sessions;
  }

  /** The session's key, 64 hex: the cookie's value, the header's, and what a
   *  tool types on the session's key page. Our API never saw it. It is not
   *  in the session's JSON, so a log of the session does not hold it. */
  get key(): string {
    return this.#key;
  }

  /** The session's own host, from the address our API answered: never a
   *  fixed domain, since each stage has its own. */
  get host(): string {
    return new URL(this.address).host;
  }

  /** The cookie a browser tool sets before it opens the address. */
  get cookie(): SessionCookie {
    return {
      name: SESSION_COOKIE,
      value: this.#key,
      host: this.host,
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    };
  }

  /** The one header a tool that keeps no cookies sends with every request.
   *  It opens only a session started with `mode: "header"`. */
  get header(): { name: string; value: string } {
    return { name: SESSION_HEADER, value: this.#key };
  }

  /** End the session now (`ended_by_app`). */
  end(options?: RequestOptions): Promise<Session> {
    return this.#sessions.end(this.id, options);
  }

  /**
   * One line for a browser tool: sets the session's cookie in
   * the page's browser, then opens the session's address. The address alone
   * opens nothing. It returns once the site's own page has loaded, signed
   * in. Takes a Playwright page or a Puppeteer page; a tool built
   * on either (Browserbase, Kernel) gives one of them. The session ends when
   * that browser closes. If another browser claimed the session first, the
   * SDK ends it and throws a {@link SessionClaimedError} naming them.
   */
  async attach(
    page: PlaywrightPageLike | PuppeteerPageLike,
    options: AttachOptions = {}
  ): Promise<void> {
    const cookie: AttachCookie = {
      name: SESSION_COOKIE,
      value: this.#key,
      url: `https://${this.host}/`,
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    };
    if (isPlaywright(page)) {
      const context = page.context();
      await context.addCookies([cookie]);
      if (options.endOnClose !== false) {
        const end = this.#endOnce();
        context.on("close", end);
        context.browser()?.on("disconnected", end);
      }
    } else {
      await page.setCookie(cookie);
      if (options.endOnClose !== false)
        page.browser().on("disconnected", this.#endOnce());
    }
    const response = await page.goto(this.address);
    if (
      response !== null &&
      response.status() === 403 &&
      response.headers()[CLAIMED_HEADER] === "claimed"
    ) {
      await this.end().catch(() => undefined);
      throw new SessionClaimedError(this.id, await this.#claimedBy());
    }
    // The first visit opens on the restore page: wait for the site's own.
    if (isPlaywright(page)) {
      await page.waitForURL(url => url.pathname !== RESTORE_PATH, {
        waitUntil: "commit",
        timeout: RESTORE_TIMEOUT_MS,
      });
      await page.waitForLoadState();
    } else {
      await page.waitForFunction(
        `location.pathname !== "${RESTORE_PATH}" && document.readyState === "complete"`,
        { polling: 100, timeout: RESTORE_TIMEOUT_MS }
      );
    }
  }

  #ended: Promise<unknown> | undefined;

  /** Ends the session once, whatever asks first; an error ending it (it had
   *  ended already, say) is nobody's to catch. */
  #endOnce(): () => void {
    return () => {
      this.#ended ??= this.end().catch(() => undefined);
    };
  }

  /** Who claimed the session, from Parallax's report through our API: it
   *  can arrive a moment after the refusal, so it is read for a few seconds. */
  async #claimedBy(): Promise<{ ip: string; browser: string } | null> {
    for (let attempt = 0; attempt < 10; attempt++) {
      const session = await this.#sessions.get(this.id).catch(() => null);
      if (session?.claimed_by) return session.claimed_by;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return null;
  }

  /** The session as the API answered it, without its key. */
  toJSON(): Session {
    return { ...this };
  }
}
