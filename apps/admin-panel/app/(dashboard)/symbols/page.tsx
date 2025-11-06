'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { RefreshCw, Search, Plus, Edit } from 'lucide-react';
import { fetchSymbols, syncFromBybit, toggleSymbolStatus } from './actions';

export default function SymbolsPage() {
  const [symbols, setSymbols] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadSymbols();
  }, []);

  const loadSymbols = async () => {
    setLoading(true);
    try {
      const data = await fetchSymbols();
      setSymbols(data);
    } catch (error) {
      console.error('Failed to load symbols:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncFromBybit();
      await loadSymbols();
    } catch (error) {
      console.error('Failed to sync symbols:', error);
    } finally {
      setSyncing(false);
    }
  };

  const handleToggleStatus = async (symbolId: string, currentStatus: boolean) => {
    try {
      await toggleSymbolStatus(symbolId, !currentStatus);
      await loadSymbols();
    } catch (error) {
      console.error('Failed to toggle symbol status:', error);
    }
  };

  const filteredSymbols = symbols.filter((symbol) =>
    symbol.symbol.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Symbols Management</h1>
          <p className="text-muted-foreground">
            Manage trading pairs and sync from Bybit
          </p>
        </div>
        <Button onClick={handleSync} disabled={syncing}>
          <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing...' : 'Sync from Bybit'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Trading Symbols</CardTitle>
              <CardDescription>
                {filteredSymbols.length} symbols available
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search symbols..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-64"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">Loading symbols...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium">Symbol</th>
                    <th className="text-left py-3 px-4 font-medium">Name</th>
                    <th className="text-left py-3 px-4 font-medium">Type</th>
                    <th className="text-left py-3 px-4 font-medium">Status</th>
                    <th className="text-right py-3 px-4 font-medium">Min Order</th>
                    <th className="text-right py-3 px-4 font-medium">Max Leverage</th>
                    <th className="text-right py-3 px-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSymbols.map((symbol) => (
                    <tr key={symbol.id} className="border-b hover:bg-muted/50">
                      <td className="py-3 px-4 font-medium">{symbol.symbol}</td>
                      <td className="py-3 px-4">{symbol.name}</td>
                      <td className="py-3 px-4">
                        <Badge variant="outline">{symbol.type}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={symbol.isActive ? 'default' : 'secondary'}>
                          {symbol.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">{symbol.minOrderQty}</td>
                      <td className="py-3 px-4 text-right">{symbol.maxLeverage}x</td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleStatus(symbol.id, symbol.isActive)}
                          >
                            {symbol.isActive ? 'Disable' : 'Enable'}
                          </Button>
                          <Button size="sm" variant="ghost">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredSymbols.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">No symbols found</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
