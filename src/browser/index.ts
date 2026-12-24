// `multifactor/browser`: opening the window from the developer's page.
// On the person's click it opens the popup at once, 468 by 600
// pixels (a new tab on a phone), then asks the developer's own function for
// the portal, and sends the window its one message: the portal and the page's
// half. Meanwhile it dims the page. If the browser blocked
// the window, the page says so, and its button opens the window from the
// person's own press; if that is blocked too, it sends one form post to the
// window's full-page form, never an address with the
// portal or the half in it.

/** What the developer's server answers for a portal: its id and the page's
 *  half, as `multifactor.portals.create` gives them. */
export interface PortalForPage {
  id: string;
  page_half: string | null;
}

/** The window's four answers. */
export type WindowAnswer = "opened" | "shared" | "cancelled" | "failed";

export interface OpenPortalOptions {
  /** The window's origin: https://connect.multifactor.com unless set (a
   *  stage's own, or a local stack's). */
  connectOrigin?: string;
  /** A new tab, not a popup: on a phone by default. */
  tab?: boolean;
  /** Each answer as the window sends it, `opened` included. */
  onAnswer?: (answer: WindowAnswer) => void;
  /** Once, when the window has closed, however it closes. After `shared` the
   *  person can keep it open: wait for this to go on only once they are back
   *  on your page. */
  onClose?: () => void;
}

export const CONNECT_ORIGIN = "https://connect.multifactor.com";
// Wide enough for Chrome's own passkey dialog, 448 pixels, which is cut at
// the window's edge.
const WIDTH = 468;
const HEIGHT = 600;
const RESEND_MS = 500;
const RESEND_FOR_MS = 10_000;
const ANSWERS = new Set<WindowAnswer>([
  "opened",
  "shared",
  "cancelled",
  "failed",
]);

/** The words on the developer's page, exactly as approved. */
export const WORDS = {
  window: {
    title: "Continue in the Multifactor window",
    line: "Can't see it? It may be behind this one.",
    show: "Show the window",
    blockedTitle: "Your browser blocked the window",
    blockedLine: "Press the button to open it.",
    open: "Open the Multifactor window",
  },
  tab: {
    title: "Continue in the Multifactor tab",
    line: "It opened in a new tab.",
    show: "Go to the tab",
    blockedTitle: "Your browser blocked the tab",
    blockedLine: "Press the button to open it.",
    open: "Open the Multifactor tab",
  },
  cancel: "Cancel",
} as const;

/** A phone: a coarse pointer on a small screen. */
function onPhone(): boolean {
  const small = Math.min(window.screen.width, window.screen.height) < 768;
  return small && window.matchMedia?.("(pointer: coarse)").matches === true;
}

/** Opens the window from a press: a popup centred on the page, or a tab. */
function openWindow(origin: string, tab: boolean): Window | null {
  const url = `${origin}/`;
  if (tab) return window.open(url, "_blank");
  const left = Math.round(window.screenX + (window.outerWidth - WIDTH) / 2);
  const top = Math.round(window.screenY + (window.outerHeight - HEIGHT) / 2);
  // No `noopener`: the window answers its opener.
  return window.open(
    url,
    "multifactor-connect",
    `popup=yes,width=${WIDTH},height=${HEIGHT},left=${left},top=${top}`
  );
}

// The brand guide's light icon (apps/website's brand-guide/icon-inverse.svg),
// for the dimmed page: three white checks, the lower two at 39% and 69%, each
// with the next one's outline (at z + 15.6) cut out of it, which opens the
// gaps. Its tilt is flattened into 2D matrices, as packages/ui's
// MultifactorPlate does, so every browser draws it the same.
const CHECK =
  "m59.557 72.624 1.4141 1.4141 2.1212-2.1212-0.70706-0.70706-1.4141 1.4141-0.70706-0.70706z";
const layer = (z: number) =>
  `matrix(1 0 0 ${Math.SQRT1_2} 0 ${40 * (1 - Math.SQRT1_2) - z * Math.SQRT1_2}) translate(0 8) scale(${80 / 3.5353}) translate(-59.557 -71.209)`;
const cut = (id: string, z: number) =>
  `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="80" height="80"><rect width="80" height="80" fill="#fff"/><path d="${CHECK}" transform="${layer(z)}" fill="#000"/></mask>`;
