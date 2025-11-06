'use client';

import { useState, useEffect } from 'react';
import { useWebSocket } from '@/lib/websocket-provider';

interface Order {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT' | 'STOP' | 'STOP_LIMIT';
  status: 'PENDING' | 'OPEN' | 'FILLED' | 'PARTIALLY_FILLED' | 'CANCELLED' | 'REJECTED';
  qty: string;
  price?: string;
  stopPrice?: string;
  filledQty: string;
  avgFillPrice?: string;
  createdAt: string;
  updatedAt: string;
}

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState<'open' | 'history'>('open');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const { subscribe, unsubscribe, connected } = useWebSocket();

  useEffect(() => {
    fetchOrders();
  }, [activeTab]);

  useEffect(() => {
    if (!connected) return;

    const handleOrderUpdate = (data: any) => {
      setOrders((prev) => {
        const index = prev.findIndex((o) => o.id === data.id);
        if (index >= 0) {
          const updated = [...prev];
          updated[index] = { ...updated[index], ...data };
          return updated;
        } else if (activeTab === 'open' && ['PENDING', 'OPEN', 'PARTIALLY_FILLED'].includes(data.status)) {
          return [data, ...prev];
        }
        return prev;
      });
    };

    subscribe('order:update', handleOrderUpdate);

    return () => {
      unsubscribe('order:update', handleOrderUpdate);
    };
  }, [connected, activeTab, subscribe, unsubscribe]);

  const fetchOrders = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const status = activeTab === 'open' ? 'PENDING,OPEN,PARTIALLY_FILLED' : 'FILLED,CANCELLED,REJECTED';
      const response = await fetch(`${apiUrl}/api/v1/orders?status=${status}`, {
        credentials: 'include',
      });
      const data = await response.json();
      setOrders(data);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!confirm('Cancel this order?')) return;

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/orders/${orderId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      fetchOrders();
    } catch (error) {
      console.error('Error cancelling order:', error);
      alert('Failed to cancel order');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div>Loading orders...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold">Orders</h1>
          {!connected && (
            <span className="text-sm text-red-500">● Disconnected</span>
          )}
        </div>

        {/* Tabs */}
        <div className="flex space-x-2">
          <button
            onClick={() => setActiveTab('open')}
            className={`px-4 py-2 rounded ${
              activeTab === 'open'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            Open Orders ({orders.filter(o => ['PENDING', 'OPEN', 'PARTIALLY_FILLED'].includes(o.status)).length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded ${
              activeTab === 'history'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
            }`}
          >
            Order History
          </button>
        </div>

        {/* Orders Table */}
        <div className="bg-gray-800 rounded-lg overflow-hidden">
          {orders.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              {activeTab === 'open' ? 'No open orders' : 'No order history'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-gray-900">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Time</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Symbol</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Side</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Price</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Quantity</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Filled</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Status</th>
                    {activeTab === 'open' && (
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-400 uppercase">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-750">
                      <td className="px-4 py-3 text-sm text-gray-400">
                        {new Date(order.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">{order.symbol}</td>
                      <td className="px-4 py-3 text-sm">{order.type}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 text-xs rounded ${
                            order.side === 'BUY'
                              ? 'bg-green-900 text-green-300'
                              : 'bg-red-900 text-red-300'
                          }`}
                        >
                          {order.side}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-right">
                        {order.type === 'MARKET' ? 'Market' : `$${parseFloat(order.price || '0').toFixed(2)}`}
                      </td>
                      <td className="px-4 py-3 text-sm text-right">{order.qty}</td>
                      <td className="px-4 py-3 text-sm text-right">
                        {order.filledQty}
                        {order.avgFillPrice && (
                          <span className="text-xs text-gray-400 ml-1">
                            @ ${parseFloat(order.avgFillPrice).toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 text-xs rounded ${
                            order.status === 'FILLED'
                              ? 'bg-green-900 text-green-300'
                              : order.status === 'CANCELLED' || order.status === 'REJECTED'
                              ? 'bg-red-900 text-red-300'
                              : 'bg-yellow-900 text-yellow-300'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      {activeTab === 'open' && (
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleCancelOrder(order.id)}
                            className="text-xs text-red-500 hover:text-red-400"
                          >
                            Cancel
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
