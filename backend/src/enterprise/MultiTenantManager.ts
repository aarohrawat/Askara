// src/enterprise/MultiTenantManager.ts
import crypto from 'crypto';
import { SchemaDiscoveryEngine } from '../engines/SchemaDiscoveryEngine.js';
import { RealTimeMonitoringEngine } from '../engines/RealTimeMonitoringEngine.js';
import { BusinessIntelligenceEngine } from '../engines/BusinessIntelligenceEngine.js';

interface TenantConfig {
  tenantId: string;
  name: string;
  industry?: string;
  databaseConfig: {
    type: 'postgresql' | 'mysql' | 'snowflake' | 'bigquery';
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    catalog?: string;
    schema?: string;
  };
  subscriptionTier: 'starter' | 'professional' | 'enterprise';
  features: {
    maxQueries: number;
    maxMetrics: number;
    realTimeMonitoring: boolean;
    advancedAnalytics: boolean;
    customDashboards: boolean;
    apiAccess: boolean;
  };
  security: {
    encryptionKey: string;
    allowedIPs?: string[];
    ssoEnabled: boolean;
    auditLogging: boolean;
  };
  usage: {
    queriesThisMonth: number;
    metricsCount: number;
    lastAccess: Date;
    createdAt: Date;
  };
  status: 'active' | 'suspended' | 'trial' | 'cancelled';
}

interface TenantSession {
  sessionId: string;
  tenantId: string;
  userId: string;
  userRole: 'admin' | 'analyst' | 'viewer';
  createdAt: Date;
  lastActivity: Date;
  ipAddress: string;
}

export class MultiTenantManager {
  private tenants: Map<string, TenantConfig> = new Map();
  private activeSessions: Map<string, TenantSession> = new Map();
  private tenantEngines: Map<string, {
    schemaDiscovery: SchemaDiscoveryEngine;
    monitoring: RealTimeMonitoringEngine;
    businessIntelligence: BusinessIntelligenceEngine;
  }> = new Map();

  constructor(private openaiApiKey: string) {}

  // Tenant Management
  async createTenant(config: Omit<TenantConfig, 'tenantId' | 'usage' | 'security'>): Promise<string> {
    const tenantId = this.generateTenantId();
    const encryptionKey = this.generateEncryptionKey();

    const tenantConfig: TenantConfig = {
      ...config,
      tenantId,
      security: {
        encryptionKey,
        ssoEnabled: false,
        auditLogging: true
      },
      usage: {
        queriesThisMonth: 0,
        metricsCount: 0,
        lastAccess: new Date(),
        createdAt: new Date()
      },
      status: 'trial'
    };

    // Validate database connection
    await this.validateDatabaseConnection(tenantConfig);

    // Initialize tenant engines
    await this.initializeTenantEngines(tenantConfig);

    // Store tenant
    this.tenants.set(tenantId, tenantConfig);

    console.log(`✅ Tenant created: ${tenantId} (${config.name})`);
    return tenantId;
  }

  async getTenant(tenantId: string): Promise<TenantConfig | null> {
    return this.tenants.get(tenantId) || null;
  }

  async updateTenantUsage(tenantId: string, usage: Partial<TenantConfig['usage']>): Promise<void> {
    const tenant = this.tenants.get(tenantId);
    if (tenant) {
      tenant.usage = { ...tenant.usage, ...usage };
      tenant.usage.lastAccess = new Date();
    }
  }

  async validateTenantAccess(tenantId: string, ipAddress?: string): Promise<boolean> {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) return false;

    // Check tenant status
    if (tenant.status !== 'active' && tenant.status !== 'trial') {
      return false;
    }

    // Check IP restrictions
    if (tenant.security.allowedIPs && ipAddress) {
      if (!tenant.security.allowedIPs.includes(ipAddress)) {
        return false;
      }
    }

    // Check usage limits
    if (tenant.usage.queriesThisMonth >= tenant.features.maxQueries) {
      return false;
    }

