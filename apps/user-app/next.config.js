/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@trading-platform/shared-types'],
  env: {
    NEXTAUTH_URL: process.env.NEXTAUTH_URL || 'http://localhost:3200',
    API_URL: process.env.API_URL || 'http://localhost:3010/api/v1',
    WS_URL: process.env.WS_URL || 'ws://localhost:3001',
  },
  // Fix WebSocket HMR connection issues by forcing localhost
  experimental: {
    // Force HMR to use localhost instead of external IP
    webpackBuildWorker: false,
  },
};

module.exports = nextConfig;
