'use client';

import { useState, useEffect } from 'react';

interface LeverageTier {
  id: string;
  assetId: string;
  symbol: string;
  minNotional: string;
  maxNotional: string;
  maxLeverage: number;
  maintenanceMarginRate: string;
}

export default function LeveragePage() {
  const [tiers, setTiers] = useState<LeverageTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    assetId: '',
    minNotional: '',
    maxNotional: '',
    maxLeverage: 1,
    maintenanceMarginRate: '',
  });

  useEffect(() => {
    fetchTiers();
  }, []);

  const fetchTiers = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/admin/leverage-tiers`);
      const data = await response.json();
      setTiers(data);
    } catch (error) {
      console.error('Error fetching leverage tiers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const url = editingId
        ? `${apiUrl}/api/v1/admin/leverage-tiers/${editingId}`
        : `${apiUrl}/api/v1/admin/leverage-tiers`;
      const method = editingId ? 'PATCH' : 'POST';

      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      fetchTiers();
      resetForm();
    } catch (error) {
      console.error('Error saving tier:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this tier?')) return;
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/admin/leverage-tiers/${id}`, {
        method: 'DELETE',
      });
      fetchTiers();
    } catch (error) {
      console.error('Error deleting tier:', error);
    }
  };

  const handleEdit = (tier: LeverageTier) => {
    setEditingId(tier.id);
    setFormData({
      assetId: tier.assetId,
      minNotional: tier.minNotional,
      maxNotional: tier.maxNotional,
      maxLeverage: tier.maxLeverage,
      maintenanceMarginRate: tier.maintenanceMarginRate,
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      assetId: '',
      minNotional: '',
      maxNotional: '',
      maxLeverage: 1,
      maintenanceMarginRate: '',
    });
  };

  if (loading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Leverage Tier Management</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-bold mb-4">
              {editingId ? 'Edit Tier' : 'Create Tier'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Asset ID</label>
                <input
                  type="text"
                  value={formData.assetId}
                  onChange={(e) => setFormData({ ...formData, assetId: e.target.value })}
                  className="w-full border rounded px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Min Notional</label>
                <input
                  type="text"
                  value={formData.minNotional}
                  onChange={(e) => setFormData({ ...formData, minNotional: e.target.value })}
                  className="w-full border rounded px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Max Notional</label>
                <input
                  type="text"
                  value={formData.maxNotional}
                  onChange={(e) => setFormData({ ...formData, maxNotional: e.target.value })}
                  className="w-full border rounded px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Max Leverage</label>
                <input
                  type="number"
                  value={formData.maxLeverage}
                  onChange={(e) => setFormData({ ...formData, maxLeverage: parseInt(e.target.value) })}
                  className="w-full border rounded px-3 py-2"
                  min="1"
                  max="125"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">MMR (%)</label>
                <input
                  type="text"
                  value={formData.maintenanceMarginRate}
                  onChange={(e) => setFormData({ ...formData, maintenanceMarginRate: e.target.value })}
                  className="w-full border rounded px-3 py-2"
                  placeholder="0.005"
                  required
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  {editingId ? 'Update' : 'Create'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2 border rounded hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Table */}
          <div className="lg:col-span-2 bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Symbol</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notional Range</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Max Leverage</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">MMR</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {tiers.map((tier) => (
                  <tr key={tier.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{tier.symbol}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      ${tier.minNotional} - ${tier.maxNotional}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{tier.maxLeverage}x</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{tier.maintenanceMarginRate}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                      <button
                        onClick={() => handleEdit(tier)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(tier.id)}
                        className="text-red-600 hover:text-red-800"
                      >
                        Delete
                      </button>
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
