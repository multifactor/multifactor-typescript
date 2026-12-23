// The component by its props, whose types come from another file of ours: the names of the exports stay when those
// types are lost.
import {
  MultifactorViewer,
  type MultifactorViewerProps,
} from "multifactor/react";

export const right = (
  <MultifactorViewer session="ses_1" getToken={async () => "token"} />
);
// @ts-expect-error no such theme
export const wrong: MultifactorViewerProps["theme"] = "thisThemeDoesNotExist";
