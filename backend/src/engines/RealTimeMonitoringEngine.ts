// src/engines/RealTimeMonitoringEngine.ts
import { Trino, BasicAuth } from 'trino-client';
import { SchemaDiscoveryEngine } from './SchemaDiscoveryEngine.js';
import OpenAI from 'openai';

interface MetricDefinition {
  id: string;
  name: string;
  description: string;
  query: string;
  alertThresholds: {
    critical: { operator: string; value: number };
    warning: { operator: string; value: number };
  };
  frequency: number; // minutes
  businessContext: string;
  enabled: boolean;
}

interface MetricValue {
  metricId: string;
  timestamp: Date;
  value: number;
  previousValue?: number;
  changePercent?: number;
  alertLevel: 'normal' | 'warning' | 'critical';
  anomalyScore?: number;
}

interface Alert {
  id: string;
  metricId: string;
  timestamp: Date;
  level: 'warning' | 'critical';
  message: string;
  currentValue: number;
  threshold: number;
  businessImpact: string;
  recommendedActions: string[];
  acknowledged: boolean;
}

interface AnomalyDetectionResult {
  isAnomaly: boolean;
  anomalyScore: number;
  explanation: string;
  confidence: number;
  historicalContext: string;
}

export class RealTimeMonitoringEngine {
  private trinoClient: any;
  private openai: OpenAI;
  private schemaDiscovery: SchemaDiscoveryEngine;
  private activeMetrics: Map<string, MetricDefinition> = new Map();
  private metricHistory: Map<string, MetricValue[]> = new Map();
  private activeAlerts: Map<string, Alert> = new Map();
  private monitoringIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor(
    trinoConfig: { server: string; catalog: string; schema: string; user: string },
    openaiApiKey: string,
    schemaDiscovery: SchemaDiscoveryEngine
  ) {
    this.trinoClient = Trino.create({
      server: trinoConfig.server,
      catalog: trinoConfig.catalog,
      schema: trinoConfig.schema,
      auth: new BasicAuth(trinoConfig.user),
    });
    this.openai = new OpenAI({ apiKey: openaiApiKey });
    this.schemaDiscovery = schemaDiscovery;
  }

  async initializeDefaultMetrics(): Promise<void> {
    console.log("🔧 Initializing default business metrics...");

    try {
      const schema = await this.schemaDiscovery.discoverSchema();
      const defaultMetrics = await this.generateDefaultMetrics(schema);

      for (const metric of defaultMetrics) {
        this.activeMetrics.set(metric.id, metric);
        console.log(`✅ Metric registered: ${metric.name}`);
      }

      console.log(`🎯 ${defaultMetrics.length} default metrics initialized`);
    } catch (error) {
      console.error("❌ Failed to initialize default metrics:", error);
    }
  }

  private async generateDefaultMetrics(schema: any): Promise<MetricDefinition[]> {
    const metrics: MetricDefinition[] = [];

    // Revenue Metrics
    const orderTable = schema.tables.find((t: any) => t.tableName.toLowerCase().includes('order'));
    if (orderTable) {
      const amountColumn = orderTable.columns.find((c: any) => 
        c.name.toLowerCase().includes('amount') || c.name.toLowerCase().includes('total')
      );
      const statusColumn = orderTable.columns.find((c: any) => c.name.toLowerCase().includes('status'));

      if (amountColumn && statusColumn) {
        metrics.push({
          id: 'daily_revenue',
          name: 'Daily Revenue',
          description: 'Total revenue from completed orders today',
          query: `SELECT SUM(${amountColumn.name}) FROM ${orderTable.tableName} WHERE ${statusColumn.name} = 'completed' AND DATE(created_at) = CURRENT_DATE`,
          alertThresholds: {
            critical: { operator: '<', value: 500 },
            warning: { operator: '<', value: 800 }
          },
          frequency: 60, // Check every hour
          businessContext: 'Critical revenue indicator for daily performance',
          enabled: true
        });

        metrics.push({
          id: 'hourly_order_count',
          name: 'Hourly Order Count',
          description: 'Number of orders in the last hour',
          query: `SELECT COUNT(*) FROM ${orderTable.tableName} WHERE created_at >= NOW() - INTERVAL '1' HOUR`,
          alertThresholds: {
            critical: { operator: '<', value: 1 },
            warning: { operator: '<', value: 3 }
          },
          frequency: 15, // Check every 15 minutes
          businessContext: 'Early indicator of sales pipeline health',
          enabled: true
        });
      }
    }

    // Customer Metrics
    const customerTable = schema.tables.find((t: any) => t.tableName.toLowerCase().includes('customer'));
    if (customerTable) {
      metrics.push({
        id: 'new_customers_today',
        name: 'New Customers Today',
        description: 'Number of customers acquired today',
        query: `SELECT COUNT(*) FROM ${customerTable.tableName} WHERE DATE(created_at) = CURRENT_DATE`,
        alertThresholds: {
          critical: { operator: '<', value: 1 },
          warning: { operator: '<', value: 3 }
        },
        frequency: 120, // Check every 2 hours
        businessContext: 'Customer acquisition performance indicator',
        enabled: true
      });
    }

    return metrics;
  }

