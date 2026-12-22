npm install multifactor

# Multifactor for TypeScript

People share their online accounts with your app through Multifactor, and your AI agent uses them in short sessions, without ever seeing a password. This package is the SDK and the command `multifactor`, in one.

It uses nothing native, so the same code runs in Node, Workers, Deno, Bun, and browsers.

## Your key

The SDK reads your app's API key from `MULTIFACTOR_API_KEY`. `npx multifactor init` saves it in your project's `.env` for you, by your browser, so the key is never pasted anywhere. The SDK sends only the key's first half; the second half stays on your server.

## Ask someone to share an account

```ts
import { Multifactor } from "multifactor";

const multifactor = new Multifactor();

// On your server: a portal for one person, and the half your page hands the window.
const portal = await multifactor.portals.create({
  services: ["news.ycombinator.com"],
  access: "read_only",
});
```

Your page opens the portal's window from a button, with `multifactor/browser`. It asks your server for the portal when the button is pressed, so the window opens at once:

```ts
import { openPortal } from "multifactor/browser";

button.onclick = async () => {
  const answer = await openPortal(() =>
    fetch("/portal", { method: "POST" }).then(response => response.json())
  );
  // "shared", "cancelled", or "failed"
};
```

## Start a session

```ts
import { chromium } from "playwright";

const session = await multifactor.sessions.start({
  account: "acc_Q3mZ8vT1sB6n",
});

// Sets the session's cookie in the browser, then opens its address.
const browser = await chromium.launch();
const page = await browser.newPage();
await session.attach(page);

// Closing the browser ends the session; so does this:
await session.end();
```

`attach` takes a Playwright or Puppeteer page. Another browser tool sets the cookie `session.cookie` itself, or sends the header `session.header` with every request. A session is one visit, by one browser: if another browser opened it first, `attach` throws a `SessionClaimedError` that says which. It lasts an hour unless you ask for longer, and 24 hours at most.

## Webhooks

```ts
import { verifyWebhook } from "multifactor";

const event = await verifyWebhook({
  secret: process.env.MULTIFACTOR_WEBHOOK_SECRET!,
  headers: request.headers,
  body: await request.text(), // the body exactly as it arrived
});
```

A wrong signature, or one older than five minutes, throws a `WebhookVerificationError`.

## Watch a session

The live view, with the replay after, in your own page. `getToken` asks your server, which asks the API (`sessions.viewerTokens.create`):

```tsx
import { MultifactorViewer } from "multifactor/react";

<MultifactorViewer session="ses_8Kq2Lm4Np6Rs" getToken={getViewerToken} />;
```

Without React, `mountViewer(element, options)` from `multifactor/viewer` does the same, and `multifactor/viewer.global.js` is a script tag's `MultifactorViewer`.

## Every call

Every call of the API is a method, by resource: `services`, `portals`, `accounts`, `sessions`, `webhookEndpoints`, `webhookDeliveries`, `events`, and `usage`. Long lists come a page at a time; `for await` reads them all:

```ts
for await (const account of multifactor.accounts.list()) {
  console.log(account.id, account.status);
}
```

Every error is a `MultifactorError` with the API's `code`, its sentence, and its `docsUrl`.

## The command

Every call is also a command, and every answer is JSON:

```sh
npx multifactor services list --q amazon
npx multifactor sessions start --account acc_Q3mZ8vT1sB6n
npx multifactor --help
```

`npx multifactor init` opens your browser to choose an app, saves its key in `.env` (and adds `.env` to `.gitignore`), and installs the Multifactor skill for Claude Code, Cursor, or Codex, whichever your project uses.

## More

The docs: https://multifactor.com/docs. The command is `multifactor`, never `mf`.

MIT licence.
