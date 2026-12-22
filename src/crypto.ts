// The SDK's cryptography is our shared module, bundled into the package and
// not a second copy: WebCrypto only, symmetric only.
// This file is the one place the SDK imports it, and it names only what
// the SDK uses, so the test that no file imports a public-key function reads
// one list.

export {
  PlatformCryptoError,
  newSessionLink,
  openAppSecret,
  openShareKey,
  newPortalSalt,
  portalHalves,
  sessionCode,
  sessionCodeKey,
  startToken,
  verifyWebhook,
  type Envelope,
  type Halves,
  type SessionCode,
  type SessionLink,
  type SessionMode,
} from "../../../packages/shared/lib/crypto/platform/index";