const MARK = `<svg aria-hidden="true" width="64" height="64" viewBox="0 0 80 80">${cut("cut-low", -8.4)}${cut("cut-middle", 15.6)}<g mask="url(#cut-low)"><path d="${CHECK}" transform="${layer(-24)}" fill="#fff" fill-opacity="${100 / 255}"/></g><g mask="url(#cut-middle)"><path d="${CHECK}" transform="${layer(0)}" fill="#fff" fill-opacity="${177 / 255}"/></g><path d="${CHECK}" transform="${layer(24)}" fill="#fff"/></svg>`;

const STYLE = `
:host { all: initial; }
.dim { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center;
  padding: 24px; box-sizing: border-box; background: rgba(9, 12, 20, 0.72); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #fff; }
.card { display: flex; flex-direction: column; align-items: center; text-align: center; width: 100%; max-width: 720px; outline: none; }
.mark { margin-bottom: 20px; line-height: 0; }
h2 { margin: 0; font-size: 34px; line-height: 42px; font-weight: 700; letter-spacing: -0.01em; text-wrap: balance; }
p { margin: 12px 0 0; font-size: 18px; line-height: 26px; color: rgba(255, 255, 255, 0.82); }
.actions { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; width: 100%; max-width: 620px; margin-top: 40px; }
button { font: inherit; font-size: 17px; font-weight: 600; line-height: 22px; min-height: 56px; border-radius: 10px; cursor: pointer; padding: 0 16px; }
button.quiet { background: transparent; color: #fff; border: 1px solid rgba(255, 255, 255, 0.55); }
button.main { background: #fff; color: #0b0f19; border: 1px solid #fff; }
button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
@media (max-width: 480px) {
  h2 { font-size: 24px; line-height: 30px; }
  p { font-size: 16px; line-height: 24px; }
  /* The approved words are longer than a half-width button: one above the other, the same width. */
  .actions { grid-template-columns: 1fr; margin-top: 32px; }
  button.main { order: -1; }
}
`;

type State = "waiting" | "blocked";

/** The dimmed page, in a shadow root so the developer's styles reach none of
 *  it, and none of it reaches theirs. */
class Dim {
  readonly #host: HTMLElement;
  readonly #root: ShadowRoot;
  readonly #words: (typeof WORDS)["window"] | (typeof WORDS)["tab"];

