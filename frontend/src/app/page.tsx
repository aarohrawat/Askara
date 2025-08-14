'use client';

import { Bot, Database, Zap, Shield, TrendingUp, Users, ArrowRight, Play, Activity } from 'lucide-react';
import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-2">
              <Bot className="w-8 h-8 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">Askara</h1>
              <span className="text-sm bg-blue-100 text-blue-800 px-2 py-1 rounded-full">Enterprise AI</span>
            </div>
            <nav className="flex items-center gap-6">
              <a href="#features" className="text-gray-600 hover:text-blue-600">Features</a>
              <a href="#demo" className="text-gray-600 hover:text-blue-600">Demo</a>
              <Link 
                href="/dashboard" 
                className="flex items-center gap-2 text-gray-600 hover:text-blue-600"
              >
                <Activity className="w-4 h-4" />
                Live Dashboard
              </Link>
              <Link 
                href="/chat" 
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
              >
                Try Askara <ArrowRight className="w-4 h-4" />
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-6xl font-bold text-gray-900 mb-6">
            The World's First
            <span className="text-blue-600"> AI Business Analyst</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-4xl mx-auto">
            Get instant strategic insights from your data through natural conversation. 
            Multi-expert AI reasoning provides executive-level analysis in seconds, not hours.
          </p>
          
          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link 
              href="/chat" 
              className="bg-blue-600 text-white px-8 py-4 rounded-lg font-semibold hover:bg-blue-700 flex items-center gap-2 text-lg"
            >
              <Bot className="w-5 h-5" />
              Start Analyzing Now
            </Link>
            <Link 
              href="/dashboard" 
              className="bg-green-600 text-white px-8 py-4 rounded-lg font-semibold hover:bg-green-700 flex items-center gap-2 text-lg"
            >
              <Activity className="w-5 h-5" />
              Live Intelligence Dashboard
            </Link>
            <button className="border-2 border-blue-600 text-blue-600 px-8 py-4 rounded-lg font-semibold hover:bg-blue-50 flex items-center gap-2 text-lg">
              <Play className="w-5 h-5" />
              Watch Demo
            </button>
          </div>

          {/* Revolutionary Claims */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-1 rounded-lg inline-block mb-12">
            <div className="bg-white text-gray-900 px-8 py-4 rounded-lg">
              <p className="text-lg font-medium">🚀 Revolutionary: Multi-Expert AI • Real-Time Analysis • Live Intelligence Dashboard</p>
            </div>
          </div>

          {/* Feature highlights */}
          <div className="flex flex-wrap justify-center gap-6">
            <div className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-sm">
              <Zap className="w-5 h-5 text-yellow-500" />
              <span className="font-medium">Zero Configuration</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-sm">
              <Database className="w-5 h-5 text-green-500" />
              <span className="font-medium">Any Database</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-sm">
              <Activity className="w-5 h-5 text-red-500" />
              <span className="font-medium">Live Intelligence</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-sm">
              <Shield className="w-5 h-5 text-blue-500" />
              <span className="font-medium">Enterprise Security</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-6 py-3 rounded-full shadow-sm">
              <TrendingUp className="w-5 h-5 text-purple-500" />
              <span className="font-medium">Predictive Intelligence</span>
            </div>
          </div>
        </div>
      </section>

      {/* Rest of your homepage content stays the same... */}
      {/* Just keeping the header changes for now */}
    </div>
  );
}