  async startMonitoring(): Promise<void> {
    console.log("🚀 Starting real-time monitoring...");

    for (const [metricId, metric] of this.activeMetrics) {
      if (metric.enabled) {
        this.startMetricMonitoring(metric);
      }
    }

    console.log(`📊 Monitoring ${this.activeMetrics.size} metrics in real-time`);
  }

  private startMetricMonitoring(metric: MetricDefinition): void {
    const interval = setInterval(async () => {
      try {
        await this.checkMetric(metric);
      } catch (error) {
        console.error(`❌ Error checking metric ${metric.name}:`, error);
      }
    }, metric.frequency * 60 * 1000); // Convert minutes to milliseconds

    this.monitoringIntervals.set(metric.id, interval);
    console.log(`⏰ Started monitoring: ${metric.name} (every ${metric.frequency} minutes)`);
  }

  private async checkMetric(metric: MetricDefinition): Promise<void> {
    console.log(`🔍 Checking metric: ${metric.name}`);

    try {
      // Execute the metric query
      const iterator = await this.trinoClient.query(metric.query);
      let currentValue = 0;

      for await (const page of iterator) {
        if (page.data && page.data.length > 0) {
          currentValue = parseFloat(page.data[0][0]) || 0;
          break;
        }
      }

      // Get historical data for comparison
      const history = this.metricHistory.get(metric.id) || [];
      const previousValue = history.length > 0 ? history[history.length - 1].value : currentValue;
      const changePercent = previousValue !== 0 ? ((currentValue - previousValue) / previousValue) * 100 : 0;

      // Perform anomaly detection
      const anomalyResult = await this.detectAnomaly(metric, currentValue, history);

      // Determine alert level
      const alertLevel = this.determineAlertLevel(metric, currentValue);

      // Create metric value record
      const metricValue: MetricValue = {
        metricId: metric.id,
        timestamp: new Date(),
        value: currentValue,
        previousValue,
        changePercent,
        alertLevel,
        anomalyScore: anomalyResult.anomalyScore
      };

      // Store in history
      history.push(metricValue);
      if (history.length > 100) { // Keep last 100 readings
        history.shift();
      }
      this.metricHistory.set(metric.id, history);

      // Generate alerts if needed
      if (alertLevel !== 'normal' || anomalyResult.isAnomaly) {
        await this.generateAlert(metric, metricValue, anomalyResult);
      }

      console.log(`📈 ${metric.name}: ${currentValue} (${changePercent.toFixed(1)}% change, ${alertLevel})`);

    } catch (error) {
      console.error(`❌ Failed to check metric ${metric.name}:`, error);
    }
  }

  private async detectAnomaly(
    metric: MetricDefinition, 
    currentValue: number, 
    history: MetricValue[]
  ): Promise<AnomalyDetectionResult> {
    if (history.length < 5) {
      return {
        isAnomaly: false,
        anomalyScore: 0,
        explanation: 'Insufficient historical data for anomaly detection',
        confidence: 0.1,
        historicalContext: 'Building baseline data'
      };
    }

    // Calculate statistical measures
    const values = history.map(h => h.value);
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);

    // Z-score based anomaly detection
    const zScore = stdDev > 0 ? Math.abs(currentValue - mean) / stdDev : 0;
    const isAnomaly = zScore > 2.5; // Values more than 2.5 standard deviations away

    // Use AI for contextual analysis
    const aiAnalysis = await this.getAIAnomalyAnalysis(metric, currentValue, history, zScore);

