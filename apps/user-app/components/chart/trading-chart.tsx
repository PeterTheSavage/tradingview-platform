'use client';

import { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, CandlestickData, UTCTimestamp } from 'lightweight-charts';
import { useWebSocket } from '@/lib/websocket-provider';

interface TradingChartProps {
  symbol: string;
}

export default function TradingChart({ symbol }: TradingChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const [loading, setLoading] = useState(true);
  const { marketConnected, subscribeMarket, unsubscribeMarket, emitMarket } = useWebSocket();
  const updateDebounce = useRef<NodeJS.Timeout | null>(null);
  const pendingCandle = useRef<any>(null);
  const [interval] = useState('1m'); // Default to 1-minute candles

  // Initialize chart and fetch historical data
  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { color: '#1f2937' },
        textColor: '#d1d5db',
      },
      grid: {
        vertLines: { color: '#374151' },
        horzLines: { color: '#374151' },
      },
      width: chartContainerRef.current.clientWidth,
      height: 500,
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    chartRef.current = chart;
    candlestickSeriesRef.current = candlestickSeries;

    // Fetch historical data
    fetchHistoricalData(symbol, candlestickSeries);

    // Handle resize
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [symbol]);

  // Subscribe to live candle updates
  useEffect(() => {
    if (!marketConnected || !candlestickSeriesRef.current) return;

    const channelName = `candles:${interval}`;

    // Subscribe to candle updates using emitMarket
    emitMarket('subscribe', {
      symbol,
      channels: [channelName],
    });

    // Handle candle snapshot (historical data)
    const handleSnapshot = (data: any) => {
      if (data.symbol !== symbol || data.interval !== interval) return;

      const candleData: CandlestickData[] = data.candles
        .map((candle: any) => ({
          time: Math.floor(candle.openTime / 1000) as UTCTimestamp,
          open: parseFloat(candle.open),
          high: parseFloat(candle.high),
          low: parseFloat(candle.low),
          close: parseFloat(candle.close),
        }))
        .sort((a: CandlestickData, b: CandlestickData) => a.time - b.time);

      if (candleData.length > 0 && candlestickSeriesRef.current) {
        candlestickSeriesRef.current.setData(candleData);
        setLoading(false);
      }
    };

    // Handle real-time candle updates
    const handleCandleUpdate = (data: any) => {
      if (data.symbol !== symbol || data.interval !== interval) return;
      if (data.data?.type !== 'candle_update') return;

      const candle = data.data.data;
      pendingCandle.current = {
        time: Math.floor(candle.openTime / 1000) as UTCTimestamp,
        open: parseFloat(candle.open),
        high: parseFloat(candle.high),
        low: parseFloat(candle.low),
        close: parseFloat(candle.close),
      };

      // Debounce updates to 250ms
      if (!updateDebounce.current) {
        updateDebounce.current = setTimeout(() => {
          if (pendingCandle.current && candlestickSeriesRef.current) {
            candlestickSeriesRef.current.update(pendingCandle.current);
            pendingCandle.current = null;
          }
          updateDebounce.current = null;
        }, 250);
      }
    };

    subscribeMarket(`${channelName}_snapshot`, handleSnapshot);
    subscribeMarket(channelName, handleCandleUpdate);

    return () => {
      unsubscribeMarket(`${channelName}_snapshot`, handleSnapshot);
      unsubscribeMarket(channelName, handleCandleUpdate);
      if (updateDebounce.current) {
        clearTimeout(updateDebounce.current);
      }
      emitMarket('unsubscribe', { symbol, channels: [channelName] });
    };
  }, [symbol, interval, marketConnected, emitMarket, subscribeMarket, unsubscribeMarket]);

  const fetchHistoricalData = async (symbol: string, series: ISeriesApi<'Candlestick'>) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3010';
      const response = await fetch(
        `${apiUrl}/api/v1/market/candles/${symbol}?interval=1m&limit=500`
      );
      const data = await response.json();

      const candleData: CandlestickData[] = data
        .filter((candle: any) => {
          // Filter out invalid candles
          if (Array.isArray(candle)) {
            return candle[0] && !isNaN(candle[0]) && candle[1] && candle[2] && candle[3] && candle[4];
          } else {
            return candle.timestamp && !isNaN(candle.timestamp) && candle.open && candle.high && candle.low && candle.close;
          }
        })
        .map((candle: any) => {
          // Handle both array format [timestamp, open, high, low, close, volume] 
          // and object format { timestamp, open, high, low, close }
          if (Array.isArray(candle)) {
            return {
              time: Math.floor(candle[0] / 1000) as UTCTimestamp,
              open: parseFloat(candle[1]),
              high: parseFloat(candle[2]),
              low: parseFloat(candle[3]),
              close: parseFloat(candle[4]),
            };
          } else {
            return {
              time: Math.floor((candle.timestamp || candle.time) / 1000) as UTCTimestamp,
              open: parseFloat(candle.open),
              high: parseFloat(candle.high),
              low: parseFloat(candle.low),
              close: parseFloat(candle.close),
            };
          }
        })
        .sort((a: CandlestickData, b: CandlestickData) => a.time - b.time); // Ensure ascending order by time

      series.setData(candleData);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching historical data:', error);
      setLoading(false);
    }
  };

  return (
    <div className="relative w-full h-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-800 bg-opacity-75 z-10">
          <div className="text-white">Loading chart...</div>
        </div>
      )}
      <div ref={chartContainerRef} className="w-full h-full" />
      {!marketConnected && (
        <div className="absolute top-2 right-2 bg-red-600 text-white text-xs px-2 py-1 rounded">
          Disconnected
        </div>
      )}
    </div>
  );
}
