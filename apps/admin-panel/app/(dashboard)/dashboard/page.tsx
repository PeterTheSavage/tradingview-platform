import { auth } from '@/auth';
import Link from 'next/link';

async function getDashboardStats() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
  
  try {
    const response = await fetch(`${apiUrl}/api/v1/admin/stats`, {
      cache: 'no-store',
    });
    
    if (!response.ok) {
      return null;
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return null;
  }
}

export default async function DashboardPage() {
  const session = await auth();
  const stats = await getDashboardStats();

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold">Admin Panel</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-700">{session?.user?.email}</span>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-4">Dashboard</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-sm text-gray-600">Total Users</div>
              <div className="text-3xl font-bold">{stats?.totalUsers || 0}</div>
            </div>
            
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-sm text-gray-600">Active Traders</div>
              <div className="text-3xl font-bold">{stats?.activeTraders || 0}</div>
            </div>
            
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-sm text-gray-600">Total Volume (24h)</div>
              <div className="text-3xl font-bold">${stats?.volume24h?.toLocaleString() || 0}</div>
            </div>
            
            <div className="bg-white p-6 rounded-lg shadow">
              <div className="text-sm text-gray-600">Open Positions</div>
              <div className="text-3xl font-bold">{stats?.openPositions || 0}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link href="/dashboard/symbols" className="block bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
            <h3 className="text-lg font-semibold mb-2">Symbol Management</h3>
            <p className="text-gray-600 text-sm">Manage trading pairs, enable/disable symbols, sync from Bybit</p>
          </Link>

          <Link href="/dashboard/leverage" className="block bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
            <h3 className="text-lg font-semibold mb-2">Leverage Tiers</h3>
            <p className="text-gray-600 text-sm">Configure leverage limits and margin requirements</p>
          </Link>

          <Link href="/dashboard/fees" className="block bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
            <h3 className="text-lg font-semibold mb-2">Fee Management</h3>
            <p className="text-gray-600 text-sm">Set maker/taker fees and tier structures</p>
          </Link>

          <Link href="/dashboard/ai-config" className="block bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
            <h3 className="text-lg font-semibold mb-2">AI Configuration</h3>
            <p className="text-gray-600 text-sm">Configure AI service settings and test connection</p>
          </Link>

          <Link href="/dashboard/users" className="block bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
            <h3 className="text-lg font-semibold mb-2">User Management</h3>
            <p className="text-gray-600 text-sm">View and manage user accounts, KYC status, limits</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
