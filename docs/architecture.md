# Trading Platform Architecture

## System Overview

The Trading Platform is a microservices-based cryptocurrency trading system designed for high performance, scalability, and reliability.

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Applications                       │
├──────────────────────┬──────────────────────┬───────────────────┤
│   Admin Panel (Web)  │  User App (Web)      │  TradingView      │
│   Next.js 14         │  Next.js 14          │  Charts           │
└──────────┬───────────┴──────────┬───────────┴───────────────────┘
           │                      │
           │ HTTPS                │ WebSocket
           │                      │
┌──────────▼──────────┐  ┌────────▼──────────┐
│   API Gateway       │  │  WS Gateway       │
│   (NestJS/Fastify)  │  │  (NestJS/WS)      │
│   - Auth (JWT)      │  │  - Market Data    │
│   - Rate Limiting   │  │  - User Data      │
│   - Validation      │  │  - Pub/Sub        │
└──────────┬──────────┘  └──────────┬────────┘
           │                        │
           │                        │ Redis Pub/Sub
           │                        │
           └────────┬───────────────┘
                    │
           ┌────────▼────────┐
           │  Kafka (Event   │
           │   Streaming)    │
           └────────┬────────┘
                    │
      ┌─────────────┼─────────────┬──────────────┬────────────┐
      │             │             │              │            │
┌─────▼──────┐ ┌───▼────────┐ ┌──▼──────┐ ┌────▼─────┐ ┌───▼────────┐
│Order       │ │Market Data │ │Risk     │ │Portfolio │ │AI          │
│Service     │ │Service     │ │Service  │ │Service   │ │Service     │
│(CQRS)      │ │(CCXT Pro)  │ │         │ │          │ │(OpenAI)    │
└─────┬──────┘ └───┬────────┘ └──┬──────┘ └────┬─────┘ └────────────┘
      │            │              │             │
      │            │              │             │
      └────────────┴──────────────┴─────────────┘
                   │
           ┌───────▼────────┐
           │ Venue Adapters │
           │   (Bybit v5)   │
           └───────┬────────┘
                   │
           ┌───────▼────────┐
           │  Bybit Exchange│
           └────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      Data Layer                                  │
├──────────────────┬──────────────────┬──────────────────────────┤
│  PostgreSQL +    │   Redis          │   Kafka                   │
│  TimescaleDB     │   (Cache/Pub/Sub)│   (Event Store)           │
└──────────────────┴──────────────────┴──────────────────────────┘
```

## Component Responsibilities

### API Gateway
- **Purpose**: Single entry point for REST API requests
- **Tech**: NestJS with Fastify adapter
- **Responsibilities**:
  - JWT authentication (RS256)
  - Request validation
  - Rate limiting
  - Request routing to microservices
  - Response aggregation
  - API documentation (Swagger)

### WebSocket Gateway
- **Purpose**: Real-time bidirectional communication
- **Tech**: NestJS with ws library
- **Responsibilities**:
  - WebSocket connection management
  - Client authentication
  - Subscription management
  - Data streaming (orderbook, trades, tickers)
  - User-specific streams (orders, positions, balances)
  - Heartbeat/ping-pong
  - Horizontal scaling via Redis Pub/Sub

### Order Service
- **Purpose**: Order lifecycle management
- **Tech**: NestJS with CQRS pattern
- **Responsibilities**:
  - Order validation
  - Risk check coordination
  - Order routing to venues
  - Execution tracking
  - State management (event sourcing)
  - Order book maintenance

### Market Data Service
- **Purpose**: Real-time market data ingestion
- **Tech**: NestJS with CCXT Pro
- **Responsibilities**:
  - Subscribe to Bybit WebSocket feeds
  - Normalize market data
  - Update Redis (orderbook snapshots)
  - Publish to Kafka (persistence)
  - Broadcast via Redis Pub/Sub

### Risk Service
- **Purpose**: Pre-trade and post-trade risk management
- **Tech**: NestJS
- **Responsibilities**:
  - Balance verification
  - Position limit checks
  - Leverage validation
  - Margin calculations
  - Liquidation monitoring
  - Automatic liquidation triggers

### Portfolio Service
- **Purpose**: User portfolio and balance management
- **Tech**: NestJS
- **Responsibilities**:
  - Balance updates (double-entry accounting)
  - Position tracking
  - PnL calculations (realized/unrealized)
  - Ledger management
  - Portfolio aggregation

### Bybit Venue Adapter
- **Purpose**: Exchange integration
- **Tech**: NestJS with Axios
- **Responsibilities**:
  - Translate internal orders to Bybit format
  - API authentication (HMAC SHA256)
  - Rate limiting
  - Error handling and retries
  - Response normalization
  - WebSocket execution stream

### AI Service
- **Purpose**: AI-powered trading insights
- **Tech**: NestJS with OpenAI SDK
- **Responsibilities**:
  - Market analysis
  - Risk alerts
  - Trading suggestions
  - Strategy recommendations
  - Configuration management (via DB)

### TradingView Integration
- **Purpose**: TradingView Broker API implementation
- **Tech**: NestJS
- **Responsibilities**:
  - OAuth2 Authorization Code Flow
  - TradingView API endpoints
  - SSE streaming (orders, positions, balances)
  - Symbol configuration
  - Order execution proxy

## Data Flow

### Order Execution Flow

```
1. User submits order → API Gateway
2. API Gateway validates → Publishes to Kafka (orders topic)
3. Order Service consumes event:
   - Creates order record (NEW status)
   - Emits OrderCreatedEvent
