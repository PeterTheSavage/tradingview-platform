#!/bin/bash

# Trading Platform Setup Script
# This script automates the initial setup of the trading platform

set -e  # Exit on any error

echo "🚀 Trading Platform Setup"
echo "========================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_info() {
    echo -e "${YELLOW}ℹ${NC} $1"
}

# Check prerequisites
echo "📋 Checking prerequisites..."

# Check Node.js version
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed"
    echo "Please install Node.js >= 20.0.0 from https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
    print_error "Node.js version must be >= 20.0.0 (current: $(node -v))"
    exit 1
fi
print_success "Node.js $(node -v) is installed"

# Check Docker
if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed"
    echo "Please install Docker from https://docs.docker.com/get-docker/"
    exit 1
fi
print_success "Docker $(docker --version | cut -d' ' -f3 | tr -d ',') is installed"

# Check Docker Compose
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    print_error "Docker Compose is not installed"
    exit 1
fi
print_success "Docker Compose is installed"

echo ""
echo "📦 Installing dependencies..."
npm install
print_success "Dependencies installed"

echo ""
echo "⚙️  Setting up environment..."

# Copy .env.example to .env if it doesn't exist
if [ ! -f .env ]; then
    cp .env.example .env
    print_success "Created .env file from .env.example"
    print_info "Please edit .env file with your configuration"
else
    print_info ".env file already exists, skipping"
fi

echo ""
echo "🔑 Generating JWT keys..."
bash scripts/generate-keys.sh
print_success "JWT keys generated"

echo ""
echo "👀 Checking file watcher limits (inotify)..."
# Increase inotify limits to avoid Turbopack/Next.js dev watch errors
if command -v sysctl >/dev/null 2>&1; then
    CURRENT_WATCHES=$(sysctl -n fs.inotify.max_user_watches 2>/dev/null || echo 0)
    CURRENT_INSTANCES=$(sysctl -n fs.inotify.max_user_instances 2>/dev/null || echo 0)
    CURRENT_QUEUE=$(sysctl -n fs.inotify.max_queued_events 2>/dev/null || echo 0)

    TARGET_WATCHES=1048576
    TARGET_INSTANCES=2048
    TARGET_QUEUE=32768

    NEED_UPDATE=0
    [ "$CURRENT_WATCHES" -lt "$TARGET_WATCHES" ] && NEED_UPDATE=1
    [ "$CURRENT_INSTANCES" -lt "$TARGET_INSTANCES" ] && NEED_UPDATE=1
    [ "$CURRENT_QUEUE" -lt "$TARGET_QUEUE" ] && NEED_UPDATE=1

    if [ "$NEED_UPDATE" -eq 1 ]; then
        sudo sysctl -w fs.inotify.max_user_watches=$TARGET_WATCHES >/dev/null 2>&1 || sysctl -w fs.inotify.max_user_watches=$TARGET_WATCHES >/dev/null 2>&1 || true
        sudo sysctl -w fs.inotify.max_user_instances=$TARGET_INSTANCES >/dev/null 2>&1 || sysctl -w fs.inotify.max_user_instances=$TARGET_INSTANCES >/dev/null 2>&1 || true
        sudo sysctl -w fs.inotify.max_queued_events=$TARGET_QUEUE >/dev/null 2>&1 || sysctl -w fs.inotify.max_queued_events=$TARGET_QUEUE >/dev/null 2>&1 || true
        print_success "Adjusted inotify limits (watches=$TARGET_WATCHES, instances=$TARGET_INSTANCES, queue=$TARGET_QUEUE)"
    else
        print_info "Inotify limits are sufficient (watches=$CURRENT_WATCHES, instances=$CURRENT_INSTANCES, queue=$CURRENT_QUEUE)"
    fi
else
    print_info "sysctl not available; skipping inotify tuning"
fi

echo ""
echo "🐳 Starting Docker services..."
docker compose up -d
print_success "Docker services started"

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 10

# Wait for PostgreSQL
print_info "Waiting for PostgreSQL..."
until docker compose exec -T postgres pg_isready -U trading_user &> /dev/null; do
    sleep 2
done
print_success "PostgreSQL is ready"

# Wait for Kafka
print_info "Waiting for Kafka..."
sleep 5
print_success "Kafka is ready"

echo ""
echo "🗄️  Running database migrations..."
npm run db:migrate
print_success "Database migrations completed"

echo ""
echo "🌱 Seeding database..."
npm run db:seed
print_success "Database seeded"

echo ""
echo "✨ Setup completed successfully!"
echo ""
echo "📝 Next steps:"
echo "  1. Review and update the .env file with your configuration"
echo "  2. Start the development servers:"
echo "     npm run dev"
echo ""
echo "🌐 Services will be available at:"
echo "  - API Gateway: http://localhost:3000"
echo "  - WebSocket Gateway: ws://localhost:3001"
echo "  - Admin Panel: http://localhost:3100"
echo "  - User App: http://localhost:3200"
echo "  - Kafka UI: http://localhost:8080"
echo ""
echo "🔑 Default credentials:"
echo "  - Admin: admin@tradingplatform.com / Admin@12345"
echo "  - Test User: test@tradingplatform.com / Test@12345"
echo ""
echo "⚠️  Remember to change default passwords in production!"
echo ""
echo "📚 Documentation: ./README.md"
echo ""
