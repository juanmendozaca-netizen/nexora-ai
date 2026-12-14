import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ApiError } from '@google/genai';
import { createApp } from '../src/app.js';
import { NEXORA_SYSTEM_PROMPT } from '../src/modules/chat/domain/assistantSystemPrompt.js';
import { GeminiProvider } from '../src/modules/chat/infrastructure/GeminiProvider.js';
import { MysqlConversationRepository } from '../src/modules/conversations/infrastructure/MysqlConversationRepository.js';
import { loadEnv, parseEnv } from '../src/shared/config/env.js';
import { closeMysqlPool, createMysqlPool } from '../src/shared/database/mysql.pool.js';
import { AppError } from '../src/shared/errors/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const API_SRC_DIR = path.resolve(__dirname, '../src');

async function startTestServer(app) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Phase 5 - Architecture boundaries & system prompt', () => {
  it('ensures domain and application layers never import @google/genai', () => {
    const protectedDirs = [
      path.join(API_SRC_DIR, 'modules/chat/domain'),
      path.join(API_SRC_DIR, 'modules/chat/application'),
    ];

    for (const dir of protectedDirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
      assert.ok(files.length > 0, `Expected JS files in ${dir}`);

      for (const file of files) {
        const content = fs.readFileSync(path.join(dir, file), 'utf8');
        assert.equal(
          content.includes('@google/genai'),
          false,
          `${file} in ${dir} must not import @google/genai`,
        );
      }
    }
  });

  it('defines NEXORA_SYSTEM_PROMPT with all required assistant rules', () => {
    assert.match(NEXORA_SYSTEM_PROMPT, /español/i);
    assert.match(NEXORA_SYSTEM_PROMPT, /NEXORA Store/i);
    assert.match(NEXORA_SYSTEM_PROMPT, /Nunca inventes precios/i);
    assert.match(NEXORA_SYSTEM_PROMPT, /no dispones de información suficiente/i);
  });
});

describe('Phase 5 - GeminiProvider adapter & error mapping', () => {
  it('formats multi-turn messages for @google/genai and returns normalized metadata', async () => {
    let capturedRequest = null;

    const fakeClient = {
      models: {
        async generateContent(request) {
          capturedRequest = request;
          return {
            text: '  Hola, con gusto te ayudo en NEXORA Store.  ',
            usageMetadata: { totalTokenCount: 64 },
          };
        },
      },
    };

    const provider = new GeminiProvider({
      model: 'gemini-3.8-flash',
      temperature: 0.3,
      maxOutputTokens: 512,
      client: fakeClient,
    });

    const result = await provider.generateReply({
      systemPrompt: NEXORA_SYSTEM_PROMPT,
      messages: [
        { role: 'user', content: 'Hola' },
        { role: 'assistant', content: '¡Hola! ¿En qué te ayudo?' },
        { role: 'user', content: '¿Tienen envío gratis?' },
      ],
    });

    assert.equal(capturedRequest.model, 'gemini-3.8-flash');
    assert.equal(capturedRequest.config.systemInstruction, NEXORA_SYSTEM_PROMPT);
    assert.equal(capturedRequest.config.temperature, 0.3);
    assert.equal(capturedRequest.config.maxOutputTokens, 512);
    assert.deepEqual(capturedRequest.contents, [
      { role: 'user', parts: [{ text: 'Hola' }] },
      { role: 'model', parts: [{ text: '¡Hola! ¿En qué te ayudo?' }] },
      { role: 'user', parts: [{ text: '¿Tienen envío gratis?' }] },
    ]);

    assert.equal(result.text, 'Hola, con gusto te ayudo en NEXORA Store.');
    assert.equal(result.provider, 'gemini');
    assert.equal(result.model, 'gemini-3.8-flash');
    assert.equal(result.tokensUsed, 64);
    assert.equal(typeof result.latencyMs, 'number');
  });

  it('throws 503 AI_PROVIDER_NOT_CONFIGURED when GEMINI_API_KEY is missing', async () => {
    const provider = new GeminiProvider({
      apiKey: '',
      model: 'gemini-3.8-flash',
    });

    await assert.rejects(
      () =>
        provider.generateReply({
          systemPrompt: NEXORA_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: 'Hola' }],
        }),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 503 &&
        err.code === 'AI_PROVIDER_NOT_CONFIGURED',
    );
  });

  it('maps Gemini ApiError status codes to clean operational AppErrors', async () => {
    const cases = [
      { status: 401, expectedStatus: 502, expectedCode: 'AI_PROVIDER_AUTH_ERROR' },
      { status: 429, expectedStatus: 429, expectedCode: 'AI_RATE_LIMIT_EXCEEDED' },
      { status: 400, expectedStatus: 502, expectedCode: 'AI_PROVIDER_REQUEST_ERROR' },
      { status: 503, expectedStatus: 503, expectedCode: 'AI_PROVIDER_UNAVAILABLE' },
    ];

    for (const testCase of cases) {
      const provider = new GeminiProvider({
        model: 'gemini-3.8-flash',
        client: {
          models: {
            async generateContent() {
              throw new ApiError({
                message: 'Upstream API error',
                status: testCase.status,
              });
            },
          },
        },
      });

      await assert.rejects(
        () =>
          provider.generateReply({
            systemPrompt: NEXORA_SYSTEM_PROMPT,
            messages: [{ role: 'user', content: 'Prueba' }],
          }),
        (err) =>
          err instanceof AppError &&
          err.statusCode === testCase.expectedStatus &&
          err.code === testCase.expectedCode,
      );
    }
  });

  it('throws 502 AI_EMPTY_RESPONSE when provider returns blank text', async () => {
    const provider = new GeminiProvider({
      model: 'gemini-3.8-flash',
      client: {
        models: {
          async generateContent() {
            return { text: '   ' };
          },
        },
      },
    });

    await assert.rejects(
      () =>
        provider.generateReply({
          systemPrompt: NEXORA_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: 'Prueba' }],
        }),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 502 &&
        err.code === 'AI_EMPTY_RESPONSE',
    );
  });
});

