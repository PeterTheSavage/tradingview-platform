'use client';

import { useState, useEffect } from 'react';
import { useWebSocket } from '@/lib/websocket-provider';

interface Position {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  size: string;
  entryPrice: string;
  markPrice: string;
  liquidationPrice: string;
  unrealizedPnl: string;
  unrealizedPnlPercent: string;
  leverage: number;
}

interface Balance {
  currency: string;
  available: string;
  locked: string;
  total: string;
}

export default function PortfolioPage() {
  const [positions, setPositions] = useState<Position[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [loading, setLoading] = useState(true);
  const { subscribe, unsubscribe, connected } = useWebSocket();

  useEffect(() => {
    fetchPortfolio();
  }, []);

  useEffect(() => {
    if (!connected) return;

    const handlePositionUpdate = (data: any) => {
      setPositions((prev) =>
        prev.map((pos) => (pos.id === data.id ? { ...pos, ...data } : pos))
      );
    };

    const handleBalanceUpdate = (data: any) => {
      setBalances((prev) =>
        prev.map((bal) => (bal.currency === data.currency ? { ...bal, ...data } : bal))
      );
    };

    subscribe('position:update', handlePositionUpdate);
    subscribe('balance:update', handleBalanceUpdate);

    return () => {
      unsubscribe('position:update', handlePositionUpdate);
      unsubscribe('balance:update', handleBalanceUpdate);
    };
  }, [connected, subscribe, unsubscribe]);

  const fetchPortfolio = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const [positionsRes, balancesRes] = await Promise.all([
        fetch(`${apiUrl}/api/v1/positions`, { credentials: 'include' }),
        fetch(`${apiUrl}/api/v1/balances`, { credentials: 'include' }),
      ]);

      const positionsData = await positionsRes.json();
      const balancesData = await balancesRes.json();

      setPositions(positionsData);
      setBalances(balancesData);
    } catch (error) {
      console.error('Error fetching portfolio:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClosePosition = async (positionId: string) => {
    if (!confirm('Close this position at market price?')) return;

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/positions/${positionId}/close`, {
        method: 'POST',
        credentials: 'include',
      });
      fetchPortfolio();
    } catch (error) {
      console.error('Error closing position:', error);
      alert('Failed to close position');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div>Loading portfolio...</div>
      </div>
    );
  }

  const totalEquity = balances.reduce((sum, bal) => sum + parseFloat(bal.total), 0);
  const totalUnrealizedPnl = positions.reduce(
    (sum, pos) => sum + parseFloat(pos.unrealizedPnl),
    0
  );

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold">Portfolio</h1>
          {!connected && (
            <span className="text-sm text-red-500">● Disconnected</span>
          )}
        </div>

        {/* Account Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="text-sm text-gray-400">Total Equity</div>
            <div className="text-2xl font-bold mt-2">${totalEquity.toFixed(2)}</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="text-sm text-gray-400">Unrealized P&L</div>
            <div
              className={`text-2xl font-bold mt-2 ${
                totalUnrealizedPnl >= 0 ? 'text-green-500' : 'text-red-500'
              }`}
            >
              ${totalUnrealizedPnl.toFixed(2)}
            </div>
          </div>
          <div className="bg-gray-800 rounded-lg p-6">
            <div className="text-sm text-gray-400">Open Positions</div>
            <div className="text-2xl font-bold mt-2">{positions.length}</div>
          </div>
        </div>

        {/* Positions */}
        <div className="bg-gray-800 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-gray-700">
            <h2 className="text-lg font-bold">Open Positions</h2>
          </div>
          {positions.length === 0 ? (
            <div className="p-8 text-center text-gray-400">No open positions</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-gray-900">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Symbol</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Side</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Size</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Entry</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Mark</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Liq. Price</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Unrealized P&L</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-400 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {positions.map((position) => (
                    <tr key={position.id} className="hover:bg-gray-750">
                      <td className="px-4 py-3 text-sm font-medium">{position.symbol}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 text-xs rounded ${
                            position.side === 'LONG'
                              ? 'bg-green-900 text-green-300'
                              : 'bg-red-900 text-red-300'
                          }`}
                        >
                          {position.side}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-right">{position.size} {position.leverage}x</td>
                      <td className="px-4 py-3 text-sm text-right">${parseFloat(position.entryPrice).toFixed(2)}</td>
                      <td className="px-4 py-3 text-sm text-right">${parseFloat(position.markPrice).toFixed(2)}</td>
                      <td className="px-4 py-3 text-sm text-right text-yellow-500">
                        ${parseFloat(position.liquidationPrice).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right">
                        <div
                          className={
                            parseFloat(position.unrealizedPnl) >= 0 ? 'text-green-500' : 'text-red-500'
                          }
                        >
                          ${parseFloat(position.unrealizedPnl).toFixed(2)}
                          <span className="text-xs ml-1">
                            ({position.unrealizedPnlPercent}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => handleClosePosition(position.id)}
                          className="text-xs text-red-500 hover:text-red-400"
                        >
                          Close
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Balances */}
        <div className="bg-gray-800 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-gray-700">
            <h2 className="text-lg font-bold">Balances</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase">Currency</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Available</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Locked</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {balances.map((balance) => (
                  <tr key={balance.currency} className="hover:bg-gray-750">
                    <td className="px-4 py-3 text-sm font-medium">{balance.currency}</td>
                    <td className="px-4 py-3 text-sm text-right">{parseFloat(balance.available).toFixed(4)}</td>
                    <td className="px-4 py-3 text-sm text-right text-yellow-500">
                      {parseFloat(balance.locked).toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium">
                      {parseFloat(balance.total).toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
