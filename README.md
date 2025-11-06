# Trading Platform

A full-stack crypto trading broker platform similar to Bybit, built with modern TypeScript architecture.

## 🏗️ Architecture

- **Backend**: NestJS microservices architecture
- **Frontend**: Next.js 14 (App Router) - Dual interfaces (Admin + User)
- **Database**: PostgreSQL 16 + TimescaleDB
- **Cache & Pub/Sub**: Redis 7
- **Event Streaming**: Kafka 3.7 (KRaft mode)
- **Exchange Integration**: Bybit API v5 via CCXT Pro
- **Trading Charts**: TradingView Broker API v1.9.2
- **AI Features**: OpenAI-compatible API integration

## 📦 Project Structure

```
trading-platform/
├── apps/
│   ├── api-gateway/          # REST API gateway with authentication
│   ├── ws-gateway/           # WebSocket gateway for real-time data
│   ├── order-service/        # Order lifecycle management (CQRS)
│   ├── market-data-service/  # Market data ingestion from Bybit
│   ├── risk-service/         # Risk management & liquidations
│   ├── portfolio-service/    # Portfolio & PnL tracking
│   ├── venue-adapter-bybit/  # Bybit API v5 integration
│   ├── ai-service/           # AI-powered insights & alerts
│   ├── tradingview-integration/ # TradingView Broker API
│   ├── admin-panel/          # Admin interface (Next.js 14)
│   └── user-app/             # Trading interface (Next.js 14)
├── packages/
│   ├── shared-types/         # Shared TypeScript types
│   ├── database/             # Prisma schema & client
│   ├── config/               # Environment validation (Zod)
│   └── kafka-events/         # Kafka event definitions
├── docs/                     # Documentation
├── scripts/                  # Utility scripts
├── docker-compose.yml        # Local development environment
├── .env.example              # Environment variables template
└── package.json              # Monorepo configuration
```

## 🚀 Quick Start

### Prerequisites

- Node.js >= 20.0.0
- Docker & Docker Compose
- PostgreSQL 16 (or use Docker)

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd trading-platform
   ```

2. **Run automated setup**
   ```bash
   npm run setup
   ```

   This script will:
   - Check prerequisites
   - Install dependencies
   - Auto-tune Linux file watcher limits (inotify) to avoid Turbopack dev errors
   - Copy `.env.example` to `.env`
   - Generate JWT RS256 key pair
   - Start Docker services
   - Run database migrations
   - Seed initial data

3. **Manual setup** (if automated setup fails)
   ```bash
   # Install dependencies
   npm install

   # Copy environment variables
   cp .env.example .env

   # Generate JWT keys
   bash scripts/generate-keys.sh

   # Start Docker services
   npm run docker:up

   # Run database migrations
   npm run db:migrate

   # Seed database
   npm run db:seed
   ```

4. **Start development servers**
   ```bash
   npm run dev
   ```

## 🔑 Default Credentials

After seeding the database:

- **Admin Panel**: `admin@tradingplatform.com` / `Admin@12345`
- **Test User**: `test@tradingplatform.com` / `Test@12345`

**⚠️ Change these passwords immediately in production!**

## 📡 Service Ports

| Service | Port | Description |
|---------|------|-------------|
| API Gateway | 3000 | REST API |
| WebSocket Gateway | 3001 | Real-time data |
| TradingView Integration | 3002 | TradingView Broker API |
| Admin Panel | 3100 | Admin interface |
| User App | 3200 | Trading interface |
| PostgreSQL | 5432 | Database |
| Redis | 6379 | Cache & Pub/Sub |
| Kafka | 9092 | Event streaming |
| Kafka UI | 8080 | Kafka monitoring |
| pgAdmin | 5050 | Database management (optional) |

## 🛠️ Development

### Available Scripts

```bash
npm run dev          # Start all services in development mode
npm run build        # Build all services
npm run start        # Start production builds
npm run lint         # Lint all packages
npm run format       # Format code with Prettier
npm run test         # Run tests

# Docker
npm run docker:up    # Start Docker services
npm run docker:down  # Stop Docker services

# Database
npm run db:migrate   # Run Prisma migrations
npm run db:seed      # Seed database
npm run db:studio    # Open Prisma Studio

# Individual services
npm run dev --workspace=apps/api-gateway
npm run dev --workspace=apps/user-app
```

### Next.js 16 notes (admin-panel and user-app)

- The legacy `middleware.ts` convention is deprecated in Next.js 16 and has been replaced by `proxy.ts`. We migrated `apps/admin-panel/middleware.ts` to `apps/admin-panel/proxy.ts`. See: https://nextjs.org/docs/messages/middleware-to-proxy
- During development, if you access the dev server from a non-localhost origin (e.g. a public IP), you must allow it via `allowedDevOrigins` in `next.config.js`. We configured:
   - `allowedDevOrigins: ['localhost', '127.0.0.1', '::1', '185.194.143.80']`
   Adjust this to your environment.
- For local development without the Nest API running, the Admin Panel can use a built-in mock login endpoint. The file `apps/admin-panel/app/api/mock/auth/login/route.ts` returns a fake ADMIN user. In `.env.local`, `NEXT_PUBLIC_API_URL` points to `http://localhost:3100/api/mock` so the credentials provider remains functional in dev.

### Environment Variables

Copy `.env.example` to `.env` and configure:

