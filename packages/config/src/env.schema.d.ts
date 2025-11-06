import { z } from 'zod';
export declare const DatabaseConfigSchema: z.ZodObject<{
    DATABASE_URL: z.ZodString;
    DIRECT_URL: z.ZodString;
    SHADOW_DATABASE_URL: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    DATABASE_URL: string;
    DIRECT_URL: string;
    SHADOW_DATABASE_URL?: string | undefined;
}, {
    DATABASE_URL: string;
    DIRECT_URL: string;
    SHADOW_DATABASE_URL?: string | undefined;
}>;
export declare const RedisConfigSchema: z.ZodObject<{
    REDIS_URL: z.ZodString;
}, "strip", z.ZodTypeAny, {
    REDIS_URL: string;
}, {
    REDIS_URL: string;
}>;
export declare const KafkaConfigSchema: z.ZodObject<{
    KAFKA_BROKERS: z.ZodString;
    KAFKA_CLIENT_ID: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    KAFKA_BROKERS: string;
    KAFKA_CLIENT_ID: string;
}, {
    KAFKA_BROKERS: string;
    KAFKA_CLIENT_ID?: string | undefined;
}>;
export declare const JWTConfigSchema: z.ZodObject<{
    JWT_PRIVATE_KEY: z.ZodString;
    JWT_PUBLIC_KEY: z.ZodString;
    JWT_ACCESS_TOKEN_EXPIRY: z.ZodDefault<z.ZodString>;
    JWT_REFRESH_TOKEN_EXPIRY: z.ZodDefault<z.ZodString>;
    JWT_ISSUER: z.ZodDefault<z.ZodString>;
    JWT_AUDIENCE: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    JWT_PRIVATE_KEY: string;
    JWT_PUBLIC_KEY: string;
    JWT_ACCESS_TOKEN_EXPIRY: string;
    JWT_REFRESH_TOKEN_EXPIRY: string;
    JWT_ISSUER: string;
    JWT_AUDIENCE: string;
}, {
    JWT_PRIVATE_KEY: string;
    JWT_PUBLIC_KEY: string;
    JWT_ACCESS_TOKEN_EXPIRY?: string | undefined;
    JWT_REFRESH_TOKEN_EXPIRY?: string | undefined;
    JWT_ISSUER?: string | undefined;
    JWT_AUDIENCE?: string | undefined;
}>;
export declare const BybitConfigSchema: z.ZodObject<{
    BYBIT_API_KEY: z.ZodString;
    BYBIT_API_SECRET: z.ZodString;
    BYBIT_BASE_URL: z.ZodDefault<z.ZodString>;
    BYBIT_WS_URL: z.ZodDefault<z.ZodString>;
    BYBIT_WS_PRIVATE_URL: z.ZodDefault<z.ZodString>;
    BYBIT_USE_TESTNET: z.ZodDefault<z.ZodEffects<z.ZodString, boolean, string>>;
    BYBIT_TESTNET_API_KEY: z.ZodOptional<z.ZodString>;
    BYBIT_TESTNET_API_SECRET: z.ZodOptional<z.ZodString>;
    BYBIT_TESTNET_BASE_URL: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    BYBIT_API_KEY: string;
    BYBIT_API_SECRET: string;
    BYBIT_BASE_URL: string;
    BYBIT_WS_URL: string;
    BYBIT_WS_PRIVATE_URL: string;
    BYBIT_USE_TESTNET: boolean;
    BYBIT_TESTNET_API_KEY?: string | undefined;
    BYBIT_TESTNET_API_SECRET?: string | undefined;
    BYBIT_TESTNET_BASE_URL?: string | undefined;
}, {
    BYBIT_API_KEY: string;
    BYBIT_API_SECRET: string;
    BYBIT_BASE_URL?: string | undefined;
    BYBIT_WS_URL?: string | undefined;
    BYBIT_WS_PRIVATE_URL?: string | undefined;
    BYBIT_USE_TESTNET?: string | undefined;
    BYBIT_TESTNET_API_KEY?: string | undefined;
    BYBIT_TESTNET_API_SECRET?: string | undefined;
    BYBIT_TESTNET_BASE_URL?: string | undefined;
}>;
export declare const AIConfigSchema: z.ZodObject<{
    AI_API_URL: z.ZodDefault<z.ZodString>;
    AI_API_KEY: z.ZodString;
    AI_MODEL: z.ZodDefault<z.ZodString>;
    AI_TEMPERATURE: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    AI_MAX_TOKENS: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
}, "strip", z.ZodTypeAny, {
    AI_API_URL: string;
    AI_API_KEY: string;
    AI_MODEL: string;
    AI_TEMPERATURE: number;
    AI_MAX_TOKENS: number;
}, {
    AI_API_KEY: string;
    AI_API_URL?: string | undefined;
    AI_MODEL?: string | undefined;
    AI_TEMPERATURE?: string | undefined;
    AI_MAX_TOKENS?: string | undefined;
}>;
export declare const SecurityConfigSchema: z.ZodObject<{
    CORS_ORIGINS: z.ZodEffects<z.ZodString, string[], string>;
    SESSION_SECRET: z.ZodString;
    RATE_LIMIT_TTL: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    RATE_LIMIT_MAX: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
}, "strip", z.ZodTypeAny, {
    CORS_ORIGINS: string[];
    SESSION_SECRET: string;
    RATE_LIMIT_TTL: number;
    RATE_LIMIT_MAX: number;
}, {
    CORS_ORIGINS: string;
    SESSION_SECRET: string;
    RATE_LIMIT_TTL?: string | undefined;
    RATE_LIMIT_MAX?: string | undefined;
}>;
export declare const ServicePortsSchema: z.ZodObject<{
    API_GATEWAY_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    WS_GATEWAY_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    TRADINGVIEW_INTEGRATION_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    ORDER_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    MARKET_DATA_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    RISK_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    PORTFOLIO_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    VENUE_ADAPTER_BYBIT_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    AI_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
}, "strip", z.ZodTypeAny, {
    API_GATEWAY_PORT: number;
    WS_GATEWAY_PORT: number;
    TRADINGVIEW_INTEGRATION_PORT: number;
    ORDER_SERVICE_PORT: number;
    MARKET_DATA_SERVICE_PORT: number;
    RISK_SERVICE_PORT: number;
    PORTFOLIO_SERVICE_PORT: number;
    VENUE_ADAPTER_BYBIT_PORT: number;
    AI_SERVICE_PORT: number;
}, {
    API_GATEWAY_PORT?: string | undefined;
    WS_GATEWAY_PORT?: string | undefined;
    TRADINGVIEW_INTEGRATION_PORT?: string | undefined;
    ORDER_SERVICE_PORT?: string | undefined;
    MARKET_DATA_SERVICE_PORT?: string | undefined;
    RISK_SERVICE_PORT?: string | undefined;
    PORTFOLIO_SERVICE_PORT?: string | undefined;
    VENUE_ADAPTER_BYBIT_PORT?: string | undefined;
    AI_SERVICE_PORT?: string | undefined;
}>;
export declare const AppConfigSchema: z.ZodObject<{
    NODE_ENV: z.ZodDefault<z.ZodEnum<["development", "production", "test"]>>;
    LOG_LEVEL: z.ZodDefault<z.ZodEnum<["debug", "info", "warn", "error"]>>;
    LOG_FORMAT: z.ZodDefault<z.ZodEnum<["json", "pretty"]>>;
}, "strip", z.ZodTypeAny, {
    NODE_ENV: "development" | "production" | "test";
    LOG_LEVEL: "debug" | "info" | "warn" | "error";
    LOG_FORMAT: "json" | "pretty";
}, {
    NODE_ENV?: "development" | "production" | "test" | undefined;
    LOG_LEVEL?: "debug" | "info" | "warn" | "error" | undefined;
    LOG_FORMAT?: "json" | "pretty" | undefined;
}>;
export declare const EnvSchema: z.ZodObject<{
    DATABASE_URL: z.ZodString;
    DIRECT_URL: z.ZodString;
    SHADOW_DATABASE_URL: z.ZodOptional<z.ZodString>;
} & {
    REDIS_URL: z.ZodString;
} & {
    KAFKA_BROKERS: z.ZodString;
    KAFKA_CLIENT_ID: z.ZodDefault<z.ZodString>;
} & {
    JWT_PRIVATE_KEY: z.ZodString;
    JWT_PUBLIC_KEY: z.ZodString;
    JWT_ACCESS_TOKEN_EXPIRY: z.ZodDefault<z.ZodString>;
    JWT_REFRESH_TOKEN_EXPIRY: z.ZodDefault<z.ZodString>;
    JWT_ISSUER: z.ZodDefault<z.ZodString>;
    JWT_AUDIENCE: z.ZodDefault<z.ZodString>;
} & {
    BYBIT_API_KEY: z.ZodString;
    BYBIT_API_SECRET: z.ZodString;
    BYBIT_BASE_URL: z.ZodDefault<z.ZodString>;
    BYBIT_WS_URL: z.ZodDefault<z.ZodString>;
    BYBIT_WS_PRIVATE_URL: z.ZodDefault<z.ZodString>;
    BYBIT_USE_TESTNET: z.ZodDefault<z.ZodEffects<z.ZodString, boolean, string>>;
    BYBIT_TESTNET_API_KEY: z.ZodOptional<z.ZodString>;
    BYBIT_TESTNET_API_SECRET: z.ZodOptional<z.ZodString>;
    BYBIT_TESTNET_BASE_URL: z.ZodOptional<z.ZodString>;
} & {
    AI_API_URL: z.ZodDefault<z.ZodString>;
    AI_API_KEY: z.ZodString;
    AI_MODEL: z.ZodDefault<z.ZodString>;
    AI_TEMPERATURE: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    AI_MAX_TOKENS: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
} & {
    CORS_ORIGINS: z.ZodEffects<z.ZodString, string[], string>;
    SESSION_SECRET: z.ZodString;
    RATE_LIMIT_TTL: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    RATE_LIMIT_MAX: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
} & {
    API_GATEWAY_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    WS_GATEWAY_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    TRADINGVIEW_INTEGRATION_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    ORDER_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    MARKET_DATA_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    RISK_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    PORTFOLIO_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    VENUE_ADAPTER_BYBIT_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    AI_SERVICE_PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
} & {
    NODE_ENV: z.ZodDefault<z.ZodEnum<["development", "production", "test"]>>;
    LOG_LEVEL: z.ZodDefault<z.ZodEnum<["debug", "info", "warn", "error"]>>;
    LOG_FORMAT: z.ZodDefault<z.ZodEnum<["json", "pretty"]>>;
}, "strip", z.ZodTypeAny, {
    DATABASE_URL: string;
    DIRECT_URL: string;
    REDIS_URL: string;
    KAFKA_BROKERS: string;
    KAFKA_CLIENT_ID: string;
    JWT_PRIVATE_KEY: string;
    JWT_PUBLIC_KEY: string;
    JWT_ACCESS_TOKEN_EXPIRY: string;
    JWT_REFRESH_TOKEN_EXPIRY: string;
    JWT_ISSUER: string;
    JWT_AUDIENCE: string;
    BYBIT_API_KEY: string;
    BYBIT_API_SECRET: string;
    BYBIT_BASE_URL: string;
    BYBIT_WS_URL: string;
    BYBIT_WS_PRIVATE_URL: string;
    BYBIT_USE_TESTNET: boolean;
    AI_API_URL: string;
    AI_API_KEY: string;
    AI_MODEL: string;
    AI_TEMPERATURE: number;
    AI_MAX_TOKENS: number;
    CORS_ORIGINS: string[];
    SESSION_SECRET: string;
    RATE_LIMIT_TTL: number;
    RATE_LIMIT_MAX: number;
    API_GATEWAY_PORT: number;
    WS_GATEWAY_PORT: number;
    TRADINGVIEW_INTEGRATION_PORT: number;
    ORDER_SERVICE_PORT: number;
    MARKET_DATA_SERVICE_PORT: number;
    RISK_SERVICE_PORT: number;
    PORTFOLIO_SERVICE_PORT: number;
    VENUE_ADAPTER_BYBIT_PORT: number;
    AI_SERVICE_PORT: number;
    NODE_ENV: "development" | "production" | "test";
    LOG_LEVEL: "debug" | "info" | "warn" | "error";
    LOG_FORMAT: "json" | "pretty";
    SHADOW_DATABASE_URL?: string | undefined;
    BYBIT_TESTNET_API_KEY?: string | undefined;
    BYBIT_TESTNET_API_SECRET?: string | undefined;
    BYBIT_TESTNET_BASE_URL?: string | undefined;
}, {
    DATABASE_URL: string;
    DIRECT_URL: string;
    REDIS_URL: string;
    KAFKA_BROKERS: string;
    JWT_PRIVATE_KEY: string;
    JWT_PUBLIC_KEY: string;
    BYBIT_API_KEY: string;
    BYBIT_API_SECRET: string;
    AI_API_KEY: string;
    CORS_ORIGINS: string;
    SESSION_SECRET: string;
    SHADOW_DATABASE_URL?: string | undefined;
    KAFKA_CLIENT_ID?: string | undefined;
    JWT_ACCESS_TOKEN_EXPIRY?: string | undefined;
    JWT_REFRESH_TOKEN_EXPIRY?: string | undefined;
    JWT_ISSUER?: string | undefined;
    JWT_AUDIENCE?: string | undefined;
    BYBIT_BASE_URL?: string | undefined;
    BYBIT_WS_URL?: string | undefined;
    BYBIT_WS_PRIVATE_URL?: string | undefined;
    BYBIT_USE_TESTNET?: string | undefined;
    BYBIT_TESTNET_API_KEY?: string | undefined;
    BYBIT_TESTNET_API_SECRET?: string | undefined;
    BYBIT_TESTNET_BASE_URL?: string | undefined;
    AI_API_URL?: string | undefined;
    AI_MODEL?: string | undefined;
    AI_TEMPERATURE?: string | undefined;
    AI_MAX_TOKENS?: string | undefined;
    RATE_LIMIT_TTL?: string | undefined;
    RATE_LIMIT_MAX?: string | undefined;
    API_GATEWAY_PORT?: string | undefined;
    WS_GATEWAY_PORT?: string | undefined;
    TRADINGVIEW_INTEGRATION_PORT?: string | undefined;
    ORDER_SERVICE_PORT?: string | undefined;
    MARKET_DATA_SERVICE_PORT?: string | undefined;
    RISK_SERVICE_PORT?: string | undefined;
    PORTFOLIO_SERVICE_PORT?: string | undefined;
    VENUE_ADAPTER_BYBIT_PORT?: string | undefined;
    AI_SERVICE_PORT?: string | undefined;
    NODE_ENV?: "development" | "production" | "test" | undefined;
    LOG_LEVEL?: "debug" | "info" | "warn" | "error" | undefined;
    LOG_FORMAT?: "json" | "pretty" | undefined;
}>;
export type EnvConfig = z.infer<typeof EnvSchema>;
/**
 * Validate and parse environment variables
 * @throws {z.ZodError} If validation fails
 */
export declare function validateEnv(): EnvConfig;
/**
 * Get a subset of configuration
 */
export declare function getConfig<T extends keyof EnvConfig>(...keys: T[]): Pick<EnvConfig, T>;
//# sourceMappingURL=env.schema.d.ts.map