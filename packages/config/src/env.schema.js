import { z } from 'zod';
// Database configuration schema
export const DatabaseConfigSchema = z.object({
    DATABASE_URL: z.string().url(),
    DIRECT_URL: z.string().url(),
    SHADOW_DATABASE_URL: z.string().url().optional(),
});
// Redis configuration schema
export const RedisConfigSchema = z.object({
    REDIS_URL: z.string().url(),
});
// Kafka configuration schema
export const KafkaConfigSchema = z.object({
    KAFKA_BROKERS: z.string(),
    KAFKA_CLIENT_ID: z.string().default('trading-platform'),
});
// JWT configuration schema
export const JWTConfigSchema = z.object({
    JWT_PRIVATE_KEY: z.string(),
    JWT_PUBLIC_KEY: z.string(),
    JWT_ACCESS_TOKEN_EXPIRY: z.string().default('15m'),
    JWT_REFRESH_TOKEN_EXPIRY: z.string().default('7d'),
    JWT_ISSUER: z.string().default('trading-platform'),
    JWT_AUDIENCE: z.string().default('trading-platform-api'),
});
// Bybit configuration schema
export const BybitConfigSchema = z.object({
    BYBIT_API_KEY: z.string(),
    BYBIT_API_SECRET: z.string(),
    BYBIT_BASE_URL: z.string().url().default('https://api.bybit.com'),
    BYBIT_WS_URL: z.string().url().default('wss://stream.bybit.com/v5/public/linear'),
    BYBIT_WS_PRIVATE_URL: z
        .string()
        .url()
        .default('wss://stream.bybit.com/v5/private'),
    BYBIT_USE_TESTNET: z
        .string()
        .transform((val) => val === 'true')
        .default('false'),
    BYBIT_TESTNET_API_KEY: z.string().optional(),
    BYBIT_TESTNET_API_SECRET: z.string().optional(),
    BYBIT_TESTNET_BASE_URL: z.string().url().optional(),
});
// AI configuration schema
export const AIConfigSchema = z.object({
    AI_API_URL: z
        .string()
        .url()
        .default('https://api.airouter.bandlayer.com/api/v1'),
    AI_API_KEY: z.string(),
    AI_MODEL: z.string().default('gpt-4-turbo-preview'),
    AI_TEMPERATURE: z.string().transform(Number).default('0.7'),
    AI_MAX_TOKENS: z.string().transform(Number).default('2000'),
});
// Security configuration schema
export const SecurityConfigSchema = z.object({
    CORS_ORIGINS: z.string().transform((val) => val.split(',')),
    SESSION_SECRET: z.string(),
    RATE_LIMIT_TTL: z.string().transform(Number).default('60'),
    RATE_LIMIT_MAX: z.string().transform(Number).default('100'),
});
// Service ports schema
export const ServicePortsSchema = z.object({
    API_GATEWAY_PORT: z.string().transform(Number).default('3000'),
    WS_GATEWAY_PORT: z.string().transform(Number).default('3001'),
    TRADINGVIEW_INTEGRATION_PORT: z.string().transform(Number).default('3002'),
    ORDER_SERVICE_PORT: z.string().transform(Number).default('4001'),
    MARKET_DATA_SERVICE_PORT: z.string().transform(Number).default('4002'),
    RISK_SERVICE_PORT: z.string().transform(Number).default('4003'),
    PORTFOLIO_SERVICE_PORT: z.string().transform(Number).default('4004'),
    VENUE_ADAPTER_BYBIT_PORT: z.string().transform(Number).default('4005'),
    AI_SERVICE_PORT: z.string().transform(Number).default('4006'),
});
// Application configuration schema
export const AppConfigSchema = z.object({
    NODE_ENV: z
        .enum(['development', 'production', 'test'])
        .default('development'),
    LOG_LEVEL: z
        .enum(['debug', 'info', 'warn', 'error'])
        .default('info'),
    LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
});
// Complete environment schema
export const EnvSchema = DatabaseConfigSchema.merge(RedisConfigSchema)
    .merge(KafkaConfigSchema)
    .merge(JWTConfigSchema)
    .merge(BybitConfigSchema)
    .merge(AIConfigSchema)
    .merge(SecurityConfigSchema)
    .merge(ServicePortsSchema)
    .merge(AppConfigSchema);
/**
 * Validate and parse environment variables
 * @throws {z.ZodError} If validation fails
 */
export function validateEnv() {
    try {
        return EnvSchema.parse(process.env);
    }
    catch (error) {
        if (error instanceof z.ZodError) {
            const missingVars = error.errors
                .map((err) => `  - ${err.path.join('.')}: ${err.message}`)
                .join('\n');
            throw new Error(`❌ Environment validation failed:\n${missingVars}\n\nPlease check your .env file.`);
        }
        throw error;
    }
}
/**
 * Get a subset of configuration
 */
export function getConfig(...keys) {
    const config = validateEnv();
    const result = {};
    keys.forEach((key) => {
        result[key] = config[key];
    });
    return result;
}
//# sourceMappingURL=env.schema.js.map