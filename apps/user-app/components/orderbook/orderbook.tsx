'use client';

import { useEffect, useState, useRef } from 'react';
import { useWebSocket } from '@/lib/websocket-provider';

interface PriceLevel {
  price: string;
  quantity: string;
}

interface OrderbookLevel {
  price: string;
  size: string;
  total: string;
}

interface OrderbookState {
  bids: Map<string, PriceLevel>;
  asks: Map<string, PriceLevel>;
  sequence: number;
}

interface OrderbookProps {
  symbol: string;
}

export default function Orderbook({ symbol }: OrderbookProps) {
  const [orderbook, setOrderbook] = useState<OrderbookState>({
    bids: new Map(),
    asks: new Map(),
    sequence: 0,
  });
  const [displayBids, setDisplayBids] = useState<OrderbookLevel[]>([]);
  const [displayAsks, setDisplayAsks] = useState<OrderbookLevel[]>([]);
  const [spread, setSpread] = useState<string>('0');
  const { marketSocket, marketConnected, subscribeMarket, unsubscribeMarket } = useWebSocket();
  const updateThrottle = useRef<NodeJS.Timeout | null>(null);
  const pendingUpdates = useRef<any[]>([]);

  useEffect(() => {
    if (!marketConnected || !marketSocket || !symbol) return;

    // Subscribe to orderbook
    marketSocket.emit('subscribe', {
      symbol,
      channels: ['orderbook'],
    });

    // Handle snapshot
    const handleSnapshot = (data: any) => {
      if (data.symbol !== symbol) return;

      const newBids = new Map<string, PriceLevel>();
      const newAsks = new Map<string, PriceLevel>();

      data.bids?.forEach((level: any) => {
        newBids.set(level.price, { price: level.price, quantity: level.quantity });
      });

      data.asks?.forEach((level: any) => {
        newAsks.set(level.price, { price: level.price, quantity: level.quantity });
      });

      setOrderbook({
        bids: newBids,
        asks: newAsks,
        sequence: data.sequence || 0,
      });

      // Update display immediately for snapshot
      updateDisplay(newBids, newAsks);
    };

    // Handle delta updates
    const handleUpdate = (data: any) => {
      if (data.symbol !== symbol) return;

      pendingUpdates.current.push(data);

      // Throttle UI updates to 80ms
      if (!updateThrottle.current) {
        updateThrottle.current = setTimeout(() => {
          applyPendingUpdates();
          updateThrottle.current = null;
        }, 80);
      }
    };

    subscribeMarket('orderbook_snapshot', handleSnapshot);
    subscribeMarket('orderbook', handleUpdate);

    return () => {
      unsubscribeMarket('orderbook_snapshot', handleSnapshot);
      unsubscribeMarket('orderbook', handleUpdate);
      if (updateThrottle.current) {
        clearTimeout(updateThrottle.current);
      }
      marketSocket.emit('unsubscribe', { symbol, channels: ['orderbook'] });
    };
  }, [symbol, marketConnected, marketSocket]);

  const applyPendingUpdates = () => {
    if (pendingUpdates.current.length === 0) return;

    setOrderbook(prev => {
      let newBids = new Map(prev.bids);
      let newAsks = new Map(prev.asks);
      let newSequence = prev.sequence;

      // Apply all pending updates
      for (const update of pendingUpdates.current) {
        // Check sequence to prevent out-of-order updates
        if (update.sequence && update.sequence <= newSequence) {
          continue; // Skip old update
        }

        // Apply bid updates
        if (update.bids || update.data?.bids) {
          const bids = update.bids || update.data.bids;
          bids.forEach((level: any) => {
            if (parseFloat(level.quantity) === 0) {
              newBids.delete(level.price);
            } else {
              newBids.set(level.price, { price: level.price, quantity: level.quantity });
            }
          });
        }

        // Apply ask updates
        if (update.asks || update.data?.asks) {
          const asks = update.asks || update.data.asks;
          asks.forEach((level: any) => {
            if (parseFloat(level.quantity) === 0) {
              newAsks.delete(level.price);
            } else {
              newAsks.set(level.price, { price: level.price, quantity: level.quantity });
            }
          });
        }

        newSequence = update.sequence || newSequence;
      }

      pendingUpdates.current = [];

      // Update display
      updateDisplay(newBids, newAsks);

      return {
        bids: newBids,
        asks: newAsks,
        sequence: newSequence,
      };
    });
  };

  const updateDisplay = (bids: Map<string, PriceLevel>, asks: Map<string, PriceLevel>) => {
    // Sort and compute cumulative totals
    const sortedBids = Array.from(bids.values())
      .sort((a, b) => parseFloat(b.price) - parseFloat(a.price))
      .slice(0, 20);

    const sortedAsks = Array.from(asks.values())
      .sort((a, b) => parseFloat(a.price) - parseFloat(b.price))
      .slice(0, 20);

    // Compute cumulative totals
    let bidTotal = 0;
    const bidsWithTotal = sortedBids.map(level => {
      bidTotal += parseFloat(level.quantity);
      return {
        price: level.price,
        size: level.quantity,
        total: bidTotal.toFixed(4),
      };
    });

    let askTotal = 0;
    const asksWithTotal = sortedAsks.map(level => {
      askTotal += parseFloat(level.quantity);
      return {
        price: level.price,
        size: level.quantity,
        total: askTotal.toFixed(4),
      };
    });

    setDisplayBids(bidsWithTotal);
    setDisplayAsks(asksWithTotal.reverse());

    // Calculate spread
    if (sortedAsks.length > 0 && sortedBids.length > 0) {
      const bestBid = parseFloat(sortedBids[0].price);
      const bestAsk = parseFloat(sortedAsks[0].price);
      const spreadValue = bestAsk - bestBid;
      const spreadPercent = ((spreadValue / bestAsk) * 100).toFixed(4);
      setSpread(`${spreadValue.toFixed(2)} (${spreadPercent}%)`);
    }
  };

  const maxTotal = Math.max(
    ...displayBids.map((b) => parseFloat(b.total)),
    ...displayAsks.map((a) => parseFloat(a.total)),
    1 // Prevent division by zero
  );

  const getDepthPercentage = (total: string) => {
    return (parseFloat(total) / maxTotal) * 100;
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between p-3 border-b border-gray-700">
        <h3 className="text-sm font-bold">Order Book</h3>
        {!marketConnected && (
          <span className="text-xs text-red-500">Disconnected</span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="grid grid-cols-3 gap-2 px-3 py-2 text-xs text-gray-400 border-b border-gray-700">
          <div className="text-left">Price (USD)</div>
          <div className="text-right">Size</div>
          <div className="text-right">Total</div>
        </div>

        {/* Asks (Sells) */}
        <div className="relative">
          {displayAsks.map((ask, index) => (
            <div
              key={`ask-${index}`}
              className="relative grid grid-cols-3 gap-2 px-3 py-1 text-xs hover:bg-gray-800"
            >
              <div
                className="absolute inset-0 bg-red-900 opacity-20"
                style={{ width: `${getDepthPercentage(ask.total)}%` }}
              />
              <div className="text-red-500 relative z-10">{parseFloat(ask.price).toFixed(2)}</div>
              <div className="text-right relative z-10">{parseFloat(ask.size).toFixed(4)}</div>
              <div className="text-right text-gray-400 relative z-10">{ask.total}</div>
            </div>
          ))}
        </div>

        {/* Spread */}
        <div className="px-3 py-2 text-center text-sm border-y border-gray-700">
          <span className="text-gray-400">Spread: </span>
          <span className="text-yellow-500 font-medium">{spread}</span>
        </div>

        {/* Bids (Buys) */}
        <div className="relative">
          {displayBids.map((bid, index) => (
            <div
              key={`bid-${index}`}
              className="relative grid grid-cols-3 gap-2 px-3 py-1 text-xs hover:bg-gray-800"
            >
              <div
                className="absolute inset-0 bg-green-900 opacity-20"
                style={{ width: `${getDepthPercentage(bid.total)}%` }}
              />
              <div className="text-green-500 relative z-10">{parseFloat(bid.price).toFixed(2)}</div>
              <div className="text-right relative z-10">{parseFloat(bid.size).toFixed(4)}</div>
              <div className="text-right text-gray-400 relative z-10">{bid.total}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
