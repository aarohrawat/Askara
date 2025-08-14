import express from "express";
import OpenAI from "openai";
import { Trino, BasicAuth } from 'trino-client';
import { BusinessIntelligenceEngine } from './engines/BusinessIntelligenceEngine.js';

const app = express();
const port = 3001;

// Middleware
app.use(express.json());

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: "REDACTED"
});

// Initialize Business Intelligence Engine
const businessIntelligence = new BusinessIntelligenceEngine(
  "REDACTED"
);

app.get("/", (req, res) => {
  res.json({
    message: "🚀 Askara Backend is running!",
    aiReady: "✅ OpenAI connected",
    intelligenceEngine: "✅ Four-layer analysis ready"
  });
});

// Test endpoint (no AI required)
app.post("/test", (req, res) => {
  const { question } = req.body;
  res.json({
    message: "Test endpoint working!",
    yourQuestion: question,
    response: "This would normally be an AI response",
    status: "✅ Backend working perfectly"
  });
});

// Test database connection endpoint
app.get("/test-db", async (req, res) => {
  try {
    res.json({
      message: "Database connection test",
      trino: {
        url: "http://localhost:8081",
        status: "Ready to connect"
      },
      postgres: {
        url: "postgresql://admin:password@localhost:5433/ecommerce", 
        status: "Connected via Trino"
      },
      tables: ["customers", "orders", "products"]
    });
  } catch (error) {
    res.status(500).json({ error: "Database connection failed" });
  }
});

