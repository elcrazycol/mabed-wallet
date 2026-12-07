import { base64ToBytes, bytesToBase64, randomBytes } from "./base64.ts";

const DB_NAME = "mabed-wallet-v1";
const DB_VERSION = 1;
const VAULT_STORE = "vault";
const SECRET_STORE = "secrets";
const CURRENT_KEY = "current";
const DEVICE_SECRET_KEY = "device-secret";

export interface VaultRecord {
  version: 1;
  address: string;
  /** Address to sign as when it differs from the mnemonic's derived address. */
  signingAddress?: string;
  displayName?: string;
  credentialId: string;
  ciphertext: string;
  iv: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecoveryFile {
  format: "mabed-wallet-recovery";
  version: 1;
  address: string;
  createdAt: string;
  kdf: {
    name: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    salt: string;
  };
  cipher: {
    name: "AES-GCM";
    iv: string;
    ciphertext: string;
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VAULT_STORE)) db.createObjectStore(VAULT_STORE);
      if (!db.objectStoreNames.contains(SECRET_STORE)) db.createObjectStore(SECRET_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexeddb open failed"));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("indexeddb request failed"));
  });
}

async function readStore<T>(store: string, key: string): Promise<T | undefined> {
  const db = await openDB();
  try {
    const tx = db.transaction(store, "readonly");
    return await requestToPromise(tx.objectStore(store).get(key));
  } finally {
    db.close();
  }
}

async function writeStore(store: string, key: string, value: unknown): Promise<void> {
  const db = await openDB();
  try {
    const tx = db.transaction(store, "readwrite");
    await requestToPromise(tx.objectStore(store).put(value, key));
  } finally {
    db.close();
  }
}

async function deleteStore(store: string, key: string): Promise<void> {
  const db = await openDB();
  try {
    const tx = db.transaction(store, "readwrite");
    await requestToPromise(tx.objectStore(store).delete(key));
  } finally {
    db.close();
  }
}

async function deviceSecret(): Promise<Uint8Array> {
  const existing = await readStore<string>(SECRET_STORE, DEVICE_SECRET_KEY);
  if (existing) return base64ToBytes(existing);
  const secret = randomBytes(32);
  await writeStore(SECRET_STORE, DEVICE_SECRET_KEY, bytesToBase64(secret));
  return secret;
}

async function aesKey(secret: Uint8Array): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest("SHA-256", secret as BufferSource);
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function loadVault(): Promise<VaultRecord | undefined> {
  return readStore<VaultRecord>(VAULT_STORE, CURRENT_KEY);
}

export async function saveVault(record: VaultRecord): Promise<void> {
  await writeStore(VAULT_STORE, CURRENT_KEY, record);
}

export async function clearVault(): Promise<void> {
  await deleteStore(VAULT_STORE, CURRENT_KEY);
  await deleteStore(SECRET_STORE, DEVICE_SECRET_KEY);
}

export async function hasDeviceSecret(): Promise<boolean> {
  return Boolean(await readStore<string>(SECRET_STORE, DEVICE_SECRET_KEY));
}

export async function sealVault(
  mnemonic: string,
  address: string,
  credentialId: string,
  displayName?: string,
  signingAddress?: string,
): Promise<VaultRecord> {
  const secret = await deviceSecret();
  const key = await aesKey(secret);
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(mnemonic) as BufferSource,
  );
  const now = new Date().toISOString();
  const record: VaultRecord = {
    version: 1,
    address,
    signingAddress,
    displayName,
    credentialId,
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    iv: bytesToBase64(iv),
    createdAt: now,
    updatedAt: now,
  };
  await saveVault(record);
  return record;
}

export async function openVault(record: VaultRecord): Promise<string> {
  const secret = await readStore<string>(SECRET_STORE, DEVICE_SECRET_KEY);
  if (!secret) {
    throw new Error("missing device secret");
  }
  const key = await aesKey(base64ToBytes(secret));
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(record.iv) },
    key,
    base64ToBytes(record.ciphertext),
  );
  return new TextDecoder().decode(plaintext);
}

export async function updateVaultMetadata(
  patch: Partial<Pick<VaultRecord, "displayName">>,
): Promise<VaultRecord | undefined> {
  const current = await loadVault();
  if (!current) return undefined;
  const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
  await saveVault(next);
  return next;
}

// ---------------------------------------------------------------------------
// encrypted recovery file
// ---------------------------------------------------------------------------

const PBKDF2_ITERATIONS = 600_000;

async function passphraseKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase) as BufferSource,
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function makeRecoveryFile(
  mnemonic: string,
  address: string,
  passphrase: string,
): Promise<RecoveryFile> {
  if (passphrase.trim().length < 8) {
    throw new Error("recovery passphrase must be at least 8 characters");
  }
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await passphraseKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(mnemonic) as BufferSource,
  );
  return {
    format: "mabed-wallet-recovery",
    version: 1,
    address,
    createdAt: new Date().toISOString(),
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
    },
    cipher: {
      name: "AES-GCM",
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
    },
  };
}

export async function readRecoveryFile(
  file: RecoveryFile,
  passphrase: string,
): Promise<string> {
  if (file.format !== "mabed-wallet-recovery" || file.version !== 1) {
    throw new Error("unsupported recovery file");
  }
  if (file.kdf.name !== "PBKDF2" || file.cipher.name !== "AES-GCM") {
    throw new Error("unsupported recovery encryption");
  }
  const key = await passphraseKey(passphrase, base64ToBytes(file.kdf.salt));
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(file.cipher.iv) },
    key,
    base64ToBytes(file.cipher.ciphertext),
  );
  return new TextDecoder().decode(plaintext);
}

export function downloadRecoveryFile(file: RecoveryFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mabed-wallet-${file.address.slice(0, 10)}.recovery.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