  constructor(tab: boolean) {
    this.#words = tab ? WORDS.tab : WORDS.window;
    this.#host = document.createElement("div");
    this.#host.setAttribute("data-multifactor", "connect");
    this.#root = this.#host.attachShadow({ mode: "open" });
    document.body.append(this.#host);
  }

  show(state: State, actions: { cancel: () => void; main: () => void }): void {
    const words = this.#words;
    const title = state === "waiting" ? words.title : words.blockedTitle;
    const line = state === "waiting" ? words.line : words.blockedLine;
    const main = state === "waiting" ? words.show : words.open;
    this.#root.innerHTML = `<style>${STYLE}</style><div class="dim"><div class="card" role="dialog" aria-modal="true" aria-labelledby="t" aria-describedby="d" tabindex="-1"><div class="mark">${MARK}</div><h2 id="t"></h2><p id="d"></p><div class="actions"><button type="button" class="quiet" data-action="cancel"></button><button type="button" class="main" data-action="main"></button></div></div></div>`;
    this.#root.getElementById("t")!.textContent = title;
    this.#root.getElementById("d")!.textContent = line;
    const [cancel, primary] = [
      ...this.#root.querySelectorAll("button"),
    ] as HTMLButtonElement[];
    cancel!.textContent = WORDS.cancel;
    primary!.textContent = main;
    cancel!.addEventListener("click", actions.cancel);
    primary!.addEventListener("click", actions.main);
    // The dialog takes focus, so a keyboard user starts on its buttons, and
    // no button shows a focus ring it was not given.
    this.#root.querySelector<HTMLElement>(".card")!.focus();
  }

  remove(): void {
    this.#host.remove();
  }
}

/** One form post to the window's full-page form: the
 *  portal's id and the page's half in the body, never in an address. */
function postFullPage(origin: string, portal: PortalForPage): void {
  const form = document.createElement("form");
  form.method = "POST";
  form.enctype = "application/x-www-form-urlencoded";
  form.action = `${origin}/p/${encodeURIComponent(portal.id)}`;
  form.style.display = "none";
  const fields: [string, string][] = [
    ["portal", portal.id],
    ["half", portal.page_half ?? ""],
  ];
  for (const [name, value] of fields) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

/**
 * Opens the Multifactor window for a portal. Call it from the person's click:
 * the popup opens before `getPortal` (the developer's own call to their
 * server) is awaited, so no browser blocks it. Resolves with the window's last
 * answer: `shared`, `cancelled`, or `failed`; closing the window resolves
 * `cancelled`. Rejects if `getPortal` does. `onClose` says when the window has
 * closed.
 */
export function openPortal(
  getPortal: () => Promise<PortalForPage>,
  options: OpenPortalOptions = {}
): Promise<Exclude<WindowAnswer, "opened">> {
  const origin = (options.connectOrigin ?? CONNECT_ORIGIN).replace(/\/+$/, "");
  const tab = options.tab ?? onPhone();
  // At once, from the click: before anything is awaited.
  let popup = openWindow(origin, tab);
  const portal = getPortal();
  const dim = new Dim(tab);

  return new Promise((resolve, reject) => {
    let settled = false;
    let answered = false;
    let resend: ReturnType<typeof setInterval> | undefined;
    let watch: ReturnType<typeof setInterval> | undefined;

    const cleanUp = () => {
      window.removeEventListener("message", onMessage);
      if (resend !== undefined) clearInterval(resend);
      if (watch !== undefined) clearInterval(watch);
      dim.remove();
    };
    const settle = (answer: Exclude<WindowAnswer, "opened">) => {
      if (settled) return;
      settled = true;
      resolve(answer);
    };
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      popup?.close();
      cleanUp();
      reject(error);
      if (popup !== null) options.onClose?.();
    };
    /** The window has closed: an answer it gave before stands. */
    const closed = () => {
      cleanUp();
      settle("cancelled");
      options.onClose?.();
    };

    function onMessage(event: MessageEvent): void {
      if (popup === null || event.source !== popup || event.origin !== origin)
        return;
      const data = event.data as {
        multifactor?: unknown;
        type?: unknown;
      } | null;
      if (data === null || typeof data !== "object" || data.multifactor !== 1)
        return;
      if (
        Object.keys(data).length !== 2 ||
        !ANSWERS.has(data.type as WindowAnswer)
      )
        return;
      const answer = data.type as WindowAnswer;
      answered = true;
      if (resend !== undefined) clearInterval(resend);
      options.onAnswer?.(answer);
      // The page stays dimmed while the window is open; the call resolves at
      // the window's last answer.
      if (answer !== "opened") settle(answer);
    }
    window.addEventListener("message", onMessage);

    /** Sends the window its one message, again every half second until it
     *  answers, for at most 10 seconds. */
    const handOver = (into: Window) => {
      portal.then(
        found => {
          if (settled || into.closed) return;
          const message = {
            multifactor: 1,
            type: "portal",
            portal: found.id,
            half: found.page_half,
          };
          const started = Date.now();
          const send = () => {
            if (
              answered ||
              into.closed ||
              Date.now() - started > RESEND_FOR_MS
            ) {
              if (resend !== undefined) clearInterval(resend);
              return;
            }
            into.postMessage(message, origin);
          };
          send();
          resend = setInterval(send, RESEND_MS);
        },
        error => fail(error)
      );
    };

    const waiting = (into: Window) => {
      dim.show("waiting", {
        cancel: () => {
          into.close();
          closed();
        },
        main: () => into.focus(),
      });
      handOver(into);
      watch = setInterval(() => {
        if (into.closed) closed();
      }, 300);
    };

    if (popup !== null) {
      waiting(popup);
      return;
    }
    dim.show("blocked", {
      cancel: () => {
        cleanUp();
        settle("cancelled");
      },
      main: () => {
        // The person's own press: no browser blocks a popup from it, but for a
        // page where no popup can ever open (an app's own browser).
        popup = openWindow(origin, tab);
        if (popup !== null) {
          waiting(popup);
          return;
        }
        portal.then(found => {
          cleanUp();
          postFullPage(origin, found);
        }, fail);
      },
    });
    portal.catch(fail);
  });
}