describe('Phase 5 - Express POST /api/v1/chat integration with MySQL', () => {
  it('handles multi-turn chat, persists messages in MySQL, and validates errors', async () => {
    const env = loadEnv();
    const pool = createMysqlPool(env.db);
    const conversationRepository = new MysqlConversationRepository(pool);
    const recordedCalls = [];

    const mockGeminiClient = {
      models: {
        async generateContent(request) {
          recordedCalls.push(request);
          const turnNumber = recordedCalls.length;
          return {
            text:
              turnNumber === 1
                ? '¡Hola! Bienvenido a NEXORA Store. ¿En qué puedo ayudarte hoy?'
                : 'Por el momento no cuento con el precio exacto de ese artículo; con gusto te derivo con soporte.',
            usageMetadata: { totalTokenCount: 40 + turnNumber * 10 },
          };
        },
      },
    };

    const chatModelProvider = new GeminiProvider({
      model: env.ai.geminiModel,
      client: mockGeminiClient,
    });

    const app = createApp(env, { chatModelProvider, conversationRepository });
    const server = await startTestServer(app);
    let createdSessionToken = null;

    try {
      // Turn 1: creates new conversation + persists both messages
      const turn1Res = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Hola, necesito ayuda' }),
      });
      const turn1Body = await turn1Res.json();

      assert.equal(turn1Res.status, 200);
      assert.equal(turn1Body.success, true);
      assert.ok(turn1Body.data.conversationId);
      assert.equal(turn1Body.data.message.role, 'assistant');
      assert.equal(turn1Body.data.metadata.provider, 'gemini');
      assert.equal(turn1Body.data.metadata.model, env.ai.geminiModel);
      createdSessionToken = turn1Body.data.conversationId;

      // Turn 2: reuses conversation and sends multi-turn history to Gemini
      const turn2Res = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: createdSessionToken,
          message: '¿Cuánto cuesta un monitor que no está en la tienda?',
        }),
      });
      const turn2Body = await turn2Res.json();

      assert.equal(turn2Res.status, 200);
      assert.equal(turn2Body.data.conversationId, createdSessionToken);
      assert.equal(recordedCalls.length, 2);
      assert.equal(recordedCalls[1].contents.length, 3);
      assert.equal(recordedCalls[1].contents[1].role, 'model');

      // Verify MySQL actually persisted 4 messages (2 user + 2 assistant)
      const persistedConv =
        await conversationRepository.findBySessionToken(createdSessionToken);
      const persistedMsgs = await conversationRepository.listMessages(persistedConv.id);
      assert.equal(persistedMsgs.length, 4);
      assert.equal(persistedMsgs[1].aiProvider, 'gemini');
      assert.equal(persistedMsgs[1].aiModel, env.ai.geminiModel);

      // Validation error: empty message -> 400 VALIDATION_ERROR
      const badBodyRes = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '   ' }),
      });
      const badBody = await badBodyRes.json();
      assert.equal(badBodyRes.status, 400);
      assert.equal(badBody.error.code, 'VALIDATION_ERROR');

      // Unknown conversationId UUID -> 404 CONVERSATION_NOT_FOUND
      const unknownConvRes = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: '00000000-0000-4000-8000-000000000000',
          message: 'Hola',
        }),
      });
      const unknownConvBody = await unknownConvRes.json();
      assert.equal(unknownConvRes.status, 404);
      assert.equal(unknownConvBody.error.code, 'CONVERSATION_NOT_FOUND');
    } finally {
      await server.close();
      if (createdSessionToken) {
        await pool.execute('DELETE FROM conversations WHERE session_token = ?', [
          createdSessionToken,
        ]);
      }
      await closeMysqlPool(pool);
    }
  });

  it('returns 503 AI_PROVIDER_NOT_CONFIGURED when GEMINI_API_KEY is empty', async () => {
    const configWithoutKey = parseEnv({ GEMINI_API_KEY: '' });
    const app = createApp(configWithoutKey);
    const server = await startTestServer(app);

    try {
      const res = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Hola' }),
      });
      const body = await res.json();

      assert.equal(res.status, 503);
      assert.equal(body.success, false);
      assert.equal(body.error.code, 'AI_PROVIDER_NOT_CONFIGURED');
    } finally {
      await server.close();
    }
  });
});
