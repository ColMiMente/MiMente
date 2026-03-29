/**
 * Centralized Configuration
 * 
 * API_URL siempre usa /api relativo porque el proxy de Astro
 * (src/pages/api/[...path].ts) redirige al backend interno.
 * 
 * Esto funciona en:
 * - Desarrollo local: http://localhost:4321/api -> http://localhost:3000
 * - Producción Docker: http://localhost:4321/api -> http://api-bun:3000
 * - mimente.online: https://mimente.online/api -> http://api-bun:3000
 */

export const API_URL = '/api';