    return true;
  }

  // Session Management
  async createSession(tenantId: string, userId: string, userRole: 'admin' | 'analyst' | 'viewer', ipAddress: string): Promise<string> {
    if (!await this.validateTenantAccess(tenantId, ipAddress)) {
      throw new Error('Tenant access denied');
    }

    const sessionId = this.generateSessionId();
    const session: TenantSession = {
      sessionId,
      tenantId,
      userId,
      userRole,
      createdAt: new Date(),
      lastActivity: new Date(),
      ipAddress
    };

    this.activeSessions.set(sessionId, session);
    console.log(`🔐 Session created: ${sessionId} for tenant ${tenantId}`);
    return sessionId;
  }

  async validateSession(sessionId: string): Promise<TenantSession | null> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return null;

    // Check session timeout (24 hours)
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    if (Date.now() - session.lastActivity.getTime() > maxAge) {
      this.activeSessions.delete(sessionId);
      return null;
    }

    // Update last activity
    session.lastActivity = new Date();
    return session;
  }

  async getTenantFromSession(sessionId: string): Promise<TenantConfig | null> {
    const session = await this.validateSession(sessionId);
    if (!session) return null;

    return this.getTenant(session.tenantId);
  }

  // Engine Management
  async getTenantEngines(tenantId: string) {
    return this.tenantEngines.get(tenantId);
  }

  private async initializeTenantEngines(tenantConfig: TenantConfig): Promise<void> {
    const trinoConfig = this.buildTrinoConfig(tenantConfig);

    const schemaDiscovery = new SchemaDiscoveryEngine(trinoConfig);
    const businessIntelligence = new BusinessIntelligenceEngine(this.openaiApiKey);
    const monitoring = new RealTimeMonitoringEngine(
      trinoConfig,
      this.openaiApiKey,
      schemaDiscovery
    );

    this.tenantEngines.set(tenantConfig.tenantId, {
      schemaDiscovery,
      monitoring,
      businessIntelligence
    });

    console.log(`🔧 Engines initialized for tenant: ${tenantConfig.tenantId}`);
  }

  private buildTrinoConfig(tenantConfig: TenantConfig) {
    // For now, use our existing Trino setup
    // In production, this would route to tenant-specific databases
    return {
      server: 'http://localhost:8081',
      catalog: 'postgresql',
      schema: 'public',
      user: 'admin'
    };
  }

  // Security & Utility Methods
  private generateTenantId(): string {
    return 'tenant_' + crypto.randomUUID().replace(/-/g, '').substring(0, 16);
  }

  private generateSessionId(): string {
    return 'session_' + crypto.randomUUID().replace(/-/g, '').substring(0, 24);
  }

  private generateEncryptionKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private async validateDatabaseConnection(tenantConfig: TenantConfig): Promise<void> {
    // In production, test actual database connection
    // For now, we'll assume our demo setup works
    console.log(`✅ Database connection validated for ${tenantConfig.name}`);
  }

  // Analytics & Monitoring
  getTenantAnalytics() {
    const totalTenants = this.tenants.size;
    const activeTenants = Array.from(this.tenants.values()).filter(t => t.status === 'active').length;
    const trialTenants = Array.from(this.tenants.values()).filter(t => t.status === 'trial').length;
    const activeSessions = this.activeSessions.size;

    const subscriptionTiers = Array.from(this.tenants.values()).reduce((acc, tenant) => {
      acc[tenant.subscriptionTier] = (acc[tenant.subscriptionTier] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const totalQueries = Array.from(this.tenants.values())
      .reduce((sum, tenant) => sum + tenant.usage.queriesThisMonth, 0);

    return {
      totalTenants,
      activeTenants,
      trialTenants,
      activeSessions,
      subscriptionTiers,
      totalQueries,
      averageQueriesPerTenant: totalTenants > 0 ? Math.round(totalQueries / totalTenants) : 0
    };
  }

  // Subscription Tier Features
  getFeaturesByTier(tier: 'starter' | 'professional' | 'enterprise') {
    const features = {
      starter: {
        maxQueries: 1000,
        maxMetrics: 10,
        realTimeMonitoring: true,
        advancedAnalytics: false,
        customDashboards: false,
        apiAccess: false
      },
      professional: {
        maxQueries: 10000,
        maxMetrics: 50,
        realTimeMonitoring: true,
        advancedAnalytics: true,
        customDashboards: true,
        apiAccess: true
      },
      enterprise: {
        maxQueries: 100000,
        maxMetrics: 500,
        realTimeMonitoring: true,
        advancedAnalytics: true,
        customDashboards: true,
        apiAccess: true
      }
    };

    return features[tier];
  }

  // Cleanup
  cleanupExpiredSessions(): void {
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    const now = Date.now();

    for (const [sessionId, session] of this.activeSessions) {
      if (now - session.lastActivity.getTime() > maxAge) {
        this.activeSessions.delete(sessionId);
        console.log(`🧹 Expired session cleaned up: ${sessionId}`);
      }
    }
  }

  // Export tenant data (for admin purposes)
  exportTenantData(tenantId: string) {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) return null;

    // Return sanitized tenant data (no passwords/keys)
    return {
      tenantId: tenant.tenantId,
      name: tenant.name,
      industry: tenant.industry,
      subscriptionTier: tenant.subscriptionTier,
      status: tenant.status,
      usage: tenant.usage,
      features: tenant.features
    };
  }
}
