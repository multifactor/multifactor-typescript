// A CommonJS file, which loads the package with `require`, as Node 22.12 and later can.
import { Multifactor } from "multifactor";

const multifactor = new Multifactor({ apiKey: "from the environment" });
// @ts-expect-error no such call
void multifactor.portals.thisCallDoesNotExist();
