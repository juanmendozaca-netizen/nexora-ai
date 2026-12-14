import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from '../src/app.js';
import { parseEnv } from '../src/shared/config/env.js';
import { createErrorHandler } from '../src/shared/middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_SRC_DIR = path.resolve(__dirname, '../../web/src');

function listJsFilesRecursive(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listJsFilesRecursive(fullPath));
    } else if (entry.isFile() && /\.(js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }

  return results;
}

async function startServer(app) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Phase 8 - Foundation, security, CORS & error handling verification', () => {
  it('validates environment variables and rejects malformed configuration', () => {
    const defaults = parseEnv({});
    assert.equal(defaults.port, 3000);
    assert.deepEqual([...defaults.corsOrigins], ['http://localhost:5173']);
    assert.equal(defaults.ai.geminiModel, 'gemini-3.8-flash');
    assert.equal(defaults.qdrant.vectorSize, 768);

    assert.throws(() => parseEnv({ PORT: 'not-a-number' }), /PORT/);
    assert.throws(() => parseEnv({ CORS_ORIGIN: 'ftp://bad-origin' }), /CORS_ORIGIN/);
    assert.throws(() => parseEnv({ QDRANT_URL: 'invalid-url' }), /QDRANT_URL/);
  });

  it('ensures no secret env variable names or API keys appear in frontend source code', () => {
    const frontendFiles = listJsFilesRecursive(WEB_SRC_DIR);
    assert.ok(frontendFiles.length > 0);

    const forbiddenPatterns = [
      'GEMINI_API_KEY',
      'DB_PASSWORD',
      'QDRANT_API_KEY',
      'AIzaSy',
    ];

    for (const filePath of frontendFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const forbidden of forbiddenPatterns) {
        assert.equal(
          content.includes(forbidden),
          false,
          `Frontend file ${filePath} must not contain secret identifier ${forbidden}`,
        );
      }
    }
  });

  it('verifies /api/v1/health, security headers, CORS preflight with x-customer-id, 404, and malformed JSON', async () => {
    const app = createApp(parseEnv({}));
    const server = await startServer(app);

    try {
      const healthRes = await fetch(`${server.baseUrl}/api/v1/health`, {
        headers: { Origin: 'http://localhost:5173' },
      });
      const healthBody = await healthRes.json();

      assert.equal(healthRes.status, 200);
      assert.equal(healthBody.success, true);
      assert.equal(healthBody.data.status, 'ok');
      assert.equal(healthRes.headers.get('x-powered-by'), null);
      assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(
        healthRes.headers.get('access-control-allow-origin'),
        'http://localhost:5173',
      );

      // Preflight CORS check allowing x-customer-id header from frontend
      const preflightRes = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://localhost:5173',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type, x-customer-id',
        },
      });
      assert.equal(preflightRes.status, 204);
      assert.match(
        preflightRes.headers.get('access-control-allow-headers') ?? '',
        /x-customer-id/i,
      );

      // Blocked CORS origin
      const blockedOriginRes = await fetch(`${server.baseUrl}/api/v1/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      const blockedBody = await blockedOriginRes.json();
      assert.equal(blockedOriginRes.status, 403);
      assert.equal(blockedBody.error.code, 'CORS_NOT_ALLOWED');

      // 404 route not found
      const notFoundRes = await fetch(`${server.baseUrl}/api/v1/non-existent`);
      const notFoundBody = await notFoundRes.json();
      assert.equal(notFoundRes.status, 404);
      assert.equal(notFoundBody.error.code, 'ROUTE_NOT_FOUND');

      // 400 malformed JSON
      const badJsonRes = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      const badJsonBody = await badJsonRes.json();
      assert.equal(badJsonRes.status, 400);
      assert.equal(badJsonBody.error.code, 'INVALID_JSON');
    } finally {
      await server.close();
    }
  });

  it('masks internal unhandled error messages when running in production mode', async () => {
    const errApp = express();
    errApp.get('/crash', () => {
      throw new Error('sensitive internal stack info');
    });
    errApp.use(createErrorHandler({ isProduction: true }));

    const server = await startServer(errApp);
    try {
      const res = await fetch(`${server.baseUrl}/crash`);
      const body = await res.json();
      assert.equal(res.status, 500);
      assert.equal(body.error.code, 'INTERNAL_SERVER_ERROR');
      assert.equal(body.error.message, 'Internal server error');
    } finally {
      await server.close();
    }
  });
});
