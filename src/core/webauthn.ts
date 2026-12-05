import { base64UrlToBytes, bytesToBase64Url, randomBytes } from "./base64.ts";
import { config } from "./config.ts";

function isPlatformCredential(
  credential: Credential | null,
): credential is PublicKeyCredential {
  return credential instanceof PublicKeyCredential;
}

export async function biometricAvailable(): Promise<boolean> {
  try {
    if (!window.PublicKeyCredential) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/**
 * Registers a platform passkey. The credential is used as a local unlock gate:
 * the vault key stays on this device and is never sent to a server.
 */
export async function registerBiometric(userName: string): Promise<string> {
  if (!window.PublicKeyCredential) {
    throw new Error("passkeys are not available in this browser");
  }
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { id: config.rpID, name: "Mabed Wallet" },
      user: {
        id: randomBytes(16),
        name: userName,
        displayName: userName,
      },
      pubKeyCredParams: [{ alg: -7, type: "public-key" }],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "preferred",
        userVerification: "required",
      },
      timeout: 60_000,
      attestation: "none",
    },
  });
  if (!isPlatformCredential(credential)) {
    throw new Error("passkey registration was cancelled");
  }
  return bytesToBase64Url(new Uint8Array(credential.rawId));
}

/**
 * Requires a successful platform assertion with user verification. We do not
 * verify the signature in the browser: this is a local gate, not a server
 * login. The encrypted vault is the actual secret store.
 */
export async function assertBiometric(credentialId: string): Promise<void> {
  if (!window.PublicKeyCredential) {
    throw new Error("passkeys are not available in this browser");
  }
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      rpId: config.rpID,
      allowCredentials: [
        { id: base64UrlToBytes(credentialId), type: "public-key" },
      ],
      userVerification: "required",
      timeout: 60_000,
    },
  });
  if (!isPlatformCredential(credential)) {
    throw new Error("passkey assertion was cancelled");
  }
  const response = credential.response;
  if (!(response instanceof AuthenticatorAssertionResponse)) {
    throw new Error("unexpected passkey response");
  }
  const authData = new Uint8Array(response.authenticatorData);
  const flags = authData[32] ?? 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userVerified) {
    throw new Error("biometric verification was not confirmed");
  }
}
