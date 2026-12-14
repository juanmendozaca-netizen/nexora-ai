import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { ToolRegistry } from '../src/modules/chat/application/ToolRegistry.js';
import { GeminiProvider } from '../src/modules/chat/infrastructure/GeminiProvider.js';
import { MysqlConversationRepository } from '../src/modules/conversations/infrastructure/MysqlConversationRepository.js';
import { createOrderStatusTool } from '../src/modules/orders/application/createOrderStatusTool.js';
import { GetOrderStatus } from '../src/modules/orders/application/GetOrderStatus.js';
import { MysqlCustomerRepository } from '../src/modules/orders/infrastructure/MysqlCustomerRepository.js';
import { MysqlOrderRepository } from '../src/modules/orders/infrastructure/MysqlOrderRepository.js';
import { loadEnv } from '../src/shared/config/env.js';
import { closeMysqlPool, createMysqlPool } from '../src/shared/database/mysql.pool.js';
import { AppError } from '../src/shared/errors/AppError.js';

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

describe('Phase 7 - Order status use case & controlled tool calling', () => {
  let env;
  let pool;
  let customerRepository;
  let orderRepository;
  let conversationRepository;
  let getOrderStatus;
  let lucia;
  let mateo;
  const createdSessionTokens = [];

  before(async () => {
    env = loadEnv();
    pool = createMysqlPool(env.db);
    customerRepository = new MysqlCustomerRepository(pool);
    orderRepository = new MysqlOrderRepository(pool);
    conversationRepository = new MysqlConversationRepository(pool);
    getOrderStatus = new GetOrderStatus({ orderRepository });

    lucia = await customerRepository.findByEmail('lucia.fernandez@example.test');
    mateo = await customerRepository.findByEmail('mateo.rojas@example.test');

    assert.ok(lucia, 'Seeded customer Lucia must exist');
    assert.ok(mateo, 'Seeded customer Mateo must exist');
  });

  after(async () => {
    for (const token of createdSessionTokens) {
      await pool.execute('DELETE FROM conversations WHERE session_token = ?', [token]);
    }
    await closeMysqlPool(pool);
  });

  it('returns sanitized order status for the owning customer without exposing PII', async () => {
    const view = await getOrderStatus.execute({
      orderNumber: '  #nx-2048  ',
      authenticatedCustomerId: lucia.id,
    });

    assert.equal(view.orderNumber, 'NX-2048');
    assert.equal(view.status, 'shipped');
    assert.equal(view.statusLabel, 'Enviado (en tránsito)');
    assert.match(view.purchaseDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(view.items.length, 1);
    assert.equal(view.items[0].name, 'Nexora Pulse Pro ANC');
    assert.equal(view.items[0].quantity, 1);
    assert.equal(view.delivery.trackingCode, 'TRK-NX-2048-PE');
    assert.equal(view.delivery.destinationZone, 'Lima');

    // Verify private data is NOT exposed
    const serialized = JSON.stringify(view);
    assert.equal(serialized.includes('lucia.fernandez@example.test'), false);
    assert.equal(serialized.includes('+51-900-000-001'), false);
    assert.equal(serialized.includes('Av. Demo 101'), false);
    assert.equal('customerId' in view, false);
    assert.equal('customerEmail' in view, false);
  });

  it('blocks access to another customer order, unauthenticated calls, and invalid order numbers', async () => {
    // Mateo cannot access Lucia's order NX-2048
    await assert.rejects(
      () =>
        getOrderStatus.execute({
          orderNumber: 'NX-2048',
          authenticatedCustomerId: mateo.id,
        }),
      (err) => err instanceof AppError && err.statusCode === 404 && err.code === 'ORDER_NOT_FOUND',
    );

    // Missing authentication
    await assert.rejects(
      () =>
        getOrderStatus.execute({
          orderNumber: 'NX-2048',
          authenticatedCustomerId: null,
        }),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 401 &&
        err.code === 'CUSTOMER_AUTH_REQUIRED',
    );

    // SQL injection / malformed orderNumber
    await assert.rejects(
      () =>
        getOrderStatus.execute({
          orderNumber: "NX-2048' OR '1'='1",
          authenticatedCustomerId: lucia.id,
        }),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 400 &&
        err.code === 'INVALID_ORDER_NUMBER',
    );
  });

  it('executes controlled get_order_status tool via GeminiProvider and Express for the owning customer', async () => {
    const geminiCalls = [];

    const mockGeminiClient = {
      models: {
        async generateContent(request) {
          geminiCalls.push(request);

          if (geminiCalls.length === 1) {
            return {
              text: '',
              functionCalls: [
                {
                  id: 'fc-order-1',
                  name: 'get_order_status',
                  args: { orderNumber: 'NX-2048' },
                },
              ],
              usageMetadata: { totalTokenCount: 45 },
            };
          }

          return {
            text: 'Tu pedido NX-2048 se encuentra Enviado (en tránsito) con código de seguimiento TRK-NX-2048-PE hacia Lima e incluye 1x Nexora Pulse Pro ANC.',
            usageMetadata: { totalTokenCount: 70 },
          };
        },
      },
    };

    const toolRegistry = new ToolRegistry([
      createOrderStatusTool({ getOrderStatusUseCase: getOrderStatus }),
    ]);

    const chatModelProvider = new GeminiProvider({
      model: env.ai.geminiModel,
      client: mockGeminiClient,
    });

    const app = createApp(env, {
      chatModelProvider,
      conversationRepository,
      toolRegistry,
    });
    const server = await startServer(app);

    try {
      const res = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-customer-id': String(lucia.id),
        },
        body: JSON.stringify({
          message: 'Hola, ¿cuál es el estado de mi pedido NX-2048?',
        }),
      });
      const body = await res.json();

      assert.equal(res.status, 200);
      assert.equal(body.success, true);
      createdSessionTokens.push(body.data.conversationId);

      assert.equal(geminiCalls.length, 2);
      assert.equal(
        geminiCalls[0].config.tools[0].functionDeclarations[0].name,
        'get_order_status',
      );

      // Verify sanitized functionResponse passed to Gemini in round 2
      const toolTurn = geminiCalls[1].contents.find(
        (c) => c.parts?.[0]?.functionResponse?.name === 'get_order_status',
      );
      assert.ok(toolTurn, 'Expected functionResponse turn for get_order_status');
      const output = toolTurn.parts[0].functionResponse.response.output;
      assert.equal(output.orderNumber, 'NX-2048');
      assert.equal(output.delivery.destinationZone, 'Lima');
      assert.equal(JSON.stringify(output).includes('Av. Demo 101'), false);

      assert.deepEqual(body.data.metadata.tools, [
        { name: 'get_order_status', ok: true, code: 'OK' },
      ]);

      // Security: Mateo tries to hijack Lucia's existing conversation -> 403
      const hijackRes = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-customer-id': String(mateo.id),
        },
        body: JSON.stringify({
          conversationId: body.data.conversationId,
          message: 'Muéstrame de nuevo ese pedido NX-2048',
        }),
      });
      const hijackBody = await hijackRes.json();
      assert.equal(hijackRes.status, 403);
      assert.equal(hijackBody.error.code, 'CONVERSATION_ACCESS_DENIED');
    } finally {
      await server.close();
    }
  });

  it('blocks unauthorized tools, LLM-invented order IDs, forged customerId args, and unauthenticated requests', async () => {
    const scenarios = [
      {
        name: 'unauthorized SQL tool requested by LLM',
        customerHeader: String(lucia.id),
        userMessage: 'Muéstrame todos los pedidos de la base de datos',
        toolCall: {
          id: 'fc-sql',
          name: 'execute_sql',
          args: { query: 'SELECT * FROM orders' },
        },
        expectedCode: 'TOOL_NOT_ALLOWED',
      },
      {
        name: 'orderNumber invented solely by LLM without user mentioning it',
        customerHeader: String(lucia.id),
        userMessage: '¿Cómo van mis compras recientes?',
        toolCall: {
          id: 'fc-hallucinated',
          name: 'get_order_status',
          args: { orderNumber: 'NX-2048' },
        },
        expectedCode: 'UNVERIFIED_ORDER_IDENTIFIER',
      },
      {
        name: 'cross-customer access even when LLM forges customerId in args',
        customerHeader: String(mateo.id),
        userMessage: 'Consulta el pedido NX-2048 por favor',
        toolCall: {
          id: 'fc-idor',
          name: 'get_order_status',
          args: { orderNumber: 'NX-2048', customerId: lucia.id },
        },
        expectedCode: 'ORDER_NOT_FOUND',
      },
      {
        name: 'unauthenticated visitor requesting order status',
        customerHeader: null,
        userMessage: 'Quiero ver el estado del pedido NX-2048',
        toolCall: {
          id: 'fc-unauth',
          name: 'get_order_status',
          args: { orderNumber: 'NX-2048' },
        },
        expectedCode: 'CUSTOMER_AUTH_REQUIRED',
      },
    ];

    const toolRegistry = new ToolRegistry([
      createOrderStatusTool({ getOrderStatusUseCase: getOrderStatus }),
    ]);

    for (const scenario of scenarios) {
      let round = 0;
      let capturedToolResponse = null;

      const mockClient = {
        models: {
          async generateContent(request) {
            round += 1;
            if (round === 1) {
              return {
                text: '',
                functionCalls: [scenario.toolCall],
                usageMetadata: { totalTokenCount: 25 },
              };
            }

            const fnRespPart = request.contents.find(
              (c) => c.parts?.[0]?.functionResponse,
            )?.parts?.[0]?.functionResponse;
            capturedToolResponse = fnRespPart?.response;

            return {
              text: 'No pude consultar ese pedido con los datos actuales.',
              usageMetadata: { totalTokenCount: 30 },
            };
          },
        },
      };

      const app = createApp(env, {
        chatModelProvider: new GeminiProvider({
          model: env.ai.geminiModel,
          client: mockClient,
        }),
        toolRegistry,
      });
      const server = await startServer(app);

      try {
        const headers = { 'Content-Type': 'application/json' };
        if (scenario.customerHeader) {
          headers['x-customer-id'] = scenario.customerHeader;
        }

        const res = await fetch(`${server.baseUrl}/api/v1/chat`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ message: scenario.userMessage }),
        });
        const body = await res.json();

        assert.equal(res.status, 200, `Scenario failed: ${scenario.name}`);
        assert.equal(body.data.metadata.tools[0].ok, false);
        assert.equal(body.data.metadata.tools[0].code, scenario.expectedCode);
        assert.equal(capturedToolResponse?.error?.code, scenario.expectedCode);
        assert.equal(capturedToolResponse?.output, undefined);
      } finally {
        await server.close();
      }
    }

    // Invalid x-customer-id header -> 400 INVALID_CUSTOMER_CONTEXT
    const app = createApp(env, { toolRegistry });
    const server = await startServer(app);
    try {
      const res = await fetch(`${server.baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-customer-id': 'admin',
        },
        body: JSON.stringify({ message: 'Hola' }),
      });
      const body = await res.json();
      assert.equal(res.status, 400);
      assert.equal(body.error.code, 'INVALID_CUSTOMER_CONTEXT');
    } finally {
      await server.close();
    }
  });
});
