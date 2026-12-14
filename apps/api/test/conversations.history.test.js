import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import {
  fetchConversationHistory,
  sendChatMessage,
} from '../../web/src/services/chatService.js';
import { createApp } from '../src/app.js';
import { ChatModelProvider } from '../src/modules/chat/domain/ChatModelProvider.js';
import { MysqlConversationRepository } from '../src/modules/conversations/infrastructure/MysqlConversationRepository.js';
import { MysqlCustomerRepository } from '../src/modules/orders/infrastructure/MysqlCustomerRepository.js';
import { loadEnv } from '../src/shared/config/env.js';
import { closeMysqlPool, createMysqlPool } from '../src/shared/database/mysql.pool.js';

class StubChatProvider extends ChatModelProvider {
  getProviderName() {
    return 'gemini';
  }

  getModelName() {
    return 'gemini-3.8-flash';
  }

  async generateReply({ messages }) {
    const lastUserMessage = messages[messages.length - 1]?.content ?? '';
    return {
      text: `Respuesta integrada para: ${lastUserMessage}`,
      toolCalls: [],
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      tokensUsed: 32,
      latencyMs: 15,
    };
  }
}

async function startServer(app) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}/api/v1`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe('Phase 8 - Frontend chatService <-> Express REST API <-> MySQL history integration', () => {
  let env;
  let pool;
  let conversationRepository;
  let customerRepository;
  let lucia;
  let mateo;
  const createdSessionTokens = [];

  before(async () => {
    env = loadEnv();
    pool = createMysqlPool(env.db);
    conversationRepository = new MysqlConversationRepository(pool);
    customerRepository = new MysqlCustomerRepository(pool);

    lucia = await customerRepository.findByEmail('lucia.fernandez@example.test');
    mateo = await customerRepository.findByEmail('mateo.rojas@example.test');
    assert.ok(lucia && mateo);
  });

  after(async () => {
    for (const token of createdSessionTokens) {
      await pool.execute('DELETE FROM conversations WHERE session_token = ?', [token]);
    }
    await closeMysqlPool(pool);
  });

  it('sends messages via frontend chatService, persists in MySQL, restores history, and enforces ownership', async () => {
    const app = createApp(env, {
      chatModelProvider: new StubChatProvider(),
      conversationRepository,
    });
    const server = await startServer(app);

    try {
      // 1. First message from frontend service (authenticated as Lucia)
      const turn1 = await sendChatMessage({
        message: 'Hola desde el frontend de NEXORA',
        customerId: lucia.id,
        baseUrl: server.baseUrl,
      });
      assert.ok(turn1.conversationId);
      assert.equal(turn1.message.role, 'assistant');
      assert.match(turn1.message.content, /Hola desde el frontend de NEXORA/);
      createdSessionTokens.push(turn1.conversationId);

      // 2. Second message in same conversation
      const turn2 = await sendChatMessage({
        message: 'Segunda pregunta de seguimiento',
        conversationId: turn1.conversationId,
        customerId: lucia.id,
        baseUrl: server.baseUrl,
      });
      assert.equal(turn2.conversationId, turn1.conversationId);

      // 3. Reload full conversation history via frontend service
      const restored = await fetchConversationHistory({
        conversationId: turn1.conversationId,
        customerId: lucia.id,
        baseUrl: server.baseUrl,
      });
      assert.equal(restored.conversationId, turn1.conversationId);
      assert.equal(restored.messages.length, 4);
      assert.equal(restored.messages[0].role, 'user');
      assert.equal(restored.messages[0].content, 'Hola desde el frontend de NEXORA');
      assert.equal(restored.messages[3].role, 'assistant');

      // 4. Another customer (Mateo) cannot read Lucia's conversation history -> 403
      const forbiddenRes = await fetch(
        `${server.baseUrl}/conversations/${turn1.conversationId}/messages`,
        {
          headers: { 'x-customer-id': String(mateo.id) },
        },
      );
      const forbiddenBody = await forbiddenRes.json();
      assert.equal(forbiddenRes.status, 403);
      assert.equal(forbiddenBody.error.code, 'CONVERSATION_ACCESS_DENIED');

      // 5. Invalid session UUID -> 400 INVALID_SESSION_TOKEN
      const invalidUuidRes = await fetch(
        `${server.baseUrl}/conversations/not-a-uuid/messages`,
      );
      const invalidUuidBody = await invalidUuidRes.json();
      assert.equal(invalidUuidRes.status, 400);
      assert.equal(invalidUuidBody.error.code, 'INVALID_SESSION_TOKEN');

      // 6. Non-existent session UUID -> 404 CONVERSATION_NOT_FOUND
      const notFoundRes = await fetch(
        `${server.baseUrl}/conversations/00000000-0000-4000-8000-000000000000/messages`,
      );
      const notFoundBody = await notFoundRes.json();
      assert.equal(notFoundRes.status, 404);
      assert.equal(notFoundBody.error.code, 'CONVERSATION_NOT_FOUND');
    } finally {
      await server.close();
    }
  });
});
