// An API key: `mf_` + a 12-character id
// (a-z2-7) + `.` + the sent half + `.` + the kept half, each half 32 random
// bytes in base64url without padding. The SDK sends `mf_<id>.<sent half>`
// and nothing more: the kept half never leaves the developer's server, and a
// whole key is never sent.

const KEY_ID = "[a-z2-7]{12}";
const HALF = "[A-Za-z0-9_-]{43}";
const WHOLE_KEY = new RegExp(`^mf_(${KEY_ID})\\.(${HALF})\\.(${HALF})$`);
const SENT_PART = new RegExp(`^mf_(${KEY_ID})\\.(${HALF})$`);

export interface ApiKey {
  /** The key's short id, safe to show. */
  readonly id: string;
  /** What every call sends: `mf_<id>.<sent half>`. */
  readonly sent: string;
  /** The half that is never sent, which opens the app's secret. Absent when
   *  the SDK was given only the sent part. */
  readonly kept: string | undefined;
}

export class InvalidApiKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidApiKeyError";
  }
}

/** Reads a key as given. The message never repeats the key. */
export function parseApiKey(value: string): ApiKey {
  const key = value.trim();
  const whole = WHOLE_KEY.exec(key);
  if (whole) {
    const [, id, sent, kept] = whole as unknown as [
      string,
      string,
      string,
      string,
    ];
    return { id, sent: `mf_${id}.${sent}`, kept };
  }
  const part = SENT_PART.exec(key);
  if (part) {
    const [, id, sent] = part as unknown as [string, string, string];
    return { id, sent: `mf_${id}.${sent}`, kept: undefined };
  }
  throw new InvalidApiKeyError(
    "That is not a Multifactor API key. A key starts with mf_; copy it again from the console's API keys page."
  );
}
