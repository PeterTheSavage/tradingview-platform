const WebSocket = require('ws');

const PORT = 4002; // Market data service port
const wss = new WebSocket.Server({ port: PORT, host: '0.0.0.0' });

console.log(`📈 Market Data WebSocket Server running on ws://localhost:${PORT}`);

// Mock market data generator
class MarketDataGenerator {
  constructor() {
    this.symbols = {
      'BTCUSDT': { price: 43000, bid: 42990, ask: 43010, volume: 0 },
      'ETHUSDT': { price: 2200, bid: 2199, ask: 2201, volume: 0 }
    };
    this.clients = new Set();
    this.startBroadcast();
  }

  addClient(ws) {
    this.clients.add(ws);
    
    // Send initial data
    ws.send(JSON.stringify({
      type: 'market_data',
      data: Object.entries(this.symbols).map(([symbol, data]) => ({
        symbol,
        price: data.price,
        bid: data.bid,
        ask: data.ask,
        volume: data.volume,
        timestamp: Date.now()
      }))
    }));

    // Send connection status
    ws.send(JSON.stringify({
      type: 'connection_status',
      connected: true,
      timestamp: Date.now()
    }));
  }

  removeClient(ws) {
    this.clients.delete(ws);
  }

  generateRandomPrice(currentPrice, volatility = 0.001) {
    const change = (Math.random() - 0.5) * 2 * volatility;
    return currentPrice * (1 + change);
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
    });

    const message = JSON.stringify({
      type: 'market_data',
      data: Object.entries(this.symbols).map(([symbol, data]) => ({
        symbol,
        price: data.price,
        bid: data.bid,
        ask: data.ask,
        volume: data.volume,
        timestamp: Date.now()
      }))
    });

    // Broadcast to all clients
    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  startBroadcast() {
    // Broadcast every 1 second
    setInterval(() => this.broadcast(), 1000);
  }
}

const marketData = new MarketDataGenerator();

wss.on('connection', (ws, req) => {
  console.log(`📡 New market data connection from ${req.socket.remoteAddress}`);
  
  marketData.addClient(ws);

  ws.on('close', () => {
    console.log('❌ Market data client disconnected');
    marketData.removeClient(ws);
  });

  ws.on('error', (error) => {
    console.error('📡 Market data WebSocket error:', error);
    marketData.removeClient(ws);
  });

  // Handle client messages
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log('📡 Received message:', message);
      
      // Handle subscription requests
      if (message.type === 'subscribe') {
        ws.send(JSON.stringify({
          type: 'subscription确认',
          symbol: message.symbol,
          status: 'subscribed'
        }));
      }
    } catch (error) {
      console.error('📡 Error parsing message:', error);
    }
  });
});

wss.on('error', (error) => {
  console.error('📡 WebSocket server error:', error);
});

console.log(`🔗 Market data server ready for connections on port ${PORT}`);
