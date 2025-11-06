import * as crypto from 'crypto';

/**
 * Encryption Helper for Sensitive Data
 * Uses AES-256-GCM for symmetric encryption
 * Requires ENCRYPTION_KEY environment variable (32 bytes base64)
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bits recommended for GCM

/**
 * Get encryption key from environment
 * Key should be 32 bytes (256 bits) base64 encoded
 */
function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  
  if (!key) {
    throw new Error('ENCRYPTION_KEY environment variable not set');
  }
  
  try {
    const keyBuffer = Buffer.from(key, 'base64');
    
    if (keyBuffer.length !== 32) {
      throw new Error('ENCRYPTION_KEY must be 32 bytes (256 bits)');
    }
    
    return keyBuffer;
  } catch (error) {
    throw new Error(`Invalid ENCRYPTION_KEY format: ${(error as Error).message}`);
  }
}

/**
 * Generate a new encryption key (for setup)
 * Returns base64 encoded 32-byte key
 */
export function generateEncryptionKey(): string {
  return crypto.randomBytes(32).toString('base64');
}

/**
 * Encrypt sensitive data
 * @param plaintext - Data to encrypt
 * @returns Encrypted data in format: iv:authTag:ciphertext (all base64)
 */
export function encrypt(plaintext: string): string {
  if (!plaintext) {
    throw new Error('Cannot encrypt empty string');
  }
  
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    
    const authTag = cipher.getAuthTag();
    
    // Format: iv:authTag:ciphertext
    return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
  } catch (error) {
    throw new Error(`Encryption failed: ${(error as Error).message}`);
  }
}

/**
 * Decrypt sensitive data
 * @param ciphertext - Encrypted data in format: iv:authTag:ciphertext
 * @returns Decrypted plaintext
 */
export function decrypt(ciphertext: string): string {
  if (!ciphertext) {
    throw new Error('Cannot decrypt empty string');
  }
  
  try {
    const key = getEncryptionKey();
    const parts = ciphertext.split(':');
    
    if (parts.length !== 3) {
      throw new Error('Invalid ciphertext format');
    }
    
    const iv = Buffer.from(parts[0], 'base64');
    const authTag = Buffer.from(parts[1], 'base64');
    const encrypted = parts[2];
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    throw new Error(`Decryption failed: ${(error as Error).message}`);
  }
}

/**
 * Check if a string is encrypted (has correct format)
 */
export function isEncrypted(value: string): boolean {
  if (!value) return false;
  const parts = value.split(':');
  return parts.length === 3;
}

/**
 * Scrub sensitive data from objects for logging
 * Replaces sensitive fields with [REDACTED]
 */
export function scrubSecrets(obj: any, sensitiveFields: string[] = ['apiKey', 'apiSecret', 'password', 'token', 'secret']): any {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }
  
  const scrubbed = Array.isArray(obj) ? [] : {};
  
  for (const key in obj) {
    if (sensitiveFields.some(field => key.toLowerCase().includes(field.toLowerCase()))) {
      (scrubbed as any)[key] = '[REDACTED]';
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      (scrubbed as any)[key] = scrubSecrets(obj[key], sensitiveFields);
    } else {
      (scrubbed as any)[key] = obj[key];
    }
  }
  
  return scrubbed;
}

/**
 * Encrypt if not already encrypted
 */
export function encryptIfNeeded(value: string): string {
  if (!value) return value;
  if (isEncrypted(value)) return value;
  return encrypt(value);
}

/**
 * Decrypt if encrypted, otherwise return as-is
 */
export function decryptIfNeeded(value: string): string {
  if (!value) return value;
  if (!isEncrypted(value)) return value;
  return decrypt(value);
}
