import express from "express";
import OpenAI from "openai";
import { Trino, BasicAuth } from 'trino-client';
import { BusinessIntelligenceEngine } from './engines/BusinessIntelligenceEngine.js';
import { SchemaDiscoveryEngine } from './engines/SchemaDiscoveryEngine.js';
import { RealTimeMonitoringEngine } from './engines/RealTimeMonitoringEngine.js';
import { MultiTenantManager } from './enterprise/MultiTenantManager.js';
import { SecurityManager } from './enterprise/SecurityManager.js';
import { APIGateway } from './enterprise/APIGateway.js';

const app = express();
const port = 3001;

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: "REDACTED"
});

// Initialize Enterprise Components
const securityManager = new SecurityManager();
const tenantManager = new MultiTenantManager(
  "REDACTED"
);
const apiGateway = new APIGateway(securityManager, tenantManager);

// Apply enterprise security middleware
app.use(...apiGateway.getSecurityMiddleware());

// Standard middleware
app.use(express.json());

// Initialize Business Intelligence Engines (for default/demo tenant)
const businessIntelligence = new BusinessIntelligenceEngine(
  "REDACTED"
);

const schemaDiscovery = new SchemaDiscoveryEngine({
  server: 'http://localhost:8081',
  catalog: 'postgresql',
  schema: 'public',
  user: 'admin'
});

const realTimeMonitoring = new RealTimeMonitoringEngine(
  {
    server: 'http://localhost:8081',
    catalog: 'postgresql',
    schema: 'public',
    user: 'admin'
  },
  "REDACTED",
  schemaDiscovery
);

// Enterprise Health Check (public endpoint)
app.get("/api/enterprise/health", apiGateway.healthCheck);

// Home endpoint
app.get("/", (req, res) => {
  const monitoringStatus = realTimeMonitoring.getMonitoringStatus();
  const tenantAnalytics = tenantManager.getTenantAnalytics();
  
  res.json({
    message: "🚀 Askara Enterprise Backend is running!",
    aiReady: "✅ OpenAI connected",
    intelligenceEngine: "✅ Four-layer analysis ready",
    schemaEngine: "✅ Dynamic schema discovery active",
    monitoringEngine: "✅ Real-time monitoring active",
    enterpriseArchitecture: "✅ Multi-tenant security active",
    day: "Day 6: Enterprise Architecture & Security",
    monitoring: monitoringStatus,
    enterprise: tenantAnalytics
  });
});

