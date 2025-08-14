'use client';

import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { TrendingUp, Brain, Calendar, Target } from 'lucide-react';

interface PredictionData {
  timestamp: string;
  revenue: {
    historical: Array<{date: string; value: number; type: string}>;
    forecast: Array<{date: string; value: number; confidence: number; reasoning: string}>;
    insights: {
      trend: string;
      confidence: number;
      businessImpact: string;
      recommendation: string;
    };
  };
  customers: {
    historical: Array<{date: string; value: number; type: string}>;
    forecast: Array<{date: string; value: number; confidence: number; reasoning: string}>;
    insights: {
      trend: string;
      confidence: number;
      businessImpact: string;
      recommendation: string;
    };
  };
}

export default function PredictiveCharts() {
  const [predictions, setPredictions] = useState<PredictionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState<'revenue' | 'customers'>('revenue');

  useEffect(() => {
    fetchPredictions();
  }, []);

  const fetchPredictions = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/dashboard/predictions');
      const result = await response.json();
      
      if (result.success) {
        setPredictions(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch predictions:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-lg border p-8 text-center">
        <Brain className="w-12 h-12 text-purple-600 animate-pulse mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Generating AI Predictions...</h3>
        <p className="text-gray-600">Multi-expert analysis in progress</p>
      </div>
    );
  }

  if (!predictions) {
    return (
      <div className="bg-white rounded-lg shadow-lg border p-8 text-center">
        <Target className="w-12 h-12 text-red-600 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Prediction Error</h3>
        <p className="text-gray-600">Unable to generate forecasts</p>
      </div>
    );
  }

  const currentData = predictions[selectedMetric];
  
  // Combine historical and forecast data for chart
  const chartData = [
    ...currentData.historical.slice(-14).map(item => ({
      date: item.date,
      value: item.value,
      type: 'historical',
      confidence: 1.0
    })),
    ...currentData.forecast.slice(0, 14).map(item => ({
      date: item.date,
      value: item.value,
      type: 'forecast',
      confidence: item.confidence
    }))
  ];

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-4 border rounded-lg shadow-lg">
          <p className="font-semibold">{formatDate(label)}</p>
          <p className="text-blue-600">
            {selectedMetric === 'revenue' ? '$' : ''}{payload[0].value.toLocaleString()}
            {selectedMetric === 'customers' ? ' customers' : ''}
          </p>
          {data.type === 'forecast' && (
            <p className="text-sm text-gray-600 mt-1">
              Confidence: {(data.confidence * 100).toFixed(0)}%
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-lg shadow-lg border p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <TrendingUp className="w-6 h-6 text-purple-600" />
          <h3 className="text-xl font-bold text-gray-900">AI Predictive Analytics</h3>
          <div className="flex items-center gap-2 text-purple-600">
            <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
            <span className="text-sm font-medium">30-Day Forecast</span>
          </div>
        </div>
        
        {/* Metric Selector */}
        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setSelectedMetric('revenue')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedMetric === 'revenue'
                ? 'bg-white text-purple-600 shadow-sm'
                : 'text-gray-600 hover:text-purple-600'
            }`}
          >
            Revenue
          </button>
          <button
            onClick={() => setSelectedMetric('customers')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedMetric === 'customers'
                ? 'bg-white text-purple-600 shadow-sm'
                : 'text-gray-600 hover:text-purple-600'
            }`}
          >
            Customers
          </button>
        </div>
      </div>

      {/* Prediction Chart */}
      <div className="h-80 mb-6">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis 
              dataKey="date" 
              tickFormatter={formatDate}
              stroke="#666"
              fontSize={12}
            />
            <YAxis 
              stroke="#666"
              fontSize={12}
              tickFormatter={(value) => 
                selectedMetric === 'revenue' ? `$${value.toLocaleString()}` : value.toString()
              }
            />
            <Tooltip content={<CustomTooltip />} />
            
            {/* Historical Line */}
            <Line
              type="monotone"
              dataKey="value"
              stroke="#3b82f6"
              strokeWidth={3}
              dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
              connectNulls={false}
            />
            
            {/* Forecast Line */}
            <Line
              type="monotone"
              dataKey="value"
              stroke="#8b5cf6"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ fill: '#8b5cf6', strokeWidth: 2, r: 3 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* AI Insights Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Prediction Summary */}
        <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="w-5 h-5 text-purple-600" />
            <h4 className="font-semibold text-gray-900">AI Prediction Summary</h4>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Trend:</span>
              <span className={`font-semibold capitalize ${
                currentData.insights.trend === 'increasing' 
                  ? 'text-green-600' 
                  : currentData.insights.trend === 'decreasing'
                  ? 'text-red-600'
                  : 'text-yellow-600'
              }`}>
                {currentData.insights.trend}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Confidence:</span>
              <span className="font-semibold text-purple-600">
                {(currentData.insights.confidence * 100).toFixed(0)}%
              </span>
            </div>
            <div className="pt-2">
              <p className="text-sm text-gray-700">{currentData.insights.businessImpact}</p>
            </div>
          </div>
        </div>

        {/* Strategic Recommendation */}
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Target className="w-5 h-5 text-green-600" />
            <h4 className="font-semibold text-gray-900">Strategic Recommendation</h4>
          </div>
          <p className="text-sm text-gray-700 leading-relaxed">
            {currentData.insights.recommendation}
          </p>
          <div className="mt-3 pt-3 border-t border-green-200">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Calendar className="w-3 h-3" />
              <span>Generated: {new Date(predictions.timestamp).toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-6 pt-4 border-t border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-blue-500"></div>
          <span className="text-sm text-gray-600">Historical Data</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-purple-500" style={{ backgroundImage: 'repeating-linear-gradient(to right, #8b5cf6 0, #8b5cf6 5px, transparent 5px, transparent 10px)' }}></div>
          <span className="text-sm text-gray-600">AI Forecast</span>
        </div>
      </div>
    </div>
  );
}
