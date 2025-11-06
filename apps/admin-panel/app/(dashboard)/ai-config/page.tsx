'use client';

import { useState, useEffect } from 'react';

interface AIConfig {
  id: string;
  apiUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  maxTokens: number;
}

export default function AIConfigPage() {
  const [config, setConfig] = useState<AIConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [formData, setFormData] = useState({
    apiUrl: '',
    model: '',
    apiKey: '',
    temperature: 0.7,
    maxTokens: 2000,
  });

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/admin/ai-config`);
      const data = await response.json();
      setConfig(data);
      if (data) {
        setFormData({
          apiUrl: data.apiUrl,
          model: data.model,
          apiKey: '********', // Don't show actual key
          temperature: data.temperature,
          maxTokens: data.maxTokens,
        });
      }
    } catch (error) {
      console.error('Error fetching AI config:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const url = config
        ? `${apiUrl}/api/v1/admin/ai-config/${config.id}`
        : `${apiUrl}/api/v1/admin/ai-config`;
      const method = config ? 'PATCH' : 'POST';

      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      alert('AI configuration saved successfully');
      fetchConfig();
    } catch (error) {
      console.error('Error saving AI config:', error);
      alert('Failed to save configuration');
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(`${apiUrl}/api/v1/admin/ai-config/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = await response.json();
      setTestResult({
        success: response.ok,
        message: result.message || (response.ok ? 'Connection successful!' : 'Connection failed'),
      });
    } catch (error) {
      setTestResult({
        success: false,
        message: 'Failed to test connection: ' + (error as Error).message,
      });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">AI Service Configuration</h1>

        <div className="bg-white rounded-lg shadow p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2">API URL</label>
              <input
                type="url"
                value={formData.apiUrl}
                onChange={(e) => setFormData({ ...formData, apiUrl: e.target.value })}
                className="w-full border rounded px-3 py-2"
                placeholder="https://api.openai.com/v1"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                The base URL for the AI service API
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Model</label>
              <input
                type="text"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                className="w-full border rounded px-3 py-2"
                placeholder="gpt-4"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                The model identifier (e.g., gpt-4, claude-3-opus)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">API Key</label>
              <input
                type="password"
                value={formData.apiKey}
                onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                className="w-full border rounded px-3 py-2"
                placeholder="Enter API key"
                required={!config}
              />
              <p className="text-xs text-gray-500 mt-1">
                {config ? 'Leave blank to keep current key' : 'Your API key will be encrypted'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Temperature</label>
                <input
                  type="number"
                  value={formData.temperature}
                  onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                  className="w-full border rounded px-3 py-2"
                  min="0"
                  max="2"
                  step="0.1"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  0.0 - 2.0 (higher = more creative)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Max Tokens</label>
                <input
                  type="number"
                  value={formData.maxTokens}
                  onChange={(e) => setFormData({ ...formData, maxTokens: parseInt(e.target.value) })}
                  className="w-full border rounded px-3 py-2"
                  min="100"
                  max="8000"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Maximum response length
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
              >
                Save Configuration
              </button>
              <button
                type="button"
                onClick={testConnection}
                disabled={testing}
                className="px-6 py-2 border border-blue-600 text-blue-600 rounded hover:bg-blue-50 disabled:opacity-50"
              >
                {testing ? 'Testing...' : 'Test Connection'}
              </button>
            </div>

            {testResult && (
              <div
                className={`p-4 rounded ${
                  testResult.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
                }`}
              >
                <p className="font-medium">{testResult.success ? '✓ Success' : '✗ Failed'}</p>
                <p className="text-sm mt-1">{testResult.message}</p>
              </div>
            )}
          </form>
        </div>

        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="font-medium text-blue-900 mb-2">Configuration Tips</h3>
          <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
            <li>Use a lower temperature (0.3-0.7) for more consistent trading insights</li>
            <li>Increase max tokens for more detailed analyses</li>
            <li>Test the connection after updating to ensure the service is reachable</li>
            <li>API keys are stored securely and encrypted in the database</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
