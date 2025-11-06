'use client';

import { useState, useEffect } from 'react';

interface FeeTier {
  id: string;
  tierName: string;
  min30dVolume: string;
  makerFee: string;
  takerFee: string;
}

interface WithdrawalFee {
  id: string;
  coin: string;
  fee: string;
  minWithdrawal: string;
}

export default function FeesPage() {
  const [feeTiers, setFeeTiers] = useState<FeeTier[]>([]);
  const [withdrawalFees, setWithdrawalFees] = useState<WithdrawalFee[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'trading' | 'withdrawal'>('trading');
  
  // Calculator state
  const [calcVolume, setCalcVolume] = useState('');
  const [calcAmount, setCalcAmount] = useState('');
  const [calcResult, setCalcResult] = useState<{ maker: string; taker: string } | null>(null);

  useEffect(() => {
    fetchFees();
  }, []);

  const fetchFees = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const [tiersRes, withdrawalRes] = await Promise.all([
        fetch(`${apiUrl}/api/v1/admin/fee-tiers`),
        fetch(`${apiUrl}/api/v1/admin/withdrawal-fees`),
      ]);
      const tiers = await tiersRes.json();
      const withdrawal = await withdrawalRes.json();
      setFeeTiers(tiers);
      setWithdrawalFees(withdrawal);
    } catch (error) {
      console.error('Error fetching fees:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateFees = () => {
    const volume = parseFloat(calcVolume) || 0;
    const amount = parseFloat(calcAmount) || 0;
    
    // Find applicable tier
    const tier = feeTiers
      .sort((a, b) => parseFloat(b.min30dVolume) - parseFloat(a.min30dVolume))
      .find(t => volume >= parseFloat(t.min30dVolume));
    
    if (tier && amount > 0) {
      const makerFee = (amount * parseFloat(tier.makerFee)).toFixed(4);
      const takerFee = (amount * parseFloat(tier.takerFee)).toFixed(4);
      setCalcResult({ maker: makerFee, taker: takerFee });
    } else {
      setCalcResult(null);
    }
  };

  const handleUpdateTier = async (id: string, data: Partial<FeeTier>) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/admin/fee-tiers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      fetchFees();
    } catch (error) {
      console.error('Error updating fee tier:', error);
    }
  };

  const handleUpdateWithdrawalFee = async (id: string, data: Partial<WithdrawalFee>) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      await fetch(`${apiUrl}/api/v1/admin/withdrawal-fees/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      fetchFees();
    } catch (error) {
      console.error('Error updating withdrawal fee:', error);
    }
  };

  if (loading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Fee Management</h1>

        {/* Tabs */}
        <div className="flex space-x-2 mb-6">
          <button
            onClick={() => setActiveTab('trading')}
            className={`px-4 py-2 rounded ${
              activeTab === 'trading' ? 'bg-blue-600 text-white' : 'bg-white'
            }`}
          >
            Trading Fees
          </button>
          <button
            onClick={() => setActiveTab('withdrawal')}
            className={`px-4 py-2 rounded ${
              activeTab === 'withdrawal' ? 'bg-blue-600 text-white' : 'bg-white'
            }`}
          >
            Withdrawal Fees
          </button>
        </div>

        {activeTab === 'trading' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Trading Fee Tiers */}
            <div className="lg:col-span-2 bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tier</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">30d Volume</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Maker Fee</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Taker Fee</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {feeTiers.map((tier) => (
                    <tr key={tier.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{tier.tierName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">${tier.min30dVolume}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">{(parseFloat(tier.makerFee) * 100).toFixed(3)}%</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">{(parseFloat(tier.takerFee) * 100).toFixed(3)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Fee Calculator */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-bold mb-4">Fee Calculator</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">30d Volume (USD)</label>
                  <input
                    type="text"
                    value={calcVolume}
                    onChange={(e) => setCalcVolume(e.target.value)}
                    className="w-full border rounded px-3 py-2"
                    placeholder="100000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Trade Amount (USD)</label>
                  <input
                    type="text"
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(e.target.value)}
                    className="w-full border rounded px-3 py-2"
                    placeholder="1000"
                  />
                </div>
                <button
                  onClick={calculateFees}
                  className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  Calculate
                </button>
                {calcResult && (
                  <div className="mt-4 p-4 bg-gray-50 rounded">
                    <div className="text-sm">
                      <div className="flex justify-between mb-2">
                        <span>Maker Fee:</span>
                        <span className="font-bold">${calcResult.maker}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Taker Fee:</span>
                        <span className="font-bold">${calcResult.taker}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'withdrawal' && (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Coin</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Withdrawal Fee</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Min Withdrawal</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {withdrawalFees.map((fee) => (
                  <tr key={fee.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">{fee.coin}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{fee.fee}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{fee.minWithdrawal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
