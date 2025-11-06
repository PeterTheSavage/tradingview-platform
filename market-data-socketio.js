const { Server } = require('socket.io');
const http = require('http');

const PORT = 3001; // WebSocket gateway port as expected by the app
const server = http.createServer();
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:3200', 'http://185.194.143.80:3200'],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

console.log(`📡 Market Data Socket.IO Server running on http://localhost:${PORT}`);

// Mock market data generator
class MarketDataGenerator {
  constructor() {
    this.symbols = {
      'BTCUSDT': { price: 43000, bid: 42990, ask: 43010, volume: 0, change24h: 2.5 },
      'ETHUSDT': { price: 2200, bid: 2199, ask: 2201, volume: 0, change24h: -1.2 }
    };
    this.clients = new Set();
    this.startBroadcast();
  }

  generateRandomPrice(currentPrice, volatility = 0.001) {
    const change = (Math.random() - 0.5) * 2 * volatility;
    return currentPrice * (1 + change);
  }

  generateRandomChange() {
    return (Math.random() - 0.5) * 10; // Random change between -5% and +5%
  }

  broadcast() {
    if (this.clients.size === 0) return;

    // Update prices
    Object.keys(this.symbols).forEach(symbol => {
      const data = this.symbols[symbol];
      const newPrice = this.generateRandomPrice(data.price);
      const spread = newPrice * 0.0002; // 0.02% spread
      
      data.price = newPrice;
      data.bid = newPrice - spread / 2;
      data.ask = newPrice + spread / 2;
      data.volume += Math.random() * 10;
      data.change24h = this.generateRandomChange();
    });

    const tickerData = Object.entries(this.symbols).map(([symbol, data]) => ({
      symbol,
      price: data.price.toFixed(2),
      bid: data.bid.toFixed(2),
      ask: data.ask.toFixed(2),
      volume: data.volume.toFixed(2),
      change24h: data.change24h.toFixed(2),
      timestamp: Date.now()
    }));

    // Broadcast to all clients
    this.clients.forEach(client => {
      if (client.connected) {
        client.emit('ticker', tickerData);
      }
    });
  }

  startBroadcast() {
    // Broadcast every 2 seconds
    setInterval(() => this.broadcast(), 2000);
  }

  addClient(socket) {
    this.clients.add(socket);
    
    // Send initial data
    const initialData = Object.entries(this.symbols).map(([symbol, data]) => ({
      symbol,
      price: data.price.toFixed(2),
      bid: data.bid.toFixed(2),
      ask: data.ask.toFixed(2),
      volume: data.volume.toFixed(2),
      change24h: data.change24h.toFixed(2),
      timestamp: Date.now()
    }));
    
    socket.emit('ticker', initialData);
    socket.emit('connection_status', { connected: true, timestamp: Date.now() });
  }

  removeClient(socket) {
    this.clients.delete(socket);
  }
}

const marketData = new MarketDataGenerator();

io.on('connection', (socket) => {
  console.log(`📡 New market data connection: ${socket.id}`);
  
  marketData.addClient(socket);

  socket.on('subscribe', (data) => {
    console.log(`📡 Client ${socket.id} subscribed to:`, data);
    socket.emit('subscription确认', { 
      channels: data.channels, 
      status: 'subscribed',
      timestamp: Date.now()
    });
  });

  socket.on('unsubscribe', (data) => {
    console.log(`📡 Client ${socket.id} unsubscribed from:`, data);
    socket.emit('unsubscription确认', { 
      channels: data.channels, 
      status: 'unsubscribed',
      timestamp: Date.now()
    });
  });

  socket.on('ping', () => {
    socket.emit('pong', { timestamp: Date.now() });
  });

  socket.on('disconnect', (reason) => {
    console.log(`❌ Client ${socket.id} disconnected: ${reason}`);
    marketData.removeClient(socket);
  });

  socket.on('error', (error) => {
    console.error(`📡 Socket error for ${socket.id}:`, error);
    marketData.removeClient(socket);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🔗 Market data Socket.IO server ready for connections on port ${PORT}`);
});