4. Risk Service consumes OrderCreatedEvent:
   - Performs pre-trade checks
   - Emits OrderApprovedEvent or OrderRejectedEvent
5. If approved, Venue Adapter consumes OrderApprovedEvent:
   - Sends order to Bybit
   - Emits OrderAcceptedEvent (with venue order ID)
6. Bybit executes order → WebSocket execution stream
7. Venue Adapter receives execution:
   - Emits OrderFilledEvent
8. Portfolio Service consumes OrderFilledEvent:
   - Updates position
   - Updates balance
   - Creates ledger entries
   - Calculates PnL
   - Emits PositionUpdatedEvent, BalanceUpdatedEvent
9. WS Gateway receives events via Redis Pub/Sub:
   - Streams updates to connected clients
```

### Market Data Flow

```
1. Bybit WebSocket → Market Data Service
2. Market Data Service:
   - Normalizes data
   - Updates Redis (atomic via Lua script)
   - Publishes to Kafka (market-data topic)
   - Publishes to Redis Pub/Sub (channel per symbol)
3. WS Gateway subscribes to Redis Pub/Sub:
   - Receives updates
   - Streams to subscribed clients
4. TimescaleDB consumer (optional):
   - Consumes from Kafka
   - Stores historical data
```

## Scalability

### Horizontal Scaling
- **API Gateway**: Stateless, can run multiple instances behind load balancer
- **WS Gateway**: Uses Redis Pub/Sub for cross-instance communication
- **Microservices**: Kafka consumer groups enable parallel processing
- **Database**: Read replicas for queries, primary for writes

### Vertical Scaling
- **Redis**: In-memory caching for hot data
- **TimescaleDB**: Automatic partitioning for time-series data
- **Kafka**: Partitioned topics for parallel consumption

### Caching Strategy
- **Orderbook**: Redis sorted sets with TTL
- **User sessions**: Redis with JWT
- **Symbol configuration**: Redis cache with DB fallback
- **AI responses**: TTL-based caching

## Security

### Authentication & Authorization
- **JWT**: RS256 asymmetric keys
- **Token rotation**: Refresh token family
- **API keys**: HMAC-based for programmatic access
- **2FA**: TOTP support

### Network Security
- **CORS**: Whitelist allowed origins
- **Rate limiting**: Per-user and per-IP
- **DDoS protection**: Cloudflare or similar
- **TLS**: HTTPS/WSS for all client connections

### Data Security
- **Encryption at rest**: PostgreSQL encryption
- **Encryption in transit**: TLS 1.3
- **Secrets management**: Environment variables, never in code
- **API key encryption**: Symmetric encryption in database

## Monitoring & Observability

### Logging
- **Structured**: JSON format
- **Levels**: ERROR, WARN, INFO, DEBUG
- **Correlation**: Request ID tracking

### Metrics
- **Application**: Request rate, latency, errors
- **Business**: Orders placed, volume, active users
- **Infrastructure**: CPU, memory, disk, network

### Tracing
- **Distributed tracing**: OpenTelemetry
- **Service mesh**: Optional (Istio/Linkerd)

### Alerts
- **Critical**: Service down, database errors, liquidations failed
- **Warning**: High latency, API rate limits approaching
- **Info**: Deployments, configuration changes

## Disaster Recovery

### Backup Strategy
- **Database**: Automated daily backups, point-in-time recovery
- **Kafka**: Topic replication, log retention
- **Redis**: AOF persistence, RDB snapshots

### High Availability
- **Database**: Primary-replica setup with automatic failover
- **Redis**: Sentinel for HA, cluster mode for sharding
- **Kafka**: Multi-broker cluster with replication

### Data Consistency
- **Event sourcing**: Rebuild state from events
- **Double-entry accounting**: Ledger integrity
- **Idempotency**: Client order IDs prevent duplicates

## Development Best Practices

### Code Quality
- **TypeScript**: Strict mode enabled
- **Linting**: ESLint with recommended rules
- **Formatting**: Prettier
- **Testing**: Jest for unit tests, Supertest for E2E

### Git Workflow
- **Branching**: Feature branches from main
- **Code review**: Required for merges
- **CI/CD**: Automated tests and deployments

### Documentation
- **API**: OpenAPI/Swagger
- **Code**: TSDoc comments
- **Architecture**: ADRs (Architecture Decision Records)
- **Runbooks**: Operational procedures