// Create new tenant (enterprise customer onboarding)
app.post("/api/tenants/create", async (req, res) => {
  try {
    const { name, industry, subscriptionTier = 'trial', databaseConfig } = req.body;
    
    if (!name || !databaseConfig) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "databaseConfig"]
      });
    }

    const features = tenantManager.getFeaturesByTier(subscriptionTier);
    
    const tenantId = await tenantManager.createTenant({
      name,
      industry,
      subscriptionTier,
      databaseConfig,
      features,
      status: 'trial'
    });

    // Create initial API key for the tenant
    const { keyId, key } = await securityManager.createAPIKey(
      tenantId,
      'Default API Key',
      ['read', 'write'],
      30 // 30 days
    );

    res.json({
      tenantId,
      name,
      subscriptionTier,
      features,
      apiKey: {
        keyId,
        key,
        permissions: ['read', 'write']
      },
      status: "✅ Tenant created successfully",
      nextSteps: [
        "Test database connection with: POST /api/chat/secure",
        "Initialize schema discovery", 
        "Start real-time monitoring",
        "Begin using conversational interface"
      ]
    });

  } catch (error) {
    console.error("Tenant creation error:", error);
    res.status(500).json({
      error: "Tenant creation failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Enterprise dashboard - tenant analytics
app.get("/api/enterprise/dashboard", (req, res) => {
  try {
    const tenantAnalytics = tenantManager.getTenantAnalytics();
    const securityAnalytics = securityManager.getSecurityAnalytics();

    res.json({
      enterprise: {
        totalTenants: tenantAnalytics.totalTenants,
        activeTenants: tenantAnalytics.activeTenants,
        trialTenants: tenantAnalytics.trialTenants,
        activeSessions: tenantAnalytics.activeSessions,
        subscriptionTiers: tenantAnalytics.subscriptionTiers,
        totalQueries: tenantAnalytics.totalQueries,
        averageQueriesPerTenant: tenantAnalytics.averageQueriesPerTenant
      },
      security: {
        totalRequests: securityAnalytics.totalRequests,
        successRate: securityAnalytics.successRate + '%',
        uniqueUsers: securityAnalytics.uniqueUsers,
        activeApiKeys: securityAnalytics.apiKeyStats.total,
        topActions: securityAnalytics.topActions
      },
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      error: "Dashboard data failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Secure enterprise chat endpoint
app.post("/api/chat/secure", apiGateway.authenticateAPI, async (req, res) => {
  try {
    const { message, businessContext } = req.body;
    const tenant = (req as any).tenant;

    if (!message) {
      return res.status(400).json({
        error: "Message is required",
        example: { message: "What is our revenue performance?" }
      });
    }

    console.log(`💬 Secure enterprise chat: "${message}" (tenant: ${tenant.name})`);

    // Get tenant engines or use default
    const engines = await tenantManager.getTenantEngines(tenant.tenantId);
    const schema = engines ? await engines.schemaDiscovery.discoverSchema() : await schemaDiscovery.discoverSchema();
    
    // Generate SQL using schema context
    const sqlCompletion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: schema.sqlGenerationContext + "\n\nIMPORTANT: Respond with ONLY the raw SQL query."
        },
        { role: "user", content: message }
      ],
      max_tokens: 300
    });

    let generatedSQL = sqlCompletion.choices[0].message.content?.trim() || "";
    generatedSQL = generatedSQL.replace(/```sql\n?/g, '').replace(/```\n?/g, '').replace(/;$/, '').trim();
    
    // Execute SQL
    const client = Trino.create({
      server: 'http://localhost:8081',
      catalog: 'postgresql',
      schema: 'public',
      auth: new BasicAuth('admin')
    });

    const iterator = await client.query(generatedSQL);
    const rows: any[] = [];
    let columns: string[] = [];

    for await (const page of iterator) {
      if (page.data && page.data.length > 0) {
        rows.push(...page.data);
        if (columns.length === 0 && page.columns) {
          columns = page.columns.map((col: any) => col.name);
        }
      }
    }

    // Perform business analysis
    const analysisRequest = {
      question: message,
      sqlQuery: generatedSQL,
      queryResults: { columns, rows, rowCount: rows.length },
      businessContext: {
        ...businessContext,
        industry: tenant.industry,
        subscriptionTier: tenant.subscriptionTier
      }
    };

    const analysis = engines ? 
      await engines.businessIntelligence.analyzeResults(analysisRequest) :
      await businessIntelligence.analyzeResults(analysisRequest);

    // Track usage
    await tenantManager.updateTenantUsage(tenant.tenantId, {
      queriesThisMonth: tenant.usage.queriesThisMonth + 1
    });

    res.json({
      tenantId: tenant.tenantId,
      tenantName: tenant.name,
      message,
      generatedSQL,
      data: { columns, rows, rowCount: rows.length },
      analysis,
      usage: {
        queriesThisMonth: tenant.usage.queriesThisMonth + 1,
        queriesRemaining: tenant.features.maxQueries - (tenant.usage.queriesThisMonth + 1)
      },
      timestamp: new Date().toISOString(),
      status: "✅ Secure enterprise analysis complete"
    });

  } catch (error) {
    console.error("Secure chat error:", error);
    res.status(500).json({
      error: "Secure chat processing failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

app.listen(port, () => {
  console.log(`✅ Askara Enterprise Backend listening on port ${port}`);
  console.log(`🤖 OpenAI client initialized`);
  console.log(`🧠 Business Intelligence Engine ready`);
  console.log(`🔍 Schema Discovery Engine active`);
  console.log(`📊 Real-Time Monitoring Engine ready`);
  console.log(`🏢 Enterprise Multi-Tenant Architecture active`);
  console.log(`🔐 Enterprise Security & API Gateway ready`);
  console.log(`🚀 Day 6: Enterprise Architecture & Security COMPLETE`);
});
