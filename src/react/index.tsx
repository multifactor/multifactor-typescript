// `multifactor/react`: the live view and replay as a React component.
// It takes the session's id and the developer's own function that fetches a
// token, as the plain script for every other kind of page does. It is the plain script's viewer, in a box
// that fills its parent.

import { useEffect, useRef, type CSSProperties } from "react";
import { mountViewer, type ViewerOptions } from "../viewer";

export type MultifactorViewerProps = ViewerOptions & {
  className?: string;
  style?: CSSProperties;
};

export function MultifactorViewer({
  session,
  getToken,
  origin,
  theme,
  onState,
  className,
  style,
}: MultifactorViewerProps) {
  const box = useRef<HTMLDivElement>(null);
  // The latest callbacks, without starting a new view when they change.
  const latest = useRef({ getToken, onState });
  latest.current = { getToken, onState };

  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const viewer = mountViewer(element, {
      session,
      origin,
      theme,
      getToken: id => latest.current.getToken(id),
      onState: (state, detail) => latest.current.onState?.(state, detail),
    });
    return () => viewer.destroy();
  }, [session, origin, theme]);

  return (
    <div
      ref={box}
      className={className}
      style={{ width: "100%", height: "100%", ...style }}
    />
  );
}

export type { ViewerState, ViewerStateDetail, ViewerTheme } from "../viewer";
