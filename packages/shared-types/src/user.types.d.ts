export declare enum UserRole {
    ADMIN = "ADMIN",
    USER = "USER",
    VIP = "VIP"
}
export declare enum UserStatus {
    ACTIVE = "ACTIVE",
    SUSPENDED = "SUSPENDED",
    BANNED = "BANNED",
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
}
export declare enum KYCStatus {
    NOT_SUBMITTED = "NOT_SUBMITTED",
    PENDING = "PENDING",
    APPROVED = "APPROVED",
    REJECTED = "REJECTED"
}
export interface User {
    id: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    status: UserStatus;
    kycStatus: KYCStatus;
    firstName?: string;
    lastName?: string;
    country?: string;
    phoneNumber?: string;
    referralCode?: string;
    referredBy?: string;
    twoFactorEnabled: boolean;
    twoFactorSecret?: string;
    apiKeyEnabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    lastLoginAt?: Date;
}
export interface UserPayload {
    userId: string;
    email: string;
    role: UserRole;
    permissions: string[];
}
export interface UserPreferences {
    userId: string;
    theme: 'light' | 'dark';
    language: string;
    timezone: string;
    emailNotifications: boolean;
    pushNotifications: boolean;
    defaultLeverage: number;
    confirmOrders: boolean;
}
//# sourceMappingURL=user.types.d.ts.map