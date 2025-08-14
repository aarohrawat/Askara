'use client';

import { useState, useEffect } from 'react';
import { Bot, ArrowLeft, Activity, TrendingUp, AlertTriangle, Users, DollarSign, Zap } from 'lucide-react';
import Link from 'next/link';
import PredictiveCharts from '@/components/PredictiveCharts';

interface LiveMetrics {
  timestamp: string;
  revenue: {
    current: number;
    trend: number;
    prediction: number;
    confidence: number;
  };
  customers: {
    active: number;
    new: number;
    trend: number;
  };
  orders: {
    total: number;
    today: number;
  };
  segments: Record<string, number>;
  alerts: {
    critical: number;
    warning: number;
    info: number;
  };
  aiInsights: {
    businessStrategist: string;
    sqlArchitect: string;
    dataScientist: string;
    confidence: number;
  };
  status: {
    aiEngine: string;
    database: string;
    monitoring: string;
    multiExpert: string;
  };
}

export default function LiveDashboard() {
  const [metrics, setMetrics] = useState<LiveMetrics | null>(null);
  const [isLive, setIsLive] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLiveData = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/dashboard/live');
      const result = await response.json();
      
      if (result.success) {
        setMetrics(result.data);
        setLastUpdate(new Date());
        setError(null);
      } else {
        setError('Failed to fetch live data');
      }
    } catch (err) {
      setError('Connection error - check if backend is running');
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveData();

    if (!isLive) return;

    const interval = setInterval(fetchLiveData, 10000);
    return () => clearInterval(interval);
  }, [isLive]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Activity className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900">Loading Live Intelligence...</h2>
          <p className="text-gray-600">Connecting to your AI business analyst</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900">Connection Error</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button 
            onClick={fetchLiveData}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-4">
              <Link 
                href="/" 
                className="flex items-center gap-2 text-gray-600 hover:text-blue-600"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </Link>
              <div className="flex items-center gap-2">
                <Bot className="w-8 h-8 text-blue-600" />
                <h1 className="text-2xl font-bold text-gray-900">Askara</h1>
                <span className="text-sm bg-green-100 text-green-800 px-2 py-1 rounded-full flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Live Intelligence + AI Predictions
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsLive(!isLive)}
                className={`px-4 py-2 rounded-lg font-medium ${
                  isLive 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {isLive ? '�� Live' : '⏸️ Paused'}
              </button>
              <span className="text-sm text-gray-500">
                Last update: {lastUpdate.toLocaleTimeString()}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Activity className="w-8 h-8 text-red-500" />
            <h2 className="text-3xl font-bold text-gray-900">Live Business Intelligence + AI Predictions</h2>
            <div className="flex items-center gap-2 text-green-600">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="font-semibold">Real-Time + Predictive Analytics</span>
            </div>
          </div>
          <p className="text-gray-600 text-lg">
            Multi-expert AI analyzing your live business data with 30-day predictive forecasts
          </p>
        </div>

        <div className="mb-8">
          <PredictiveCharts />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-lg border p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <DollarSign className="w-6 h-6 text-green-500" />
                <h3 className="font-semibold text-gray-900">Live Revenue</h3>
              </div>
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-gray-900">
                ${metrics.revenue.current.toLocaleString()}
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-green-500" />
                <span className="text-green-600 font-medium">
                  {metrics.revenue.trend > 0 ? '+' : ''}{metrics.revenue.trend.toFixed(1)}%
                </span>
                <span className="text-gray-500">vs yesterday</span>
              </div>
              <div className="text-sm text-gray-600">
                AI Predicted: ${metrics.revenue.prediction.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-lg border p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-6 h-6 text-blue-500" />
                <h3 className="font-semibold text-gray-900">Live Customers</h3>
              </div>
              <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-gray-900">
                {metrics.customers.active.toLocaleString()}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-blue-600 font-medium">
                  +{metrics.customers.new} new today
                </span>
              </div>
              <div className="text-sm text-gray-600">
                Orders: {metrics.orders.total}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-lg border p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bot className="w-6 h-6 text-purple-500" />
                <h3 className="font-semibold text-gray-900">AI Experts</h3>
              </div>
              <div className="w-3 h-3 bg-purple-500 rounded-full animate-pulse"></div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Business Strategist</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">SQL Architect</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-600">Data Scientist</span>
              </div>
              <div className="text-lg font-bold text-purple-600">
                {(metrics.aiInsights.confidence * 100).toFixed(0)}% Confidence
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-lg border p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-orange-500" />
                <h3 className="font-semibold text-gray-900">Live Alerts</h3>
              </div>
              <div className="w-3 h-3 bg-orange-500 rounded-full animate-pulse"></div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-red-600 font-medium">Critical</span>
                <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-sm">
                  {metrics.alerts.critical}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-orange-600 font-medium">Warning</span>
                <span className="bg-orange-100 text-orange-800 px-2 py-1 rounded-full text-sm">
                  {metrics.alerts.warning}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-blue-600 font-medium">Info</span>
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-sm">
                  {metrics.alerts.info}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
