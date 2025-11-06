/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@trading-platform/shared-types'],
  // Allow cross-origin dev access from known hosts/IPs. This will be required in a future Next.js release.
  allowedDevOrigins: ['localhost', '127.0.0.1', '::1', '185.194.143.80'],
  env: {
    // Public URL for the API Gateway (exposed to client). Prefer .env.local overrides.
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || 'http://localhost:3000/api/v1',
    // Server callbacks for next-auth
    NEXTAUTH_URL: process.env.NEXTAUTH_URL || 'http://localhost:3100',
    // Keep API_URL for backward-compatibility with existing code or other apps
    API_URL: process.env.API_URL || 'http://localhost:3000/api/v1',
  },
};

module.exports = nextConfig;
