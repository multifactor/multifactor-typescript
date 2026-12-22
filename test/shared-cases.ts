// Every case of the shared file (`packages/shared/lib/crypto/platform/
// cases.json`), run through the cryptography the SDK bundles.
// It names no test runner, so the same code runs in Node (jest), Workers
// (vitest on Cloudflare), Deno, Bun, and a browser (Playwright): each runtime
// gives it the file's JSON and reads back the cases that failed.

import {
  PlatformCryptoError,
  authorizationHeader,
  checkSessionCode,
  checkStartToken,
  fingerprint,
  formatApiKey,
  fromBase64Url,
  fromHex,
  grantWrapKey,
  lockAppSecret,
  lockShareKey,
  matchesFingerprint,
  newSessionLink,
  openAppSecret,
  openSessionLink,
  openShareKey,
  parallaxLinkKeys,
  parallaxVerifier,
  parseApiKey,
  portalHalves,
  readCredential,
  sentHalfFingerprint,
  sentPart,
  sessionCode,
  sessionCodeKey,
  sessionCodeMessage,
  shareLockKey,
  signWebhook,
  startBodyHash,
  startBodyText,
  startToken,
  startTokenFingerprint,
  toBase64Url,
  toHex,
  verifyWebhook,
  type StartBody,
} from "../../../packages/shared/lib/crypto/platform/index";

/* eslint-disable @typescript-eslint/no-explicit-any -- the cases are JSON. */
type Case = {
  name: string;
  input: Record<string, any>;
  steps?: Record<string, any>;
  result?: any;
  error?: string;
};

export type SharedCases = { cases: Record<string, Case[]> };

export interface CasesReport {
  /** How many cases ran. */
  ran: number;
  /** Each failed case, as `group: name: what differed`. */
  failed: string[];
}

const b64u = toBase64Url;
const bytes = (text: string): Uint8Array => fromBase64Url(text);

/** JSON with sorted keys, so two values compare by their content. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_, inner) =>
    inner !== null && typeof inner === "object" && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        )
      : inner
  );
}

/** A step's result, or the code of its refusal. */
async function outcome(run: () => Promise<unknown>): Promise<unknown> {
  try {
    return { result: await run() };
  } catch (error) {
    if (error instanceof PlatformCryptoError) return { error: error.code };
    throw error;
  }
}

const expected = (c: Case): unknown =>
  c.error === undefined ? { result: c.result } : { error: c.error };

/** Runs one group's case; returns what differed, or nothing. */
type Check = (c: Case, index: number) => Promise<string[]>;

function same(what: string, got: unknown, want: unknown): string[] {
  return canonical(got) === canonical(want)
    ? []
    : [`${what}: got ${canonical(got)}, want ${canonical(want)}`];
}

