'use client';

import { useState } from 'react';

interface OrderFormProps {
  symbol: string;
  onOrderPlaced?: () => void;
}

type OrderType = 'MARKET' | 'LIMIT' | 'STOP' | 'STOP_LIMIT';
type Side = 'BUY' | 'SELL';

export default function OrderForm({ symbol, onOrderPlaced }: OrderFormProps) {
  const [orderType, setOrderType] = useState<OrderType>('LIMIT');
  const [side, setSide] = useState<Side>('BUY');
  const [price, setPrice] = useState('');
  const [stopPrice, setStopPrice] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      
      const orderData: any = {
        symbol,
        side, // Already uppercase: BUY | SELL
        type: orderType, // Already uppercase: MARKET | LIMIT | STOP | STOP_LIMIT
        quantity: amount, // Use 'quantity' not 'qty'
        timeInForce: orderType === 'MARKET' ? 'IOC' : 'GTC', // Market orders use IOC, others GTC
      };

      if (orderType === 'LIMIT' || orderType === 'STOP_LIMIT') {
        orderData.price = price;
      }

      if (orderType === 'STOP' || orderType === 'STOP_LIMIT') {
        orderData.stopPrice = stopPrice;
      }

      const response = await fetch(`${apiUrl}/api/v1/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(orderData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to place order');
      }

      // Reset form
      setPrice('');
      setStopPrice('');
      setAmount('');
      
      if (onOrderPlaced) {
        onOrderPlaced();
      }

      alert(`Order placed successfully!`);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const calculateTotal = () => {
    if (orderType === 'MARKET') return 'Market';
    if (!price || !amount) return '0.00';
    return (parseFloat(price) * parseFloat(amount)).toFixed(2);
  };

  return (
    <div className="p-4">
      <h3 className="text-sm font-bold mb-4">Place Order</h3>

      {/* Order Type Tabs */}
      <div className="grid grid-cols-4 gap-1 mb-4">
        {[{key: 'LIMIT', label: 'Limit'}, {key: 'MARKET', label: 'Market'}, {key: 'STOP', label: 'Stop'}, {key: 'STOP_LIMIT', label: 'Stop Limit'}].map(({key, label}) => (
          <button
            key={key}
            onClick={() => setOrderType(key as OrderType)}
            className={`py-2 text-xs rounded ${
              orderType === key
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Buy/Sell Tabs */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <button
          onClick={() => setSide('BUY')}
          className={`py-2 rounded font-medium ${
            side === 'BUY'
              ? 'bg-green-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          Buy
        </button>
        <button
          onClick={() => setSide('SELL')}
          className={`py-2 rounded font-medium ${
            side === 'SELL'
              ? 'bg-red-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          Sell
        </button>
      </div>

      {/* Order Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        {(orderType === 'STOP' || orderType === 'STOP_LIMIT') && (
          <div>
            <label className="text-xs text-gray-400">Stop Price</label>
            <input
              type="text"
              value={stopPrice}
              onChange={(e) => setStopPrice(e.target.value)}
              className="w-full bg-gray-700 rounded px-3 py-2 mt-1 text-sm"
              placeholder="0.00"
              required
            />
          </div>
        )}

        {(orderType === 'LIMIT' || orderType === 'STOP_LIMIT') && (
          <div>
            <label className="text-xs text-gray-400">Limit Price</label>
            <input
              type="text"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full bg-gray-700 rounded px-3 py-2 mt-1 text-sm"
              placeholder="0.00"
              required
            />
          </div>
        )}

        <div>
          <label className="text-xs text-gray-400">Amount</label>
          <input
            type="text"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-gray-700 rounded px-3 py-2 mt-1 text-sm"
            placeholder="0.00"
            required
          />
        </div>

        <div>
          <label className="text-xs text-gray-400">Total</label>
          <input
            type="text"
            value={calculateTotal()}
            className="w-full bg-gray-600 rounded px-3 py-2 mt-1 text-sm"
            disabled
            readOnly
          />
        </div>

        {error && (
          <div className="text-xs text-red-500 bg-red-900 bg-opacity-20 p-2 rounded">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3 rounded font-medium ${
            side === 'BUY'
              ? 'bg-green-600 hover:bg-green-700'
              : 'bg-red-600 hover:bg-red-700'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {loading ? 'Placing Order...' : `Place ${side} Order`}
        </button>
      </form>

      <div className="mt-4 text-xs text-gray-400 space-y-1">
        <div className="flex justify-between">
          <span>Available:</span>
          <span>-- USDT</span>
        </div>
        <div className="flex justify-between">
          <span>Max {side}:</span>
          <span>--</span>
        </div>
      </div>
    </div>
  );
}
