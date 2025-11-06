'use client';

import { useState, useEffect } from 'react';

interface Asset {
  id: string;
  symbol: string;
  name: string;
  enabled: boolean;
  minOrderSize: string;
  maxOrderSize: string;
  tickSize: string;
  stepSize: string;
  maxLeverage: number;
}

export default function SymbolsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    fetchAssets();
  }, []);

  const fetchAssets = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/admin/assets`);
      const data = await response.json();
      setAssets(data);
    } catch (error) {
      console.error('Error fetching assets:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleAsset = async (id: string, enabled: boolean) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/admin/assets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !enabled }),
      });
      fetchAssets();
    } catch (error) {
      console.error('Error toggling asset:', error);
    }
  };

  const syncFromBybit = async () => {
    setSyncing(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/admin/assets/sync`, {
        method: 'POST',
      });
      alert('Sync completed successfully');
      fetchAssets();
    } catch (error) {
      console.error('Error syncing from Bybit:', error);
      alert('Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Symbol Management</h1>
          <button
            onClick={syncFromBybit}
            disabled={syncing}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
          >
            {syncing ? 'Syncing...' : 'Sync from Bybit'}
          </button>
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Symbol</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Max Leverage</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Min Size</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {assets.map((asset) => (
                <tr key={asset.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{asset.symbol}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.maxLeverage}x</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">{asset.minOrderSize}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs rounded ${
                      asset.enabled ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {asset.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <button
                      onClick={() => toggleAsset(asset.id, asset.enabled)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      {asset.enabled ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