    return {
      isAnomaly: isAnomaly || aiAnalysis.isAnomaly,
      anomalyScore: Math.max(zScore / 3, aiAnalysis.anomalyScore), // Normalize to 0-1
      explanation: aiAnalysis.explanation,
      confidence: 0.8,
      historicalContext: `Current: ${currentValue}, Average: ${mean.toFixed(2)}, StdDev: ${stdDev.toFixed(2)}`
    };
  }

  private async getAIAnomalyAnalysis(
    metric: MetricDefinition,
    currentValue: number,
    history: MetricValue[],
    zScore: number
  ): Promise<{ isAnomaly: boolean; anomalyScore: number; explanation: string }> {
    try {
      const recentValues = history.slice(-10).map(h => h.value);
      const prompt = `Analyze this business metric for anomalies:

Metric: ${metric.name} (${metric.description})
Current Value: ${currentValue}
Recent History: ${recentValues.join(', ')}
Z-Score: ${zScore.toFixed(2)}
Business Context: ${metric.businessContext}

Is this an anomaly that requires business attention? Consider:
1. Business seasonality and patterns
2. Operational significance of changes
3. Urgency for business action

Respond with JSON: {"isAnomaly": boolean, "anomalyScore": 0-1, "explanation": "brief reason"}`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: "You are a business intelligence analyst specializing in anomaly detection. Respond only with valid JSON." },
          { role: "user", content: prompt }
        ],
        max_tokens: 200
      });

      const result = JSON.parse(response.choices[0].message.content || '{"isAnomaly": false, "anomalyScore": 0, "explanation": "Unable to analyze"}');
      return result;

    } catch (error) {
      return {
        isAnomaly: false,
        anomalyScore: 0,
        explanation: 'AI analysis unavailable'
      };
    }
  }

  private determineAlertLevel(metric: MetricDefinition, value: number): 'normal' | 'warning' | 'critical' {
    const { critical, warning } = metric.alertThresholds;

    if (this.evaluateThreshold(value, critical)) {
      return 'critical';
    } else if (this.evaluateThreshold(value, warning)) {
      return 'warning';
    }
    return 'normal';
  }

  private evaluateThreshold(value: number, threshold: { operator: string; value: number }): boolean {
    switch (threshold.operator) {
      case '<': return value < threshold.value;
      case '>': return value > threshold.value;
      case '<=': return value <= threshold.value;
      case '>=': return value >= threshold.value;
      case '==': return value === threshold.value;
      default: return false;
    }
  }

  private async generateAlert(
    metric: MetricDefinition,
    metricValue: MetricValue,
    anomalyResult: AnomalyDetectionResult
  ): Promise<void> {
    const alertId = `${metric.id}_${Date.now()}`;
    const level = metricValue.alertLevel === 'normal' ? 'warning' : metricValue.alertLevel;

    // Use AI to generate business impact and recommendations
    const aiInsights = await this.generateAlertInsights(metric, metricValue, anomalyResult);

    const alert: Alert = {
      id: alertId,
      metricId: metric.id,
      timestamp: new Date(),
      level: level as 'warning' | 'critical',
      message: `${metric.name}: ${metricValue.value} (${anomalyResult.explanation})`,
      currentValue: metricValue.value,
      threshold: level === 'critical' ? metric.alertThresholds.critical.value : metric.alertThresholds.warning.value,
      businessImpact: aiInsights.businessImpact,
      recommendedActions: aiInsights.recommendedActions,
      acknowledged: false
    };

    this.activeAlerts.set(alertId, alert);

    console.log(`🚨 ${level.toUpperCase()} ALERT: ${alert.message}`);
    console.log(`💼 Business Impact: ${alert.businessImpact}`);
    console.log(`🎯 Recommended Actions: ${alert.recommendedActions.join(', ')}`);
  }

  private async generateAlertInsights(
    metric: MetricDefinition,
    metricValue: MetricValue,
    anomalyResult: AnomalyDetectionResult
  ): Promise<{ businessImpact: string; recommendedActions: string[] }> {
    try {
      const prompt = `Generate business insights for this alert:

Metric: ${metric.name}
Current Value: ${metricValue.value}
Previous Value: ${metricValue.previousValue}
Change: ${metricValue.changePercent?.toFixed(1)}%
Alert Level: ${metricValue.alertLevel}
Anomaly: ${anomalyResult.explanation}
Business Context: ${metric.businessContext}

Provide:
1. Business impact (1-2 sentences)
2. 3 specific recommended actions

Respond with JSON: {"businessImpact": "...", "recommendedActions": ["action1", "action2", "action3"]}`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: "You are a business analyst. Provide actionable insights in JSON format." },
          { role: "user", content: prompt }
        ],
        max_tokens: 300
      });

      const result = JSON.parse(response.choices[0].message.content || '{"businessImpact": "Metric requires attention", "recommendedActions": ["Monitor closely", "Investigate cause", "Take corrective action"]}');
      return result;

    } catch (error) {
      return {
        businessImpact: "Metric deviation detected - requires business attention",
        recommendedActions: ["Monitor metric closely", "Investigate underlying causes", "Consider corrective actions"]
      };
    }
  }

  // Public methods for API endpoints
  getActiveMetrics(): MetricDefinition[] {
    return Array.from(this.activeMetrics.values());
  }

  getMetricHistory(metricId: string, limit: number = 50): MetricValue[] {
    const history = this.metricHistory.get(metricId) || [];
    return history.slice(-limit);
  }

  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values()).filter(alert => !alert.acknowledged);
  }

  acknowledgeAlert(alertId: string): boolean {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.acknowledged = true;
      console.log(`✅ Alert acknowledged: ${alert.message}`);
      return true;
    }
    return false;
  }

  addCustomMetric(metric: MetricDefinition): void {
    this.activeMetrics.set(metric.id, metric);
    if (metric.enabled) {
      this.startMetricMonitoring(metric);
    }
    console.log(`➕ Custom metric added: ${metric.name}`);
  }

  stopMonitoring(): void {
    for (const [metricId, interval] of this.monitoringIntervals) {
      clearInterval(interval);
    }
    this.monitoringIntervals.clear();
    console.log("🛑 Real-time monitoring stopped");
  }

  getMonitoringStatus(): {
    activeMetrics: number;
    totalAlerts: number;
    unacknowledgedAlerts: number;
    monitoringUptime: string;
  } {
    return {
      activeMetrics: this.activeMetrics.size,
      totalAlerts: this.activeAlerts.size,
      unacknowledgedAlerts: Array.from(this.activeAlerts.values()).filter(a => !a.acknowledged).length,
      monitoringUptime: "Real-time monitoring active"
    };
  }
}
