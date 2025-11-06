'use client';

import { useState } from 'react';

interface Insight {
  analysis: string;
  sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  confidence: number;
  keyPoints: string[];
  timestamp: string;
}

export default function AIInsightsPage() {
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [insight, setInsight] = useState<Insight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchInsight = async () => {
    setLoading(true);
    setError('');
    setInsight(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/ai/insights/${symbol}`, {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Failed to fetch AI insights');
      }

      const data = await response.json();
      setInsight(data);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'BULLISH':
        return 'text-green-500';
      case 'BEARISH':
        return 'text-red-500';
      default:
        return 'text-yellow-500';
    }
  };

  const getSentimentBg = (sentiment: string) => {
    switch (sentiment) {
      case 'BULLISH':
        return 'bg-green-900 bg-opacity-20 border-green-500';
      case 'BEARISH':
        return 'bg-red-900 bg-opacity-20 border-red-500';
      default:
        return 'bg-yellow-900 bg-opacity-20 border-yellow-500';
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <h1 className="text-2xl font-bold">AI Market Insights</h1>

        {/* Input Form */}
        <div className="bg-gray-800 rounded-lg p-6">
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-sm text-gray-400 mb-2">Symbol</label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                className="w-full bg-gray-700 rounded px-4 py-2"
                placeholder="BTCUSDT"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={fetchInsight}
                disabled={loading || !symbol}
                className="px-6 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Analyzing...' : 'Get Insights'}
              </button>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-900 bg-opacity-20 border border-red-500 rounded-lg p-4">
            <p className="text-red-500">{error}</p>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="bg-gray-800 rounded-lg p-12 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            <p className="mt-4 text-gray-400">AI is analyzing market data...</p>
          </div>
        )}

        {/* Insight Result */}
        {insight && !loading && (
          <div className="space-y-6">
            {/* Sentiment Badge */}
            <div className={`rounded-lg p-6 border-2 ${getSentimentBg(insight.sentiment)}`}>
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-xl font-bold">Market Sentiment</h2>
                  <p className="text-sm text-gray-400 mt-1">
                    {new Date(insight.timestamp).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <div className={`text-3xl font-bold ${getSentimentColor(insight.sentiment)}`}>
                    {insight.sentiment}
                  </div>
                  <div className="text-sm text-gray-400 mt-1">
                    Confidence: {(insight.confidence * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            </div>

            {/* Analysis */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-lg font-bold mb-4">Analysis</h3>
              <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                {insight.analysis}
              </p>
            </div>

            {/* Key Points */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h3 className="text-lg font-bold mb-4">Key Points</h3>
              <ul className="space-y-3">
                {insight.keyPoints.map((point, index) => (
                  <li key={index} className="flex items-start">
                    <span className="text-blue-500 mr-3 mt-1">•</span>
                    <span className="text-gray-300">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Disclaimer */}
            <div className="bg-yellow-900 bg-opacity-20 border border-yellow-500 rounded-lg p-4">
              <p className="text-yellow-500 text-sm">
                <strong>Disclaimer:</strong> AI-generated insights are for informational purposes only 
                and should not be considered as financial advice. Always conduct your own research 
                and consult with a financial advisor before making investment decisions.
              </p>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!insight && !loading && !error && (
          <div className="bg-gray-800 rounded-lg p-12 text-center">
            <div className="text-6xl mb-4">🤖</div>
            <h3 className="text-xl font-bold mb-2">AI-Powered Market Analysis</h3>
            <p className="text-gray-400">
              Enter a symbol and click "Get Insights" to receive AI-generated market analysis, 
              sentiment predictions, and trading recommendations.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
