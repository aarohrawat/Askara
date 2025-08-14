// src/enterprise/APIGateway.ts
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import cors from 'cors';
import { Request, Response, NextFunction } from 'express';
import { SecurityManager } from './SecurityManager.js';
import { MultiTenantManager } from './MultiTenantManager.js';

interface AuthenticatedRequest extends Request {
  tenant?: any;
  session?: any;
  apiKey?: any;
  user?: any;
}

export class APIGateway {
  private securityManager: SecurityManager;
  private tenantManager: MultiTenantManager;

  constructor(securityManager: SecurityManager, tenantManager: MultiTenantManager) {
    this.securityManager = securityManager;
    this.tenantManager = tenantManager;
  }

  // Security Middleware
  getSecurityMiddleware() {
    return [
      // Helmet for security headers
      helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
          },
        },
      }),

      // CORS configuration
      cors({
        origin: process.env.NODE_ENV === 'production' 
          ? ['https://askara.com', 'https://app.askara.com']
          : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:5173'],
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Tenant-ID']
      }),

      // Rate limiting
      rateLimit({
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 1000, // Limit each IP to 1000 requests per windowMs
        message: {
          error: 'Too many requests from this IP',
          retryAfter: '15 minutes'
        },
        standardHeaders: true,
        legacyHeaders: false,
      })
    ];
  }

  // Authentication Middleware
  authenticateAPI = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const apiKey = req.headers['x-api-key'] as string;
      const authHeader = req.headers.authorization;
      const sessionId = req.headers['x-session-id'] as string;

      // Try API Key authentication first
      if (apiKey) {
        const validatedKey = await this.securityManager.validateAPIKey(apiKey);
        if (!validatedKey) {
          return res.status(401).json({ error: 'Invalid API key' });
        }

        req.apiKey = validatedKey;
        req.tenant = await this.tenantManager.getTenant(validatedKey.tenantId);
        
        if (!req.tenant) {
          return res.status(401).json({ error: 'Tenant not found' });
        }

        // Log API usage
        await this.securityManager.logAudit(
          req.tenant.tenantId,
          'api_user',
          'api_request',
          req.path,
          { method: req.method },
          req.ip || '',
          req.get('User-Agent') || ''
        );

        return next();
      }

      // Try JWT authentication
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const decoded = this.securityManager.verifyJWT(token);
        
        if (!decoded) {
          return res.status(401).json({ error: 'Invalid token' });
        }

        req.user = decoded;
        req.tenant = await this.tenantManager.getTenant(decoded.tenantId);
        
        if (!req.tenant) {
          return res.status(401).json({ error: 'Tenant not found' });
        }

        return next();
      }

      // Try Session authentication
      if (sessionId) {
        const session = await this.tenantManager.validateSession(sessionId);
        if (!session) {
          return res.status(401).json({ error: 'Invalid session' });
        }

        req.session = session;
        req.tenant = await this.tenantManager.getTenant(session.tenantId);
        
        if (!req.tenant) {
          return res.status(401).json({ error: 'Tenant not found' });
        }

        return next();
      }

      // No authentication provided
      return res.status(401).json({ error: 'Authentication required' });

    } catch (error) {
      console.error('Authentication error:', error);
      return res.status(500).json({ error: 'Authentication failed' });
    }
  };

  // Permission-based authorization
  requirePermission = (permission: string) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (req.apiKey && !this.securityManager.hasPermission(req.apiKey, permission)) {
        return res.status(403).json({ error: `Permission '${permission}' required` });
      }

      if (req.user && !req.user.permissions?.includes(permission) && !req.user.permissions?.includes('admin')) {
        return res.status(403).json({ error: `Permission '${permission}' required` });
      }

      next();
    };
  };

  // Health check endpoint (no auth required)
  healthCheck = (req: Request, res: Response) => {
    const analytics = this.tenantManager.getTenantAnalytics();
    const securityStats = this.securityManager.getSecurityAnalytics();

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      analytics: analytics,
      security: {
        totalRequests: securityStats.totalRequests,
        successRate: securityStats.successRate,
        activeApiKeys: securityStats.apiKeyStats.total
      }
    });
  };

  // Error handling middleware
  errorHandler = (error: any, req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    console.error('API Error:', error);

    // Return appropriate error response
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: 'Validation failed', details: error.message });
    }

    if (error.name === 'UnauthorizedError') {
      return res.status(401).json({ error: 'Unauthorized access' });
    }

    if (error.name === 'ForbiddenError') {
      return res.status(403).json({ error: 'Access forbidden' });
    }

    // Default server error
    return res.status(500).json({ 
      error: 'Internal server error',
      requestId: req.headers['x-request-id'] || 'unknown'
    });
  };
}
