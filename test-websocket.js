const io = require('socket.io-client');

console.log('🧪 Testing WebSocket connection...');

const socket = io('http://localhost:3001', {
  transports: ['websocket', 'polling'],
  reconnection: true
});

socket.on('connect', () => {
  console.log('✅ Connected to WebSocket server');
  console.log('📡 Socket ID:', socket.id);
  
  // Test subscription
  socket.emit('subscribe', { channels: ['ticker'] });
});

socket.on('connected', (data) => {
  console.log('✅ Received connected event:', data);
});

socket.on('ticker', (data) => {
  console.log('📈 Received ticker data:', data);
});

socket.on('subscription确认', (data) => {
  console.log('✅ Subscription confirmed:', data);
});

socket.on('connect_error', (error) => {
  console.error('❌ Connection error:', error);
  console.error('Error details:', error.message, error.description, error.context, error.type);
});

socket.on('disconnect', (reason) => {
  console.log('❌ Disconnected:', reason);
});

// Close after 10 seconds
setTimeout(() => {
  console.log('🏁 Test completed, disconnecting...');
  socket.disconnect();
  process.exit(0);
}, 10000);
