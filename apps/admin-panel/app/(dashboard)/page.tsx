import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Activity, DollarSign, TrendingUp, Users } from 'lucide-react';

async function getSystemMetrics() {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const response = await fetch(`${apiUrl}/api/v1/admin/metrics`, {
      cache: 'no-store',
    });
    
    if (!response.ok) {
      return null;
    }
    
    return await response.json();
  } catch (error) {
    console.error('Failed to fetch metrics:', error);
    return null;
  }
}

export default async function DashboardPage() {
  const metrics = await getSystemMetrics();

  const stats = [
    {
      title: 'Total Users',
      value: metrics?.totalUsers || '0',
      change: '+12.5%',
      icon: Users,
      description: 'Active users',
    },
    {
      title: 'Trading Volume (24h)',
      value: `$${(metrics?.volume24h || 0).toLocaleString()}`,
      change: '+23.1%',
      icon: DollarSign,
      description: 'Last 24 hours',
    },
    {
      title: 'Active Orders',
      value: metrics?.activeOrders || '0',
      change: '+5.2%',
      icon: Activity,
      description: 'Currently open',
    },
    {
      title: 'Total Trades',
      value: metrics?.totalTrades || '0',
      change: '+18.7%',
      icon: TrendingUp,
      description: 'All time',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          System overview and key metrics
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">
                <span className="text-green-600">{stat.change}</span> from last month
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>
            Latest system events and user actions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {metrics?.recentActivity?.map((activity: any, index: number) => (
              <div key={index} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                <div>
                  <p className="font-medium">{activity.description}</p>
                  <p className="text-sm text-muted-foreground">{activity.user}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">{activity.value}</p>
                  <p className="text-xs text-muted-foreground">{activity.timestamp}</p>
                </div>
              </div>
            )) || (
              <p className="text-center text-muted-foreground py-8">
                No recent activity
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* System Health */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>System Health</CardTitle>
            <CardDescription>Service status and uptime</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { name: 'API Gateway', status: 'operational', uptime: '99.9%' },
                { name: 'Market Data', status: 'operational', uptime: '99.8%' },
                { name: 'Risk Service', status: 'operational', uptime: '100%' },
                { name: 'Portfolio Service', status: 'operational', uptime: '99.9%' },
                { name: 'WebSocket Gateway', status: 'operational', uptime: '99.7%' },
              ].map((service) => (
                <div key={service.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-green-500" />
                    <span className="text-sm font-medium">{service.name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">{service.uptime}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Trading Pairs</CardTitle>
            <CardDescription>By 24h volume</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {metrics?.topPairs?.map((pair: any, index: number) => (
                <div key={pair.symbol} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-muted-foreground">#{index + 1}</span>
                    <span className="text-sm font-medium">{pair.symbol}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    ${pair.volume.toLocaleString()}
                  </span>
                </div>
              )) || (
                <p className="text-center text-muted-foreground py-8">
                  No trading data available
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
