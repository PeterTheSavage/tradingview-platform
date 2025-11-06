/**
 * Generate a new encryption key (for setup)
 * Returns base64 encoded 32-byte key
 */
export declare function generateEncryptionKey(): string;
/**
 * Encrypt sensitive data
 * @param plaintext - Data to encrypt
 * @returns Encrypted data in format: iv:authTag:ciphertext (all base64)
 */
export declare function encrypt(plaintext: string): string;
/**
 * Decrypt sensitive data
 * @param ciphertext - Encrypted data in format: iv:authTag:ciphertext
 * @returns Decrypted plaintext
 */
export declare function decrypt(ciphertext: string): string;
/**
 * Check if a string is encrypted (has correct format)
 */
export declare function isEncrypted(value: string): boolean;
/**
 * Scrub sensitive data from objects for logging
 * Replaces sensitive fields with [REDACTED]
 */
export declare function scrubSecrets(obj: any, sensitiveFields?: string[]): any;
/**
 * Encrypt if not already encrypted
 */
export declare function encryptIfNeeded(value: string): string;
/**
 * Decrypt if encrypted, otherwise return as-is
 */
export declare function decryptIfNeeded(value: string): string;
//# sourceMappingURL=encryption.d.ts.map