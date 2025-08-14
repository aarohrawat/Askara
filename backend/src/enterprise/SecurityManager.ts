// src/enterprise/SecurityManager.ts
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

interface APIKey {
  keyId: string;
  tenantId: string;
  name: string;
  key: string;
  permissions: string[];
  rateLimit: {
    requestsPerMinute: number;
    requestsPerHour: number;
  };
  usage: {
    requestsToday: number;
    lastUsed: Date;
  };
  status: 'active' | 'suspended' | 'revoked';
  createdAt: Date;
  expiresAt?: Date;
}

interface AuditLog {
  id: string;
  tenantId: string;
  userId: string;
  action: string;
  resource: string;
  details: any;
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
  success: boolean;
}

export class SecurityManager {
  private apiKeys: Map<string, APIKey> = new Map();
  private auditLogs: AuditLog[] = [];
  private jwtSecret: string;
  private rateLimiters: Map<string, { count: number; resetTime: number }> = new Map();

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');
  }

  // API Key Management
  async createAPIKey(
    tenantId: string, 
    name: string, 
    permissions: string[] = ['read'], 
    expiresInDays?: number
  ): Promise<{ keyId: string; key: string }> {
    const keyId = 'ak_' + crypto.randomUUID().replace(/-/g, '').substring(0, 16);
    const key = 'askara_' + crypto.randomBytes(32).toString('hex');

    const rateLimit = this.getRateLimitByPermissions(permissions);
    const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000) : undefined;

    const apiKey: APIKey = {
      keyId,
      tenantId,
      name,
      key,
      permissions,
      rateLimit,
      usage: {
        requestsToday: 0,
        lastUsed: new Date()
      },
      status: 'active',
      createdAt: new Date(),
      expiresAt
    };

    this.apiKeys.set(key, apiKey);
    this.apiKeys.set(keyId, apiKey); // Store by both key and keyId for lookup

    await this.logAudit(tenantId, 'system', 'api_key_created', 'api_key', { keyId, name }, '', '');

    console.log(`🔑 API Key created: ${keyId} for tenant ${tenantId}`);
    return { keyId, key };
  }

  async validateAPIKey(key: string): Promise<APIKey | null> {
    const apiKey = this.apiKeys.get(key);
    if (!apiKey) return null;

    // Check if key is active
    if (apiKey.status !== 'active') return null;

    // Check expiration
    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
      apiKey.status = 'revoked';
      return null;
    }

    // Check rate limits
    if (!this.checkRateLimit(apiKey)) {
      return null;
    }

    // Update usage
    apiKey.usage.lastUsed = new Date();
    apiKey.usage.requestsToday += 1;

    return apiKey;
  }

  async revokeAPIKey(keyId: string, tenantId: string): Promise<boolean> {
    const apiKey = this.apiKeys.get(keyId);
    if (!apiKey || apiKey.tenantId !== tenantId) return false;

    apiKey.status = 'revoked';
    await this.logAudit(tenantId, 'admin', 'api_key_revoked', 'api_key', { keyId }, '', '');

    console.log(`🔑 API Key revoked: ${keyId}`);
    return true;
  }

  // JWT Token Management
  generateJWT(payload: any, expiresIn: string = '24h'): string {
    return jwt.sign(payload, this.jwtSecret, { expiresIn } as jwt.SignOptions);
  }

  verifyJWT(token: string): any {
    try {
      return jwt.verify(token, this.jwtSecret);
    } catch (error) {
      return null;
    }
  }

  // Rate Limiting
  private checkRateLimit(apiKey: APIKey): boolean {
    const now = Date.now();
    const resetTime = 60 * 1000; // 1 minute

    const limiter = this.rateLimiters.get(apiKey.keyId) || { count: 0, resetTime: now + resetTime };

    if (now > limiter.resetTime) {
      // Reset the counter
      limiter.count = 1;
      limiter.resetTime = now + resetTime;
      this.rateLimiters.set(apiKey.keyId, limiter);
      return true;
    }

    if (limiter.count >= apiKey.rateLimit.requestsPerMinute) {
      return false; // Rate limit exceeded
    }

    limiter.count += 1;
    this.rateLimiters.set(apiKey.keyId, limiter);
    return true;
  }

  private getRateLimitByPermissions(permissions: string[]) {
    if (permissions.includes('admin')) {
      return { requestsPerMinute: 1000, requestsPerHour: 10000 };
    } else if (permissions.includes('write')) {
      return { requestsPerMinute: 100, requestsPerHour: 1000 };
    } else {
      return { requestsPerMinute: 60, requestsPerHour: 500 };
    }
  }

  // Audit Logging
  async logAudit(
    tenantId: string,
    userId: string,
    action: string,
    resource: string,
    details: any,
    ipAddress: string,
    userAgent: string,
    success: boolean = true
  ): Promise<void> {
    const auditLog: AuditLog = {
      id: crypto.randomUUID(),
      tenantId,
      userId,
      action,
      resource,
      details,
      ipAddress,
      userAgent,
      timestamp: new Date(),
      success
    };

    this.auditLogs.push(auditLog);

    // Keep only last 10000 logs in memory (in production, use database)
    if (this.auditLogs.length > 10000) {
      this.auditLogs = this.auditLogs.slice(-10000);
    }

    console.log(`📋 Audit: ${tenantId} | ${userId} | ${action} | ${resource} | ${success ? 'SUCCESS' : 'FAILED'}`);
  }

  // Security Analytics
  getSecurityAnalytics(tenantId?: string) {
    const logs = tenantId 
      ? this.auditLogs.filter(log => log.tenantId === tenantId)
      : this.auditLogs;

    const totalRequests = logs.length;
    const failedRequests = logs.filter(log => !log.success).length;
    const uniqueUsers = new Set(logs.map(log => log.userId)).size;
    const topActions = this.getTopActions(logs);
    const recentActivity = logs.slice(-10);

    const apiKeyStats = Array.from(this.apiKeys.values())
      .filter(key => !tenantId || key.tenantId === tenantId)
      .reduce((stats, key) => {
        stats.total += 1;
        stats[key.status] = (stats[key.status] || 0) + 1;
        stats.totalRequests += key.usage.requestsToday;
        return stats;
      }, { total: 0, totalRequests: 0 } as any);

    return {
      totalRequests,
      failedRequests,
      successRate: totalRequests > 0 ? ((totalRequests - failedRequests) / totalRequests * 100).toFixed(2) : '100',
      uniqueUsers,
      topActions,
      recentActivity: recentActivity.map(log => ({
        action: log.action,
        resource: log.resource,
        timestamp: log.timestamp,
        success: log.success
      })),
      apiKeyStats
    };
  }

  private getTopActions(logs: AuditLog[]) {
    const actionCounts = logs.reduce((counts, log) => {
      counts[log.action] = (counts[log.action] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);

    return Object.entries(actionCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([action, count]) => ({ action, count }));
  }

  // Permission Checking
  hasPermission(apiKey: APIKey, requiredPermission: string): boolean {
    return apiKey.permissions.includes('admin') || apiKey.permissions.includes(requiredPermission);
  }

  // Data Encryption (for sensitive tenant data) - Fixed deprecated methods
  encrypt(text: string, key: string): string {
    const algorithm = 'aes-256-cbc';
    const iv = crypto.randomBytes(16);
    const keyBuffer = crypto.scryptSync(key, 'salt', 32);
    
    const cipher = crypto.createCipheriv(algorithm, keyBuffer, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return iv.toString('hex') + ':' + encrypted;
  }

  decrypt(encryptedText: string, key: string): string {
    const algorithm = 'aes-256-cbc';
    const [ivHex, encrypted] = encryptedText.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const keyBuffer = crypto.scryptSync(key, 'salt', 32);
    
    const decipher = crypto.createDecipheriv(algorithm, keyBuffer, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  // Cleanup expired entries
  cleanup(): void {
    // Clean up expired API keys
    const now = new Date();
    for (const [key, apiKey] of this.apiKeys) {
      if (apiKey.expiresAt && apiKey.expiresAt < now) {
        apiKey.status = 'revoked';
      }
    }

    // Clean up old rate limiters
    const currentTime = Date.now();
    for (const [keyId, limiter] of this.rateLimiters) {
      if (currentTime > limiter.resetTime + 60000) { // 1 minute grace period
        this.rateLimiters.delete(keyId);
      }
    }

    console.log('🧹 Security cleanup completed');
  }

  // Get tenant API keys
  getTenantAPIKeys(tenantId: string): Partial<APIKey>[] {
    return Array.from(this.apiKeys.values())
      .filter(key => key.tenantId === tenantId)
      .map(key => ({
        keyId: key.keyId,
        name: key.name,
        permissions: key.permissions,
        status: key.status,
        createdAt: key.createdAt,
        expiresAt: key.expiresAt,
        usage: key.usage
      }));
  }
}
