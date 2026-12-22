// `multifactor/viewer`: the live view and replay in a developer's own page,
// for any kind of page.
// It makes the viewer's frame at multifactor.tv, whose
// address carries nothing secret, and hands it each viewer token by message to
// that frame's exact origin. It asks the developer's own function for a token
// when the frame is ready, again once an hour, and whenever the frame needs a
// new one after a reconnect; if the function says no, the view ends. It tells
// the page when it connects, reconnects, pauses, and when the session ends,
// and nothing about what is in the picture. Everything inside the frame is
// the viewer's; this is only the side in the developer's page.
//
// The messages are the viewer's, taken from its file as it is
// (`packages/shared/lib/viewer-protocol.ts`): every one carries
// `multifactor: "viewer"` and `v: 1`. Page to frame: `token`. Frame to page:
// `ready`, `need-token`, `connected`, `reconnecting`, `paused`, `ended`,
// `refused`.
import {
  readViewerFrameMessage,
  VIEWER_ORIGINS,
  VIEWER_PATH,
  VIEWER_RENEW_MS,
  viewerTokenMessage,
  type ViewerTheme,
} from "../../../../packages/shared/lib/viewer-protocol";

export type { ViewerTheme };

export const VIEWER_ORIGIN = VIEWER_ORIGINS.production;

/** What the component tells the page: never what is in the picture. */
export type ViewerState =
  | "connected"
  | "reconnecting"
  | "paused"
  | "ended"
  | "refused";

/** With `connected`, whether it shows the session live or its replay; with
 *  `refused`, the API's error code when it gave one. */
export interface ViewerStateDetail {
  mode?: "live" | "replay";
  code?: string;
}

export interface ViewerOptions {
  /** The session to show (`ses_…`): live while it runs, its replay after. */
  session: string;
  /** The developer's own function: it asks their server, which asks our API
   *  for a viewer token for this session, and answers it. Answering nothing,
   *  or throwing, ends the view. */
  getToken: (session: string) => Promise<string | null | undefined>;
  /** The viewer's origin: https://multifactor.tv unless set (a stage's own). */
  origin?: string;
  /** Light, dark, or follow the system (the default). */
  theme?: ViewerTheme;
  /** Each change of the view's state. */
  onState?: (state: ViewerState, detail: ViewerStateDetail) => void;
}

export interface Viewer {
  /** The frame the component made. */
  readonly frame: HTMLIFrameElement;
  /** Ends the view and removes the frame. */
  destroy(): void;
}

/** Puts the viewer in `element`, filling it. */
export function mountViewer(
  element: HTMLElement,
  options: ViewerOptions
): Viewer {
  const origin = (options.origin ?? VIEWER_ORIGIN).replace(/\/+$/, "");
  const frame = document.createElement("iframe");
  frame.src = `${origin}${VIEWER_PATH}`;
  frame.title = "Live view";
  frame.setAttribute("referrerpolicy", "origin");
  Object.assign(frame.style, {
    display: "block",
    width: "100%",
    height: "100%",
    minWidth: "320px",
    border: "0",
    colorScheme: "normal",
  });
  element.append(frame);

  let ended = false;
  // A token opens a view; the component keeps it, asking once an hour.
  const renew = setInterval(() => void handToken(), VIEWER_RENEW_MS);

  const end = (state?: ViewerState, detail: ViewerStateDetail = {}) => {
    if (ended) return;
    ended = true;
    clearInterval(renew);
    window.removeEventListener("message", onMessage);
    frame.remove();
    if (state !== undefined) options.onState?.(state, detail);
  };

  const handToken = async () => {
    let token: string | null | undefined;
    try {
      token = await options.getToken(options.session);
    } catch {
      token = null;
    }
    if (ended) return;
    if (typeof token !== "string" || token === "") {
      // The developer's server said no (their user signed out, say).
      end("ended");
      return;
    }
    frame.contentWindow?.postMessage(
      viewerTokenMessage(token, options.theme ?? "system"),
      origin
    );
  };

  function onMessage(event: MessageEvent): void {
    if (event.source !== frame.contentWindow || event.origin !== origin) return;
    const message = readViewerFrameMessage(event.data);
    switch (message?.type) {
      case "ready":
      case "need-token":
        void handToken();
        return;
      case "connected":
        options.onState?.("connected", { mode: message.mode });
        return;
      case "reconnecting":
      case "paused":
        options.onState?.(message.type, {});
        return;
      case "ended":
        // The session ended: the frame offers its replay, and keeps the view.
        options.onState?.("ended", {});
        return;
      case "refused":
        end(
          "refused",
          message.code === undefined ? {} : { code: message.code }
        );
        return;
      default:
        return;
    }
  }
  window.addEventListener("message", onMessage);

  return {
    frame,
    destroy: () => end(),
  };
}