- **Database**: PostgreSQL connection URLs
- **Redis**: Redis connection URL
- **Kafka**: Kafka broker addresses
- **JWT**: RS256 private/public keys (generated by script)
- **Bybit**: API credentials for exchange integration
- **AI**: OpenAI-compatible API URL and key
- **Security**: CORS origins, rate limits

## 🏢 Microservices

### API Gateway
Entry point for REST API requests. Handles authentication (JWT with RS256), rate limiting, request validation, and routing to microservices via Kafka.

### WebSocket Gateway
Manages real-time bidirectional communication. Streams market data, order updates, positions, and balances to connected clients. Uses Redis Pub/Sub for horizontal scaling.

### Order Service
Manages complete order lifecycle using CQRS pattern. Validates orders, performs risk checks, routes to venues, tracks execution, and manages state with event sourcing.

### Market Data Service
Ingests real-time market data from Bybit using CCXT Pro. Normalizes data, stores snapshots in Redis, publishes to Kafka, and broadcasts via Redis Pub/Sub.

### Risk Service
Performs pre-trade and post-trade risk checks. Calculates margins, liquidation prices, and monitors positions for liquidation triggers.

### Portfolio Service
Manages user balances and positions. Implements double-entry accounting for all balance changes. Calculates realized/unrealized PnL using FIFO.

### Bybit Venue Adapter
Translates internal order commands to Bybit API v5 calls. Handles authentication, rate limiting, and normalizes responses back to internal format.

### AI Service
Integrates with OpenAI-compatible API for trading insights, risk alerts, and market analysis. Configuration managed via admin panel.

### TradingView Integration
Implements TradingView Broker API v1.9.2 specification with OAuth2 Authorization Code Flow. Enables TradingView charts as trading frontend.

## 🎨 Frontend Applications

### Admin Panel (Next.js 14)
Manage coins/symbols, leverage tiers, fee schedules, AI configuration, users, and system monitoring. Built with:
- Next.js 14 (App Router)
- Server Components & Server Actions
- Tailwind CSS + shadcn/ui
- TanStack Table & React Query
- NextAuth.js v5

### User App (Next.js 14)
Trading interface for investors with:
- TradingView Lightweight Charts
- Real-time orderbook & trades
- Order entry with risk calculations
- Portfolio & position tracking
- AI-powered insights
- WebSocket integration for live updates

## 📊 Database Schema

Built with Prisma ORM on PostgreSQL 16 + TimescaleDB extension.

Key models:
- **User**: Authentication & KYC
- **Account**: User trading accounts
- **Asset**: Trading pairs configuration
- **Order**: Order management
- **Trade**: Execution records
- **Position**: Open positions
- **Balance**: User balances
- **LedgerEntry**: Double-entry accounting
- **LeverageTier**: Leverage configuration by notional
- **AIConfig**: AI API configuration

Time-series data (TimescaleDB hypertables):
- **MarketDataTick**: Trade ticks
- **Candlestick**: OHLCV data

## 🔒 Security

- **Authentication**: JWT with RS256 asymmetric keys
- **Authorization**: Role-based access control (RBAC)
- **Rate Limiting**: Configurable per endpoint
- **CORS**: Whitelist allowed origins
- **Helmet**: Security headers
- **API Keys**: For programmatic access
- **2FA**: Two-factor authentication support

## 🧪 Testing

```bash
npm run test                 # Run all tests
npm run test:watch           # Watch mode
npm run test:cov             # Coverage report
npm run test:e2e             # End-to-end tests
```

## 📚 API Documentation

- **REST API**: http://localhost:3000/api/docs (Swagger)
- **WebSocket**: See `docs/websocket-protocol.md`
- **TradingView**: See `docs/tradingview-integration.md`

## 🚢 Deployment

### Docker Production Build

```bash
# Build production images
docker build -t trading-api-gateway -f apps/api-gateway/Dockerfile .
docker build -t trading-admin-panel -f apps/admin-panel/Dockerfile .
docker build -t trading-user-app -f apps/user-app/Dockerfile .

# Run with docker-compose.prod.yml
docker-compose -f docker-compose.prod.yml up -d
```

### Environment-Specific Configuration

- **Development**: `.env`
- **Staging**: `.env.staging`
- **Production**: `.env.production`

### Monitoring & Observability

- **Logs**: Structured JSON logging
- **Metrics**: Prometheus-compatible
- **Tracing**: OpenTelemetry support
- **Alerts**: Configured via admin panel

## 📖 Documentation

- [Architecture Overview](docs/architecture.md)
- [API Reference](docs/api-reference.md)
- [WebSocket Protocol](docs/websocket-protocol.md)
- [Deployment Guide](docs/deployment.md)
- [Security Best Practices](docs/security.md)
- [Troubleshooting](docs/troubleshooting.md)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- [NestJS](https://nestjs.com/) - Progressive Node.js framework
- [Next.js](https://nextjs.org/) - React framework
- [Prisma](https://www.prisma.io/) - Database ORM
- [TradingView](https://www.tradingview.com/) - Charting library
- [Bybit](https://www.bybit.com/) - Cryptocurrency exchange
- [CCXT](https://ccxt.com/) - Exchange connectivity library

## 📞 Support

For issues and questions:
- GitHub Issues: [repository-url]/issues
- Email: support@tradingplatform.com
- Documentation: [docs-url]

---

**Built with ❤️ by the Trading Platform Team**
