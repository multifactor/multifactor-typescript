// The quickstart, on your server: a portal for one person, then a session on
// the account they share, opened in your agent's browser.
import { Multifactor } from "multifactor";
import { chromium } from "playwright";

const multifactor = new Multifactor(); // reads MULTIFACTOR_API_KEY

// 1. Ask one person to share a Hacker News account, read only: a level the
//    site has (List Services gives each site's). Hand `portal.id` and
//    `portal.page_half` to your page, which calls openPortal.
const portal = await multifactor.portals.create({
  services: ["news.ycombinator.com"],
  access: "read_only",
});

// 2. Once they have shared it (the `portal.completed` webhook, or the
//    portal's status), the account is on the portal.
const { account } = await multifactor.portals.get(portal.id);
if (account === null) throw new Error("Not shared yet.");

// 3. A session: one visit, already signed in, in your agent's browser.
const session = await multifactor.sessions.start({ account });
const browser = await chromium.launch();
const page = await browser.newPage();
await session.attach(page);
console.log(await page.title());

// Closing the browser ends the session.
await browser.close();
