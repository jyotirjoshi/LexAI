/**
 * AES-256-GCM field-level and document encryption
 * Uses Web Crypto API (available in Node.js 16+ and all modern browsers)
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

async function getEncryptionKey(secret: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.digest('SHA-256', textEncoder.encode(secret));
  return crypto.subtle.importKey('raw', keyMaterial, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function resolveSecret(): string {
  return process.env.FIELD_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET || 'lexai-development-secret';
}

/** Encrypt a string field using AES-256-GCM */
export async function encryptField(plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await getEncryptionKey(resolveSecret());
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    textEncoder.encode(plaintext)
  );

  const ivPart = Buffer.from(iv).toString('base64');
  const cipherPart = Buffer.from(new Uint8Array(encrypted)).toString('base64');
  return `${ivPart}:${cipherPart}`;
}

/** Decrypt a field encrypted by encryptField */
export async function decryptField(ciphertext: string): Promise<string> {
  const [ivPart, cipherPart] = ciphertext.split(':');
  if (!ivPart || !cipherPart) {
    throw new Error('Invalid ciphertext format');
  }

  const key = await getEncryptionKey(resolveSecret());
  const iv = Uint8Array.from(Buffer.from(ivPart, 'base64'));
  const data = Uint8Array.from(Buffer.from(cipherPart, 'base64'));
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return textDecoder.decode(decrypted);
}

/** Encrypt sensitive document content for at-rest storage */
export async function encryptSensitiveDocument(content: string): Promise<string> {
  return encryptField(content);
}

/** Decrypt document content encrypted by encryptSensitiveDocument */
export async function decryptSensitiveDocument(ciphertext: string): Promise<string> {
  return decryptField(ciphertext);
}

/** Encrypt a communication message body for portal storage */
export async function encryptCommunicationBody(body: string): Promise<string> {
  return encryptField(body);
}

/** Decrypt a communication message body */
export async function decryptCommunicationBody(ciphertext: string): Promise<string> {
  try {
    return await decryptField(ciphertext);
  } catch {
    // If decryption fails (e.g., plaintext stored), return as-is
    return ciphertext;
  }
}

/**
 * Compute a SHA-256 hash for audit chain linking.
 * @param data - The data object to hash
 * @param previousHash - The previous chain hash
 */
export function hashForAuditChain(data: Record<string, unknown>, previousHash: string): string {
  const { createHash } = require('crypto') as typeof import('crypto');
  const content = JSON.stringify({ ...data, previousHash });
  return createHash('sha256').update(content).digest('hex');
}

/**
 * Generate MFA backup codes.
 * Returns an array of human-readable codes (uppercase, grouped).
 */
export function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(5));
    const code = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    // Format as XXXXX-XXXXX
    codes.push(`${code.slice(0, 5)}-${code.slice(5)}`);
  }
  return codes;
}

/**
 * Hash a backup code for safe storage (one-way).
 */
export async function hashBackupCode(code: string): Promise<string> {
  const normalized = code.replace(/-/g, '').toUpperCase();
  const hash = await crypto.subtle.digest('SHA-256', textEncoder.encode(normalized + resolveSecret()));
  return Buffer.from(hash).toString('hex');
}

/**
 * Verify a backup code against its stored hash.
 */
export async function verifyBackupCode(inputCode: string, storedHash: string): Promise<boolean> {
  const inputHash = await hashBackupCode(inputCode);
  return inputHash === storedHash;
}
