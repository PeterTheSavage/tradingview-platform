'use client';

import { useState, useEffect } from 'react';
import { useWebSocket } from '@/lib/websocket-provider';
import TradingChart from '@/components/chart/trading-chart';
import Orderbook from '@/components/orderbook/orderbook';
import OrderForm from '@/components/order-entry/order-form';

interface Market {
  symbol: string;
  name: string;
  lastPrice: string;
  change24h: string;
}

export default function TradingPage() {
  const [selectedMarket, setSelectedMarket] = useState('BTCUSDT');
  const [markets, setMarkets] = useState<Market[]>([]);
  const { subscribe, unsubscribe, emit, connected } = useWebSocket();

  useEffect(() => {
    // Fetch markets list
    const fetchMarkets = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
        const response = await fetch(`${apiUrl}/api/v1/markets`);
        const data = await response.json();
        setMarkets(data);
      } catch (error) {
        console.error('Error fetching markets:', error);
      }
    };

    fetchMarkets();
  }, []);

  useEffect(() => {
    if (!connected) return;

    // Subscribe to ticker updates
    const handleTicker = (data: any) => {
      setMarkets(prev => prev.map(m => 
        m.symbol === data.symbol 
          ? { ...m, lastPrice: data.price, change24h: data.change24h }
          : m
      ));
    };

    subscribe('ticker', handleTicker);
    emit('subscribe', { channels: ['ticker'] });

    return () => {
      unsubscribe('ticker', handleTicker);
      emit('unsubscribe', { channels: ['ticker'] });
    };
  }, [connected, subscribe, unsubscribe, emit]);

  return (
    <div className="h-screen flex bg-gray-900 text-white">
      {/* Left Sidebar - Market List */}
      <div className="w-64 bg-gray-800 border-r border-gray-700 overflow-y-auto">
        <div className="p-4">
          <h2 className="text-lg font-bold mb-4">Markets</h2>
          <div className="space-y-1">
            {markets.map((market) => (
              <button
                key={market.symbol}
                onClick={() => setSelectedMarket(market.symbol)}
                className={`w-full text-left p-3 rounded ${
                  selectedMarket === market.symbol
                    ? 'bg-blue-600'
                    : 'hover:bg-gray-700'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className="font-medium">{market.symbol}</span>
                  <span className={parseFloat(market.change24h) >= 0 ? 'text-green-500' : 'text-red-500'}>
                    {market.change24h}%
                  </span>
                </div>
                <div className="text-sm text-gray-400">${market.lastPrice}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Top Bar */}
        <div className="h-16 bg-gray-800 border-b border-gray-700 flex items-center px-6">
          <h1 className="text-xl font-bold">{selectedMarket}</h1>
          <div className="ml-auto flex items-center space-x-4">
            <span className={`text-sm ${connected ? 'text-green-500' : 'text-red-500'}`}>
              {connected ? '● Connected' : '● Disconnected'}
            </span>
          </div>
        </div>

        {/* Chart and Order Entry */}
        <div className="flex-1 flex">
          {/* Chart Area */}
          <div className="flex-1 bg-gray-900 p-4">
            <TradingChart symbol={selectedMarket} />
          </div>

          {/* Right Sidebar - Orderbook and Order Entry */}
          <div className="w-96 bg-gray-800 border-l border-gray-700 flex flex-col">
            {/* Orderbook */}
            <div className="flex-1 border-b border-gray-700 overflow-hidden">
              <Orderbook symbol={selectedMarket} />
            </div>

            {/* Order Entry Form */}
            <OrderForm symbol={selectedMarket} />
          </div>
        </div>
      </div>
    </div>
  );
}
