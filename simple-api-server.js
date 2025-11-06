const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3010;
const prisma = new PrismaClient();

// JWT secret (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';
const JWT_EXPIRES_IN = '24h';

// Enable CORS for the user app and admin panel
app.use(cors({
  origin: ['http://localhost:3100', 'http://localhost:3200', 'http://185.194.143.80:3100', 'http://185.194.143.80:3200'],
  credentials: true
}));

app.use(express.json());

// Authentication endpoints
app.post('/api/v1/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        accounts: {
          include: {
            balances: true
          }
        }
      }
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Check if user is active
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ message: 'Account is not active' });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    // Return user data (without password hash)
    const { passwordHash, twoFactorSecret, ...userData } = user;
    
    res.json({
      token,
      user: userData
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/v1/auth/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        accounts: {
          include: {
            balances: true
          }
        }
      }
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { passwordHash, twoFactorSecret, ...userData } = user;
    res.json(userData);
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    console.error('Auth me error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Mock markets endpoint
app.get('/api/v1/markets', (req, res) => {
  res.json([
    {
      symbol: 'BTCUSDT',
      name: 'Bitcoin/USDT',
      baseCoin: 'BTC',
      quoteCoin: 'USDT'
    },
    {
      symbol: 'ETHUSDT', 
      name: 'Ethereum/USDT',
      baseCoin: 'ETH',
      quoteCoin: 'USDT'
    }
  ]);
});

// Mock candles endpoint
app.get('/api/v1/market/candles/:symbol', (req, res) => {
  const { symbol } = req.params;
  const { interval = '1m', limit = 500 } = req.query;
  
  // Generate mock candle data
  const candles = [];
  const basePrice = symbol === 'BTCUSDT' ? 43000 : 2200;
  const now = Date.now();
  
  for (let i = 0; i < limit; i++) {
    const timestamp = now - (limit - i) * 60000; // 1 minute intervals
    const price = basePrice + (Math.random() - 0.5) * 1000;
    
    candles.push([
      timestamp,
      price.toString(),
      (price + Math.random() * 100).toString(),
      (price - Math.random() * 100).toString(),
      price.toString(),
      Math.random() * 100
    ]);
  }
  
  res.json(candles);
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Mock API Server running on http://localhost:${PORT}`);
  console.log(`📚 Markets endpoint: http://localhost:${PORT}/api/v1/markets`);
  console.log(`📊 Candles endpoint: http://localhost:${PORT}/api/v1/market/candles/BTCUSDT`);
});
