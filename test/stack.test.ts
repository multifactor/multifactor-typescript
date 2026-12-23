/**
 * @jest-environment node
 */
// The SDK against the real API on the SDKs' test stack (sdks/test-stack.mjs),
// as the other seven SDKs test theirs: a session started from the SDK alone
// on the stack's connected account, and a webhook from the API's real sender,
// checked with the SDK's one call. No double of our own code: every request
// reaches the API Worker, its database, and Parallax's double.
//
// Each test runs where the stack offers what it needs (CI's TypeScript SDK
// job starts the stack first). Elsewhere it skips, its title saying what was
// missing, unless MULTIFACTOR_TEST_NO_SKIPS is set (scripts/github/
// sdk-no-skips.ts, for a run that ships): then it fails, as the other SDKs'
// tests do.
import {
  Multifactor,
  MultifactorError,
  SESSION_COOKIE,
  SESSION_HEADER,
  verifyWebhook,
  WebhookVerificationError,
} from "../src";

const API_URL = process.env.MULTIFACTOR_TEST_API_URL;
const API_KEY = process.env.MULTIFACTOR_TEST_API_KEY;
const ACCOUNT = process.env.MULTIFACTOR_TEST_ACCOUNT;
const WEBHOOK_URL = process.env.MULTIFACTOR_TEST_WEBHOOK_URL;
const WEBHOOK_INBOX = process.env.MULTIFACTOR_TEST_WEBHOOK_INBOX;
const LIMITED_URL = process.env.MULTIFACTOR_TEST_LIMITED_URL;

/** The SDK, and every request it sent, as our API received it. */
function recordedClient() {
  const sent: { authorization: string; text: string }[] = [];
  const multifactor = new Multifactor({
    apiKey: API_KEY,
    baseUrl: API_URL,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      sent.push({
        authorization: request.headers.get("authorization") ?? "",
        text: `${request.url}\n${[...request.headers].join("\n")}\n${await request.clone().text()}`,
      });
      return fetch(request);
    },
  });
  return { multifactor, sent };
}

/** Only the key's sent part ever left: never its kept half. */
function onlyTheSentPart(sent: { authorization: string; text: string }[]) {
  const [prefixAndId, sentHalf, keptHalf] = API_KEY!.split(".");
  expect(sent.length).toBeGreaterThan(0);
  for (const request of sent) {
    expect(request.authorization).toBe(`Bearer ${prefixAndId}.${sentHalf}`);
    expect(request.text).not.toContain(keptHalf);
  }
}

/** A test that needs these stack values: skipped, saying which are missing,
 *  or under MULTIFACTOR_TEST_NO_SKIPS run, to fail on them. */
function needs(names: string[]) {
  const missing = names.filter(name => !process.env[name]);
  return (title: string, body: () => Promise<void>, timeout: number) => {
    if (missing.length === 0) return it(title, body, timeout);
    const reason = `the test stack gives no ${missing.join(", ")}`;
    if (!process.env.MULTIFACTOR_TEST_NO_SKIPS)
      return it.skip(`${title} (skipped: ${reason})`, body, timeout);
    return it(title, () => {
      throw new Error(
        `${reason}: MULTIFACTOR_TEST_NO_SKIPS is set, so every test runs`
      );
    });
  };
}

const STACK = ["MULTIFACTOR_TEST_API_URL", "MULTIFACTOR_TEST_API_KEY"];

needs([...STACK, "MULTIFACTOR_TEST_LIMITED_URL"])(
  "a call that Cloudflare refuses for its IP address is rate_limited too",
  async () => {
    const multifactor = new Multifactor({
      apiKey: API_KEY,
      baseUrl: LIMITED_URL,
      maxRetries: 0,
    });
    const error: unknown = await multifactor.services.list().then(
      () => undefined,
      (refusal: unknown) => refusal
    );
    expect(error).toBeInstanceOf(MultifactorError);
    expect(error).toMatchObject({
      status: 429,
      code: "rate_limited",
      docsUrl: "https://multifactor.com/docs/api/errors#rate_limited",
      retryAfter: 60,
    });
  },
  60_000
);

needs([...STACK, "MULTIFACTOR_TEST_ACCOUNT"])(
  "a session starts from the SDK alone, and its key never reaches our API",
  async () => {
    const { multifactor, sent } = recordedClient();
    const session = await multifactor.sessions.start({ account: ACCOUNT! });
    expect(session.id).toMatch(/^ses_/);
    expect(session.key).toMatch(/^[0-9a-f]{64}$/);
    expect(session.host).not.toBe("");
    expect(session.cookie).toEqual({
      name: SESSION_COOKIE,
      value: session.key,
      host: session.host,
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    });
    expect(session.header).toEqual({
      name: SESSION_HEADER,
      value: session.key,
    });
    expect(JSON.stringify(session)).not.toContain(session.key);
    for (const request of sent) expect(request.text).not.toContain(session.key);

    const ended = await session.end();
    expect(ended.status).toBe("ended");
    onlyTheSentPart(sent);
  },
  60_000
);

needs([
  ...STACK,
  "MULTIFACTOR_TEST_WEBHOOK_URL",
  "MULTIFACTOR_TEST_WEBHOOK_INBOX",
])(
  "a webhook from the real sender is accepted, and refused once old",
  async () => {
    const { multifactor } = recordedClient();
    const endpoint = await multifactor.webhookEndpoints.create({
      url: WEBHOOK_URL!,
    });
    try {
      const delivery = await multifactor.webhookEndpoints.test(endpoint.id);
      type Received = { headers: Record<string, string>; body: string };
      let found: Received | undefined;
      for (let i = 0; i < 60 && !found; i++) {
        const items = (await (
          await fetch(WEBHOOK_INBOX!)
        ).json()) as Received[];
        found = items.find(item => item.body.includes(delivery.event));
        if (!found) await new Promise(resolve => setTimeout(resolve, 1000));
      }
      if (!found) throw new Error("the stack's sender delivered nothing");

      const at = Number(found.headers["webhook-timestamp"]);
      const event = await verifyWebhook({
        secret: endpoint.secret,
        headers: found.headers,
        body: found.body,
        now: at + 1,
      });
      expect(event.id).toBe(delivery.event);
      await expect(
        verifyWebhook({
          secret: endpoint.secret,
          headers: found.headers,
          body: found.body,
          now: at + 301,
        })
      ).rejects.toEqual(
        expect.objectContaining({
          constructor: WebhookVerificationError,
          code: "too_old",
        })
      );
    } finally {
      await multifactor.webhookEndpoints.delete(endpoint.id);
    }
  },
  90_000
);
