// What a developer writes, with a type of ours behind each line.
import { Multifactor, MultifactorError, type Account } from "multifactor";
import { openPortal, type WindowAnswer } from "multifactor/browser";
import { mountViewer } from "multifactor/viewer";

const multifactor = new Multifactor({ apiKey: "from the environment" });

export async function read(id: string): Promise<Account | null> {
  try {
    const account = await multifactor.accounts.get(id);
    const domain: string = account.service.domain;
    return domain ? account : null;
  } catch (error) {
    // Only a class with types of its own narrows `unknown`.
    if (error instanceof MultifactorError && error.code === "not_found")
      return null;
    throw error;
  }
}

export const share = (): Promise<Exclude<WindowAnswer, "opened">> =>
  openPortal(async () => {
    const { id, page_half } = await multifactor.portals.create({
      services: ["news.ycombinator.com"],
      access: "read_only",
    });
    return { id, page_half };
  });

export const watch: typeof mountViewer = mountViewer;