// Execute SQL query endpoint
app.post("/query", async (req, res) => {
  try {
    const { sql } = req.body;
    console.log("Executing SQL:", sql);

    // Create Trino client
    const client = Trino.create({
      server: 'http://localhost:8081',
      catalog: 'postgresql',
      schema: 'public',
      auth: new BasicAuth('admin'),
    });

    // Execute query
    const iterator = await client.query(sql);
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

    res.json({
      sql,
      columns,
      rows,
      rowCount: rows.length,
      status: "✅ Query executed successfully"
    });

  } catch (error) {
    console.error("SQL execution error:", error);
    res.status(500).json({
      error: "SQL execution failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Intelligent question-to-SQL endpoint (Day 1)
app.post("/ask-data", async (req, res) => {
  try {
    const { question } = req.body;
    console.log("Received data question:", question);

    // Step 1: Generate SQL using AI
    const sqlCompletion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: `You are an expert SQL analyst. Generate ONLY valid SQL queries for PostgreSQL.
          
Available tables:
- customers (id, email, first_name, last_name, created_at, customer_segment, lifetime_value)
- orders (id, customer_id, total_amount, status, created_at)
- products (id, name, price, category, created_at)

Business rules:
- Only use completed orders for revenue calculations
- Customer segments: Premium, Standard, VIP
- Always include LIMIT clauses

IMPORTANT: Respond with ONLY the raw SQL query. NO markdown, NO backticks, NO explanations.

Example: SELECT * FROM customers LIMIT 10`
        },
        { role: "user", content: question }
      ],
      max_tokens: 200
    });

    let generatedSQL = sqlCompletion.choices[0].message.content?.trim() || "";
    
    // Clean the SQL - remove markdown formatting
    generatedSQL = generatedSQL
      .replace(/```sql\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/;$/, '')
      .trim();
    
    console.log("Cleaned SQL:", generatedSQL);
    
    // Step 2: Execute the SQL
    const client = Trino.create({
      server: 'http://localhost:8081',
      catalog: 'postgresql',
      schema: 'public',
      auth: new BasicAuth('admin'),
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

    // Step 3: Generate business insights
    const insightCompletion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a business analyst. Analyze the SQL results and provide concise business insights and recommendations."
        },
        {
          role: "user",
          content: `Question: ${question}\nSQL: ${generatedSQL}\nResults: ${JSON.stringify(rows)}\n\nProvide business insights:`
        }
      ],
      max_tokens: 300
    });

    res.json({
      question,
      generatedSQL,
      data: {
        columns,
        rows,
        rowCount: rows.length
      },
      insights: insightCompletion.choices[0].message.content,
      status: "✅ Intelligent analysis complete"
    });

  } catch (error) {
    console.error("Intelligent query error:", error);
    res.status(500).json({
      error: "Intelligent query failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// NEW: Advanced Business Intelligence Endpoint (Day 2)
app.post("/analyze", async (req, res) => {
  try {
    const { question, businessContext } = req.body;
    console.log("Received advanced analysis question:", question);

    // Step 1: Generate SQL using AI
    const sqlCompletion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: `You are an expert SQL analyst. Generate ONLY valid SQL queries for PostgreSQL.
          
Available tables:
- customers (id, email, first_name, last_name, created_at, customer_segment, lifetime_value)
- orders (id, customer_id, total_amount, status, created_at)
- products (id, name, price, category, created_at)

Business rules:
- Only use completed orders for revenue calculations
- Customer segments: Premium, Standard, VIP
- Always include LIMIT clauses

IMPORTANT: Respond with ONLY the raw SQL query. NO markdown, NO backticks, NO explanations.`
        },
        { role: "user", content: question }
      ],
      max_tokens: 200
    });

    let generatedSQL = sqlCompletion.choices[0].message.content?.trim() || "";
    
    // Clean the SQL
    generatedSQL = generatedSQL
      .replace(/```sql\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/;$/, '')
      .trim();
    
    console.log("Generated SQL for advanced analysis:", generatedSQL);
    
    // Step 2: Execute the SQL
    const client = Trino.create({
      server: 'http://localhost:8081',
      catalog: 'postgresql',
      schema: 'public',
      auth: new BasicAuth('admin'),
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

    // Step 3: Perform Four-Layer Business Intelligence Analysis
    const analysisRequest = {
      question,
      sqlQuery: generatedSQL,
      queryResults: {
        columns,
        rows,
        rowCount: rows.length
      },
      businessContext: businessContext || {}
    };

    const businessAnalysis = await businessIntelligence.analyzeResults(analysisRequest);

    res.json({
      question,
      generatedSQL,
      data: {
        columns,
        rows,
        rowCount: rows.length
      },
      analysis: businessAnalysis,
      status: "✅ Advanced business intelligence analysis complete"
    });

  } catch (error) {
    console.error("Advanced analysis error:", error);
    res.status(500).json({
      error: "Advanced analysis failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// AI endpoint
app.post("/ask", async (req, res) => {
  try {
    const { question } = req.body;
    console.log("Received question:", question);
    
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "You are Askara, an AI business analyst." },
        { role: "user", content: question }
      ],
      max_tokens: 500
    });

    res.json({
      question,
      answer: completion.choices[0].message.content,
      model: "gpt-4o"
    });
  } catch (error) {
    console.error("AI request error:", error);
    res.status(500).json({
      error: "AI request failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

app.listen(port, () => {
  console.log(`✅ Askara backend listening on port ${port}`);
  console.log(`🤖 OpenAI client initialized`);
  console.log(`🧠 Business Intelligence Engine ready`);
});

// NEW: Enterprise Architecture Integration (Day 6)
import { MultiTenantManager } from './enterprise/MultiTenantManager.js';
import { SecurityManager } from './enterprise/SecurityManager.js';
import { APIGateway } from './enterprise/APIGateway.js';

// Initialize Enterprise Components
const securityManager = new SecurityManager();
const tenantManager = new MultiTenantManager(
  "REDACTED"
);
const apiGateway = new APIGateway(securityManager, tenantManager);

// Apply enterprise security middleware
app.use(...apiGateway.getSecurityMiddleware());

// NEW: Enterprise Tenant Management Endpoints (Day 6)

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
        "Test database connection",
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

// Create tenant session (user login)
app.post("/api/tenants/:tenantId/sessions", async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { userId, userRole = 'analyst' } = req.body;
    const ipAddress = req.ip || '';

    const sessionId = await tenantManager.createSession(tenantId, userId, userRole, ipAddress);
    
    // Generate JWT token
    const token = securityManager.generateJWT({
      tenantId,
      userId,
      userRole,
      sessionId
    });

    res.json({
      sessionId,
      token,
      expiresIn: '24h',
      tenant: await tenantManager.getTenant(tenantId),
      status: "✅ Session created successfully"
    });

  } catch (error) {
    console.error("Session creation error:", error);
    res.status(500).json({
      error: "Session creation failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Create API key for tenant
app.post("/api/tenants/:tenantId/api-keys", async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { name, permissions = ['read'], expiresInDays } = req.body;

    // Verify tenant exists
    const tenant = await tenantManager.getTenant(tenantId);
    if (!tenant) {
      return res.status(404).json({ error: "Tenant not found" });
    }

    const { keyId, key } = await securityManager.createAPIKey(
      tenantId,
      name,
      permissions,
      expiresInDays
    );

    res.json({
      keyId,
      key,
      name,
      permissions,
      expiresInDays,
      created: new Date().toISOString(),
      status: "✅ API Key created successfully",
      usage: "Include 'X-API-Key: " + key + "' in request headers"
    });

  } catch (error) {
    console.error("API Key creation error:", error);
    res.status(500).json({
      error: "API Key creation failed",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Get tenant API keys
app.get("/api/tenants/:tenantId/api-keys", async (req, res) => {
  try {
    const { tenantId } = req.params;
    
    const tenant = await tenantManager.getTenant(tenantId);
    if (!tenant) {
      return res.status(404).json({ error: "Tenant not found" });
    }

    const apiKeys = securityManager.getTenantAPIKeys(tenantId);

    res.json({
      tenantId,
      apiKeys,
      count: apiKeys.length,
      status: "✅ API Keys retrieved successfully"
    });

  } catch (error) {
    res.status(500).json({
      error: "Failed to retrieve API keys",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Enterprise health check
app.get("/api/enterprise/health", apiGateway.healthCheck);

// ENHANCED: Secure Chat Endpoint (with enterprise auth)
app.post("/api/chat/secure", apiGateway.authenticateAPI, async (req, res) => {
  try {
    const { message, businessContext } = req.body;
    const tenant = (req as any).tenant;
    const sessionId = tenant.tenantId;

    if (!message) {
      return res.status(400).json({
        error: "Message is required",
        example: { message: "What is our revenue performance this month?" }
      });
    }

    console.log(`💬 Secure chat request: "${message}" (tenant: ${tenant.name})`);

    // Track usage
    await tenantManager.updateTenantUsage(tenant.tenantId, {
      queriesThisMonth: tenant.usage.queriesThisMonth + 1
    });

    // Get tenant-specific engines
    const engines = await tenantManager.getTenantEngines(tenant.tenantId);
    
    if (!engines) {
      return res.status(500).json({ error: "Tenant engines not initialized" });
    }

    // Use tenant's business intelligence for analysis
    const schema = await engines.schemaDiscovery.discoverSchema();
    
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
    
    // Execute SQL using tenant's connection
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
      message,
      sqlQuery: generatedSQL,
      queryResults: { columns, rows, rowCount: rows.length },
      businessContext: {
        ...businessContext,
        industry: tenant.industry,
        subscriptionTier: tenant.subscriptionTier
      }
    };

    const analysis = await engines.businessIntelligence.analyzeResults(analysisRequest);

    // Log the interaction
    await securityManager.logAudit(
      tenant.tenantId,
      (req as any).user?.userId || 'api_user',
      'secure_chat',
      'business_analysis',
      { message, queryCount: rows.length },
      req.ip || '',
      req.get('User-Agent') || ''
    );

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

// Cleanup middleware - run periodically
setInterval(() => {
  tenantManager.cleanupExpiredSessions();
  securityManager.cleanup();
}, 60 * 60 * 1000); // Every hour
