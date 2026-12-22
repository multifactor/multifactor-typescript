/**
 * @jest-environment node
 */
// Checking a webhook in one call, against
// Standard Webhooks' published test vector (outside data) and the shared cases.
// The same check against the API's real sender runs in stack.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { verifyWebhook, WebhookVerificationError } from "../src/webhooks";

// Standard Webhooks' example (its specification and every reference library).
const VECTOR = {
  secret: "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw",
  id: "msg_p5jXN8AQM9LWM0D4loKWxJek",
  timestamp: 1614265330,
  body: '{"test": 2432232314}',
  signature: "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=",
};

const headers = (overrides: Record<string, string> = {}) => ({
  "webhook-id": VECTOR.id,
  "webhook-timestamp": String(VECTOR.timestamp),
  "webhook-signature": VECTOR.signature,
  ...overrides,
});

const refusal = async (input: Parameters<typeof verifyWebhook>[0]) => {
  try {
    await verifyWebhook(input);
    return "accepted";
  } catch (error) {
    if (error instanceof WebhookVerificationError) return error.code;
    throw error;
  }
};

describe("Standard Webhooks' test vector", () => {
  it("is accepted, and its event given back", async () => {
    const event = await verifyWebhook({
      secret: VECTOR.secret,
      headers: headers(),
      body: VECTOR.body,
      now: VECTOR.timestamp + 10,
    });
    expect(event).toEqual({ test: 2432232314 });
  });

  it("takes the headers as a Headers, a body as bytes, and a header's name in any case", async () => {
    const event = await verifyWebhook({
      secret: VECTOR.secret,
      headers: new Headers({
        "Webhook-Id": VECTOR.id,
        "Webhook-Timestamp": String(VECTOR.timestamp),
        "Webhook-Signature": VECTOR.signature,
      }),
      body: new TextEncoder().encode(VECTOR.body),
      now: VECTOR.timestamp,
    });
    expect(event).toEqual({ test: 2432232314 });
  });

  it("refuses one more than five minutes old, and one from more than five minutes ahead", async () => {
    const input = {
      secret: VECTOR.secret,
      headers: headers(),
      body: VECTOR.body,
    };
    expect(await refusal({ ...input, now: VECTOR.timestamp + 300 })).toBe(
      "accepted"
    );
    expect(await refusal({ ...input, now: VECTOR.timestamp + 301 })).toBe(
      "too_old"
    );
    expect(await refusal({ ...input, now: VECTOR.timestamp - 301 })).toBe(
      "too_old"
    );
  });

  it("refuses a changed byte, another secret, and a missing header", async () => {
    const now = VECTOR.timestamp;
    expect(
      await refusal({
        secret: VECTOR.secret,
        headers: headers(),
        body: VECTOR.body.replace("2432", "2433"),
        now,
      })
    ).toBe("mismatch");
    expect(
      await refusal({
        secret: "whsec_" + Buffer.alloc(24, 7).toString("base64"),
        headers: headers(),
        body: VECTOR.body,
        now,
      })
    ).toBe("mismatch");
    const { "webhook-signature": _, ...unsigned } = headers();
    expect(
      await refusal({
        secret: VECTOR.secret,
        headers: unsigned,
        body: VECTOR.body,
        now,
      })
    ).toBe("malformed");
  });

  it("after a roll, takes either secret", async () => {
    const other = "whsec_" + Buffer.alloc(32, 9).toString("base64");
    expect(
      await refusal({
        secret: [other, VECTOR.secret],
        headers: headers(),
        body: VECTOR.body,
        now: VECTOR.timestamp,
      })
    ).toBe("accepted");
  });
});

it("passes the shared webhook cases through the one call", async () => {
  const file = JSON.parse(
    readFileSync(
      join(
        __dirname,
        "../../../packages/shared/lib/crypto/platform/cases.json"
      ),
      "utf8"
    )
  ) as {
    cases: {
      webhook: {
        name: string;
        input: {
          secrets: string | string[];
          id: string;
          timestamp: number;
          signature?: string;
          body: string;
          now: number;
        };
        result?: unknown;
        error?: string;
      }[];
    };
  };
  const checks = file.cases.webhook.filter(
    c => c.input.signature !== undefined
  );
  expect(checks.length).toBeGreaterThan(0);
  for (const c of checks) {
    const got = await refusal({
      secret: c.input.secrets,
      headers: {
        "webhook-id": c.input.id,
        "webhook-timestamp": String(c.input.timestamp),
        "webhook-signature": c.input.signature,
      },
      body: c.input.body,
      now: c.input.now,
    });
    expect([c.name, got]).toEqual([c.name, c.error ?? "accepted"]);
  }
});
