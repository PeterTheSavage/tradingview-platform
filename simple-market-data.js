const { Server } = require('socket.io');
const http = require('http');

const PORT = 3011;
const server = http.createServer();
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

console.log(`📡 Market Data Server starting on port ${PORT}`);

// Create /market namespace
const marketNamespace = io.of('/market');

marketNamespace.on('connection', (socket) => {
  console.log(`✅ Client connected: ${socket.id}`);
  
  // Send immediate connection confirmation
  socket.emit('connected', { status: 'connected', id: socket.id });
  
  // Mock market data
  const mockData = {
    'BTCUSDT': { price: 43000, change: 2.5 },
    'ETHUSDT': { price: 2200, change: -1.2 }
  };
  
  // Send initial market data
  socket.emit('ticker', Object.entries(mockData).map(([symbol, data]) => ({
    symbol,
    price: data.price.toFixed(2),
    change24h: data.change.toFixed(2),
    timestamp: Date.now()
  })));

  // Handle subscriptions
  socket.on('subscribe', (data) => {
    console.log(`📡 Subscribe request:`, data);
    socket.emit('subscription确认', { status: 'subscribed' });
  });

  socket.on('unsubscribe', (data) => {
    console.log(`📡 Unsubscribe request:`, data);
  });

  // Handle ping/pong
  socket.on('ping', () => {
    socket.emit('pong', { timestamp: Date.now() });
  });

  socket.on('disconnect', (reason) => {
    console.log(`❌ Client disconnected: ${socket.id}, reason: ${reason}`);
  });

  socket.on('error', (error) => {
    console.error(`📡 Socket error: ${socket.id}`, error);
  });

  // Send periodic updates
  const interval = setInterval(() => {
    if (socket.connected) {
      // Update prices slightly
      Object.keys(mockData).forEach(symbol => {
        const change = (Math.random() - 0.5) * 100;
        mockData[symbol].price += change;
        mockData[symbol].change = (Math.random() - 0.5) * 5;
      });

      socket.emit('ticker', Object.entries(mockData).map(([symbol, data]) => ({
        symbol,
        price: data.price.toFixed(2),
        change24h: data.change.toFixed(2),
        timestamp: Date.now()
      })));
    } else {
      clearInterval(interval);
    }
  }, 3000);
});

// Create /user namespace (for authenticated user-specific data)
const userNamespace = io.of('/user');

userNamespace.on('connection', (socket) => {
  console.log(`✅ User connected: ${socket.id}`);
  
  // In a real implementation, you would verify the JWT token here
  // For now, just accept the connection
  socket.emit('connected', { status: 'connected', id: socket.id });
  
  socket.on('disconnect', (reason) => {
    console.log(`❌ User disconnected: ${socket.id}, reason: ${reason}`);
  });
  
  socket.on('error', (error) => {
    console.error(`📡 User socket error: ${socket.id}`, error);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Market Data Server ready on http://localhost:${PORT}`);
  console.log(`📡 Socket.IO endpoint: http://localhost:${PORT}/socket.io/`);
});

server.on('error', (error) => {
  console.error('❌ Server error:', error);
});

io.on('error', (error) => {
  console.error('❌ Socket.IO error:', error);
});
