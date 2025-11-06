/**
 * Authentication and authorization types
 */
import { UserPayload } from './user.types';
export interface TokenPair {
    accessToken: string;
    refreshToken: string;
}
export interface LoginRequest {
    email: string;
    password: string;
}
export interface LoginResponse {
    user: UserPayload;
    tokens: TokenPair;
}
export interface RefreshTokenRequest {
    refreshToken: string;
}
//# sourceMappingURL=auth.types.d.ts.map