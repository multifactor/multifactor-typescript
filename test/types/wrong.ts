// Each line marked is a mistake that our types must refuse: where they are `any`, nothing is refused, and
// TypeScript says that the mark is unused.
import { Multifactor } from "multifactor";
import { openPortal } from "multifactor/browser";
import { mountViewer } from "multifactor/viewer";

const multifactor = new Multifactor({ apiKey: "from the environment" });

// @ts-expect-error no such call
void multifactor.portals.thisCallDoesNotExist();
// @ts-expect-error no such level
void multifactor.portals.create({ access: "read-only" });
// @ts-expect-error no such field
void multifactor.accounts.get("acc_1").then(account => account.password);
// @ts-expect-error not a function that answers a portal
void openPortal("prt_1");
// @ts-expect-error not an element
mountViewer("viewer");
