// The app's secret. Our API hands each key its
// locked copy of every version of the app's secret; the SDK opens a version
// with the key's kept half, which never leaves this process. The secret is
// kept in memory only, for as long as the client lives.

import type { ApiClient } from "./core/client";
import { openAppSecret, PlatformCryptoError } from "./crypto";
import type { SecretLocks } from "./generated/models";

export interface OpenedSecret {
  appId: string;
  version: number;
  secret: Uint8Array;
}

export class AppSecrets {
  readonly #client: ApiClient;
  readonly #fetchLocks: () => Promise<SecretLocks>;
  #locks: Promise<SecretLocks> | undefined;
  readonly #opened = new Map<number, Promise<Uint8Array>>();

  constructor(client: ApiClient, fetchLocks: () => Promise<SecretLocks>) {
    this.#client = client;
    this.#fetchLocks = fetchLocks;
  }

  #read(): Promise<SecretLocks> {
    this.#locks ??= this.#fetchLocks().catch((error: unknown) => {
      this.#locks = undefined;
      throw error;
    });
    return this.#locks;
  }

  /** Read the locks again: after the app's secret was replaced. */
  forget(): void {
    this.#locks = undefined;
    this.#opened.clear();
  }

  /** The app's current secret. */
  async current(): Promise<OpenedSecret> {
    const locks = await this.#read();
    return {
      appId: locks.app,
      version: locks.secret_version,
      secret: await this.version(locks.secret_version),
    };
  }

  /** One version of the app's secret: the one a share's halves came from. */
  async version(version: number): Promise<Uint8Array> {
    let opened = this.#opened.get(version);
    if (opened === undefined) {
      opened = this.#open(version);
      this.#opened.set(version, opened);
      opened.catch(() => this.#opened.delete(version));
    }
    return opened;
  }

  async #open(version: number): Promise<Uint8Array> {
    const kept = this.#client.apiKey.kept;
    if (kept === undefined) {
      throw new Error(
        "This call needs the whole API key, with its kept half: the SDK uses that half to open the app's secret, and never sends it."
      );
    }
    let locks = await this.#read();
    let entry = locks.locks.find(lock => lock.version === version);
    if (entry === undefined) {
      // A version made since the locks were read: read them once more.
      this.#locks = undefined;
      locks = await this.#read();
      entry = locks.locks.find(lock => lock.version === version);
    }
    if (entry === undefined) {
      throw new PlatformCryptoError(
        "malformed",
        `This key holds no lock for version ${version} of the app's secret.`
      );
    }
    return openAppSecret({
      appId: locks.app,
      keyId: locks.key,
      kept,
      lock: entry.lock,
    });
  }
}
