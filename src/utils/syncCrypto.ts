/**
 * End-to-end encryption & key derivation utilities for LexiParcours
 * Secret-Key + QR Code Cloud Sync.
 *
 * Key format: LEXI-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX (24 base-32 chars = 120 bits entropy)
 * QR payload: lexiparcours://sync?key=LEXI-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
 */

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RAW_KEY_LENGTH = 24;
const KEY_GROUP_SIZE = 4;

export interface DerivedVaultCredentials {
  normalizedKey: string;
  vaultId: string;
  writeProof: string;
  aesKey: CryptoKey;
}

export interface EncryptedBlob {
  iv: string;
  ciphertext: string;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates a cryptographically strong 120-bit secret sync key formatted as:
 * LEXI-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
 */
export function generateSecretSyncKey(): string {
  const randomBytes = new Uint8Array(RAW_KEY_LENGTH);
  crypto.getRandomValues(randomBytes);
  let raw = '';
  for (let i = 0; i < RAW_KEY_LENGTH; i++) {
    raw += KEY_ALPHABET[randomBytes[i] % KEY_ALPHABET.length];
  }
  return formatRawSyncKey(raw);
}

function formatRawSyncKey(raw24: string): string {
  const groups: string[] = [];
  for (let i = 0; i < raw24.length; i += KEY_GROUP_SIZE) {
    groups.push(raw24.slice(i, i + KEY_GROUP_SIZE));
  }
  return `LEXI-${groups.join('-')}`;
}

/**
 * Parses and normalizes either a full QR URI (`lexiparcours://sync?key=...`),
 * a formatted key (`LEXI-XXXX-...`), or raw alphanumeric characters.
 * Returns null if the input is not a valid 24-character LexiParcours sync key.
 */
export function parseSecretSyncKey(input: string): string | null {
  if (!input || typeof input !== 'string') return null;
  let candidate = input.trim();

  // Extract `key` query param if scanned from a URI / QR code
  if (candidate.toLowerCase().includes('key=')) {
    try {
      const urlObj = new URL(candidate);
      const qKey = urlObj.searchParams.get('key');
      if (qKey) candidate = qKey.trim();
    } catch {
      const match = candidate.match(/[?&]key=([^&\s]+)/i);
      if (match?.[1]) {
        try {
          candidate = decodeURIComponent(match[1]).trim();
        } catch {
          candidate = match[1].trim();
        }
      }
    }
  }

  let cleaned = candidate.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.startsWith('LEXI')) {
    cleaned = cleaned.slice(4);
  }

  if (cleaned.length !== RAW_KEY_LENGTH) {
    return null;
  }

  // Validate every character belongs to our unambiguous alphabet
  for (let i = 0; i < cleaned.length; i++) {
    if (!KEY_ALPHABET.includes(cleaned[i])) {
      return null;
    }
  }

  return formatRawSyncKey(cleaned);
}

export function buildSyncQrPayload(normalizedKey: string): string {
  return `lexiparcours://sync?key=${encodeURIComponent(normalizedKey)}`;
}

export function maskSecretSyncKey(normalizedKey: string): string {
  const parts = normalizedKey.split('-');
  if (parts.length < 3) return 'LEXI-••••';
  return `${parts[0]}-••••-${parts[parts.length - 1]}`;
}

async function sha256Bytes(message: string): Promise<Uint8Array> {
  const encoded = new TextEncoder().encode(message);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return new Uint8Array(digest);
}

export async function deriveVaultCredentials(
  secretKey: string,
): Promise<DerivedVaultCredentials> {
  const normalizedKey = parseSecretSyncKey(secretKey);
  if (!normalizedKey) {
    throw new Error('Clé de synchronisation invalide.');
  }

  const [vaultIdBytes, writeProofBytes, aesKeyBytes] = await Promise.all([
    sha256Bytes(`lexiparcours:vault-id:v1:${normalizedKey}`),
    sha256Bytes(`lexiparcours:write-proof:v1:${normalizedKey}`),
    sha256Bytes(`lexiparcours:aes-key:v1:${normalizedKey}`),
  ]);

  const aesKey = await crypto.subtle.importKey(
    'raw',
    aesKeyBytes.buffer as ArrayBuffer,
    {name: 'AES-GCM'},
    false,
    ['encrypt', 'decrypt'],
  );

  return {
    normalizedKey,
    vaultId: bytesToHex(vaultIdBytes),
    writeProof: bytesToHex(writeProofBytes),
    aesKey,
  };
}

export async function encryptJsonPayload(
  aesKey: CryptoKey,
  payload: unknown,
): Promise<EncryptedBlob> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await crypto.subtle.encrypt(
    {name: 'AES-GCM', iv: iv.buffer as ArrayBuffer},
    aesKey,
    plaintext,
  );
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export async function decryptJsonPayload<T>(
  aesKey: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string,
): Promise<T> {
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);
  const decrypted = await crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: iv.buffer as ArrayBuffer},
    aesKey,
    ciphertext.buffer as ArrayBuffer,
  );
  const json = new TextDecoder().decode(decrypted);
  return JSON.parse(json) as T;
}
