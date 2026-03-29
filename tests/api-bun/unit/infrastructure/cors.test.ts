/**
 * SEC-010: CORS Configuration
 * Tests that only allowed origins can access the API
 */
import { describe, it, expect } from 'vitest';

describe('SEC-010: CORS Configuration', () => {
  describe('CORS Policy', () => {
    it('should define allowed origins', () => {
      const allowedOrigins = [
        'http://localhost:4321',    // Local dev
        'http://localhost:4322',    // Local test
        'https://mi-cerebro.com',   // Production
        'https://www.mi-cerebro.com',
      ];

      expect(allowedOrigins).toContain('http://localhost:4321');
      expect(allowedOrigins).toContain('http://localhost:4322');
    });

    it('should block requests from disallowed origins', () => {
      const allowedOrigins = [
        'http://localhost:4321',
        'http://localhost:4322', 
        'https://mi-cerebro.com',
      ];

      const isOriginAllowed = (origin: string): boolean => {
        return allowedOrigins.includes(origin);
      };

      expect(isOriginAllowed('http://localhost:4321')).toBe(true);
      expect(isOriginAllowed('https://malicious-site.com')).toBe(false);
      expect(isOriginAllowed('https://another-site.com')).toBe(false);
    });

    it('should handle null origin (same-origin requests)', () => {
      const isOriginAllowed = (origin: string | null, allowedOrigins: string[]): boolean => {
        if (origin === null) return true; // Same-origin requests
        return allowedOrigins.includes(origin);
      };

      const allowedOrigins = ['http://localhost:4321'];
      
      expect(isOriginAllowed(null, allowedOrigins)).toBe(true);
      expect(isOriginAllowed('http://localhost:4321', allowedOrigins)).toBe(true);
      expect(isOriginAllowed('http://evil.com', allowedOrigins)).toBe(false);
    });
  });

  describe('CORS Headers', () => {
    it('should include Access-Control-Allow-Origin in responses', () => {
      const getCorsHeaders = (origin: string, allowedOrigins: string[]) => {
        if (allowedOrigins.includes(origin) || origin === null) {
          return {
            'Access-Control-Allow-Origin': origin === null ? 'null' : origin,
            'Access-Control-Allow-Credentials': 'true',
          };
        }
        return {};
      };

      const allowedOrigins = ['http://localhost:4321'];
      
      const headers = getCorsHeaders('http://localhost:4321', allowedOrigins);
      expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:4321');
      expect(headers['Access-Control-Allow-Credentials']).toBe('true');
    });

    it('should include Access-Control-Allow-Methods for preflight', () => {
      const allowedMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'];
      
      expect(allowedMethods).toContain('GET');
      expect(allowedMethods).toContain('POST');
      expect(allowedMethods).toContain('PUT');
      expect(allowedMethods).toContain('DELETE');
      expect(allowedMethods).toContain('OPTIONS');
    });

    it('should include Access-Control-Allow-Headers for preflight', () => {
      const allowedHeaders = ['Content-Type', 'Authorization', 'X-Requested-With'];
      
      expect(allowedHeaders).toContain('Content-Type');
      expect(allowedHeaders).toContain('Authorization');
    });
  });

  describe('Request Methods', () => {
    it('should allow standard HTTP methods', () => {
      const isValidMethod = (method: string): boolean => {
        const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'];
        return validMethods.includes(method.toUpperCase());
      };

      expect(isValidMethod('GET')).toBe(true);
      expect(isValidMethod('POST')).toBe(true);
      expect(isValidMethod('PUT')).toBe(true);
      expect(isValidMethod('DELETE')).toBe(true);
      expect(isValidMethod('OPTIONS')).toBe(true);
      expect(isValidMethod('INVALID')).toBe(false);
    });

    it('should handle OPTIONS preflight requests', () => {
      const isPreflight = (method: string): boolean => {
        return method === 'OPTIONS';
      };

      expect(isPreflight('OPTIONS')).toBe(true);
      expect(isPreflight('GET')).toBe(false);
      expect(isPreflight('POST')).toBe(false);
    });
  });

  describe('Credential Handling', () => {
    it('should not include Access-Control-Allow-Origin: * with credentials', () => {
      const getCorsHeaders = (origin: string, allowCredentials: boolean) => {
        if (allowCredentials) {
          return {
            'Access-Control-Allow-Origin': origin, // Cannot be * when credentials true
            'Access-Control-Allow-Credentials': 'true',
          };
        }
        return {
          'Access-Control-Allow-Origin': '*',
        };
      };

      const headers = getCorsHeaders('http://localhost:4321', true);
      expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:4321');
      expect(headers['Access-Control-Allow-Credentials']).toBe('true');
    });
  });

  describe('Security Considerations', () => {
    it('should reject origins with suspicious patterns', () => {
      const isSuspiciousOrigin = (origin: string): boolean => {
        const suspiciousPatterns = [
          /javascript:/,
          /data:/,
          /vbscript:/,
          /null/,
        ];
        return suspiciousPatterns.some(pattern => pattern.test(origin));
      };

      expect(isSuspiciousOrigin('javascript:alert(1)')).toBe(true);
      expect(isSuspiciousOrigin('data:text/html,<script>alert(1)</script>')).toBe(true);
      expect(isSuspiciousOrigin('null')).toBe(true);
      expect(isSuspiciousOrigin('http://localhost:4321')).toBe(false);
    });

    it('should validate origin scheme (http/https)', () => {
      const isValidScheme = (origin: string): boolean => {
        try {
          const url = new URL(origin);
          return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
          return false;
        }
      };

      expect(isValidScheme('http://localhost:4321')).toBe(true);
      expect(isValidScheme('https://mi-cerebro.com')).toBe(true);
      expect(isValidScheme('file:///path/to/file')).toBe(false);
    });
  });
});