const checks: Record<string, Check> = {
  async api_key(c) {
    const { key_id, sent_half, kept_half } = c.input;
    const key = formatApiKey(key_id, sent_half, kept_half);
    return [
      ...same("key", key, c.steps!.key),
      ...same("length", key.length, c.steps!.length),
      ...same("sent part", sentPart(key), c.steps!.sent_part),
      ...same(
        "authorization",
        authorizationHeader(key),
        c.steps!.authorization
      ),
      ...same(
        "kept half never sent",
        authorizationHeader(key).includes(kept_half),
        false
      ),
      ...same("parsed", parseApiKey(key), {
        key,
        keyId: key_id,
        sent: sent_half,
        kept: kept_half,
      }),
      ...same(
        "fingerprint",
        await sentHalfFingerprint(sent_half),
        c.result.sent_half_fingerprint
      ),
    ];
  },
  async authorization(c) {
    const credential = readCredential(c.input.header);
    const got =
      credential === null
        ? { error: "unauthorized" }
        : credential.kind === "whole"
          ? { error: "key_sent_whole", result: { key_id: credential.keyId } }
          : {
              result: { key_id: credential.keyId, sent_half: credential.sent },
            };
    const want =
      c.error === undefined
        ? { result: c.result }
        : c.result === undefined
          ? { error: c.error }
          : { error: c.error, result: c.result };
    return same("credential", got, want);
  },
  async app_secret(c, index) {
    const { app_id, key_id, kept_half } = c.input;
    if (index === 0) {
      const locked = await lockAppSecret({
        appId: app_id,
        keyId: key_id,
        kept: kept_half,
        secret: bytes(c.input.secret),
        iv: bytes(c.input.iv),
      });
      const opened = await openAppSecret({
        appId: app_id,
        keyId: key_id,
        kept: kept_half,
        lock: c.result.lock,
      });
      return [
        ...same("lock", locked, c.result.lock),
        ...same("opened", b64u(opened), c.result.opened),
      ];
    }
    const got = await outcome(async () =>
      b64u(
        await openAppSecret({
          appId: app_id,
          keyId: key_id,
          kept: kept_half,
          lock: c.input.lock,
        })
      )
    );
    return same("open", got, expected(c));
  },
  async portal(c, index) {
    if (index === 0) {
      const { secret, n, grant_key, grant_link_id, iv } = c.input;
      const steps = c.steps!;
      const halves = await portalHalves(bytes(secret), n);
      const shareKey = await grantWrapKey(grant_key, grant_link_id);
      const locked = await lockShareKey({ ...halves, shareKey, iv: bytes(iv) });
      return [
        ...same("halves", halves, {
          pageHalf: steps.page_half,
          apiHalf: steps.api_half,
        }),
        ...same("share key", b64u(shareKey), steps.share_key),
        ...same(
          "share lock key",
          b64u(await shareLockKey(halves)),
          steps.share_lock_key
        ),
        ...same(
          "session code key",
          b64u(await sessionCodeKey(halves)),
          steps.session_code_key
        ),
        ...same("share lock", locked, c.result.share_lock),
        ...same(
          "opened",
          b64u(await openShareKey({ ...halves, lock: c.result.share_lock })),
          c.result.opened
        ),
      ];
    }
    const halves =
      c.input.secret === undefined
        ? { pageHalf: c.input.page_half, apiHalf: c.input.api_half }
        : await portalHalves(bytes(c.input.secret), c.input.n);
    const got = await outcome(async () =>
      b64u(await openShareKey({ ...halves, lock: c.input.share_lock }))
    );
    return same("open", got, expected(c));
  },
  async parallax_link(c) {
    const key = fromHex(c.input.key);
    const keys = await parallaxLinkKeys(key, c.input.link_id);
    return [
      ...same(
        "salt",
        c.steps!.salt,
        `parallax-session-sync/v1:link-salt:${c.input.link_id}`
      ),
      ...same("wrap", b64u(keys.wrap), c.steps!.wrap),
      ...same("auth", b64u(keys.auth), c.steps!.auth),
      ...same(
        "verifier",
        await parallaxVerifier(key, c.input.link_id),
        c.result.verifier
      ),
    ];
  },
  async session_link(c, index) {
    if (index === 0) {
      const { share_key, link_id, key, iv } = c.input;
      const link = await newSessionLink(bytes(share_key), {
        id: link_id,
        key: fromHex(key),
        iv: bytes(iv),
      });
      const keys = await parallaxLinkKeys(fromHex(key), link_id);
      return [
        ...same("link", link, c.result),
        ...same("link wrap", b64u(keys.wrap), c.steps!.link_wrap),
        ...same("link auth", b64u(keys.auth), c.steps!.link_auth),
        ...same("opened", b64u(await openSessionLink(link)), share_key),
      ];
    }
    const got = await outcome(async () =>
      b64u(
        await openSessionLink({
          id: c.input.link_id,
          key: c.input.key,
          wrapped: c.input.wrapped,
        })
      )
    );
    return same("open", got, expected(c));
  },
  async session_code(c, index) {
    const body: StartBody = { link: c.input.link, mode: c.input.mode };
    const codeKey = bytes(c.input.code_key);
    if (index === 0) {
      const { account, at, nonce } = c.input;
      const code = await sessionCode({ codeKey, account, body, at, nonce });
      return [
        ...same("body text", startBodyText(body), c.steps!.body_text),
        ...same("body hash", await startBodyHash(body), c.steps!.body_hash),
        ...same(
          "message",
          await sessionCodeMessage({ account, body, at, nonce }),
          c.steps!.message
        ),
        ...same("code", code, c.result),
        ...same(
          "checks",
          await checkSessionCode({ codeKey, account, body, code }),
          true
        ),
      ];
    }
    const passes = await checkSessionCode({
      codeKey,
      account: c.input.account,
      body,
      code: { at: c.input.at, nonce: c.input.nonce, mac: c.input.mac },
    });
    return same("check", passes ? { result: true } : { error: "mismatch" }, {
      error: c.error,
    });
  },
  async start_token(c) {
    if (c.input.current_version === undefined && c.result) {
      const token = await startToken(bytes(c.input.secret), c.input.app_id);
      return [
        ...same("token", token, c.result.start_token),
        ...same(
          "fingerprint",
          await startTokenFingerprint(token),
          c.result.fingerprint
        ),
      ];
    }
    const token =
      c.input.start_token ??
      (await startToken(bytes(c.input.secret), c.input.app_id));
    const got = await outcome(async () => {
      await checkStartToken({
        currentVersion: c.input.current_version ?? 2,
        currentFingerprint: c.input.current_fingerprint,
        secretVersion: c.input.secret_version ?? 2,
        startToken: token,
      });
      return { accepted: true };
    });
    return same("check", got, expected(c));
  },
  async envelope(c) {
    const { app_id, key_id, kept_half, lock } = c.input;
    const got = await outcome(async () =>
      b64u(
        await openAppSecret({
          appId: app_id,
          keyId: key_id,
          kept: kept_half,
          lock,
        })
      )
    );
    return same("open", got, expected(c));
  },
  async confirm(c) {
    const value = c.input.app_value ?? c.input.receipt;
    const print = c.input.app_value_fingerprint ?? c.input.receipt_fingerprint;
    if (print !== undefined) {
      const got = (await matchesFingerprint(value, print))
        ? { result: { confirmed: true } }
        : { error: "mismatch" };
      return same("confirm", got, expected(c));
    }
    const got = await outcome(() => fingerprint(value));
    if (c.error !== undefined)
      return same("fingerprint", got, { error: c.error });
    return same("fingerprint", got, {
      result: c.result.app_value_fingerprint ?? c.result.receipt_fingerprint,
    });
  },
  async webhook(c) {
    if (c.input.secret !== undefined) {
      const { secret, id, timestamp, body } = c.input;
      return [
        ...same("signed", c.steps!.signed, `${id}.${timestamp}.${body}`),
        ...same(
          "signature",
          await signWebhook({ secret, id, timestamp, body }),
          c.result.signature
        ),
      ];
    }
    const got = await outcome(async () => {
      await verifyWebhook({
        secrets: c.input.secrets,
        id: c.input.id,
        timestamp: String(c.input.timestamp),
        signature: c.input.signature,
        body: c.input.body,
        now: c.input.now,
      });
      return { verified: true };
    });
    return same("verify", got, expected(c));
  },
  async encoding(c) {
    const got = await outcome(async () => toHex(fromBase64Url(c.input.text)));
    return same("decode", got, expected(c));
  },
};

/** Runs every case of the file. A group the SDK has no check for fails, so a
 *  case the file gains is never skipped. */
export async function runSharedCases(file: SharedCases): Promise<CasesReport> {
  const report: CasesReport = { ran: 0, failed: [] };
  for (const [group, cases] of Object.entries(file.cases)) {
    const check = checks[group];
    if (check === undefined) {
      report.failed.push(`${group}: the SDK has no check for this group`);
      continue;
    }
    for (const [index, c] of cases.entries()) {
      report.ran++;
      try {
        for (const problem of await check(c, index))
          report.failed.push(`${group}: ${c.name}: ${problem}`);
      } catch (error) {
        report.failed.push(
          `${group}: ${c.name}: threw ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
  }
  return report;
}
