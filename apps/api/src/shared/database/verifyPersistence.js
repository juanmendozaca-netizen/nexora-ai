import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { MysqlConversationRepository } from '../../modules/conversations/infrastructure/MysqlConversationRepository.js';
import { MysqlProductRepository } from '../../modules/knowledge-base/infrastructure/MysqlProductRepository.js';
import { MysqlCustomerRepository } from '../../modules/orders/infrastructure/MysqlCustomerRepository.js';
import { MysqlOrderRepository } from '../../modules/orders/infrastructure/MysqlOrderRepository.js';
import { loadEnv } from '../config/env.js';
import { AppError } from '../errors/AppError.js';
import {
  closeMysqlPool,
  createMysqlPool,
  verifyMysqlConnection,
} from './mysql.pool.js';

const EXPECTED_TABLES = {
  customers: ['id', 'full_name', 'email', 'phone', 'status', 'created_at', 'updated_at'],
  conversations: [
    'id',
    'customer_id',
    'session_token',
    'title',
    'channel',
    'status',
    'started_at',
    'ended_at',
    'created_at',
    'updated_at',
  ],
  messages: [
    'id',
    'conversation_id',
    'role',
    'content',
    'ai_provider',
    'ai_model',
    'tokens_used',
    'latency_ms',
    'created_at',
  ],
  products: [
    'id',
    'sku',
    'name',
    'category',
    'description',
    'specs',
    'price',
    'currency',
    'stock_quantity',
    'is_active',
    'created_at',
    'updated_at',
  ],
  orders: [
    'id',
    'order_number',
    'customer_id',
    'status',
    'subtotal',
    'shipping_cost',
    'total_amount',
    'currency',
    'shipping_address',
    'tracking_code',
    'estimated_delivery_date',
    'created_at',
    'updated_at',
  ],
  order_items: [
    'id',
    'order_id',
    'product_id',
    'product_name_snapshot',
    'quantity',
    'unit_price',
    'line_total',
    'created_at',
  ],
};

const EXPECTED_FOREIGN_KEYS = [
  'conversations.customer_id->customers.id',
  'messages.conversation_id->conversations.id',
  'orders.customer_id->customers.id',
  'order_items.order_id->orders.id',
  'order_items.product_id->products.id',
];

async function verifySchema(pool, databaseName) {
  const [tableRows] = await pool.execute(
    `SELECT TABLE_NAME AS tableName
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ?`,
    [databaseName],
  );

  const existingTables = new Set(tableRows.map((row) => row.tableName));
  for (const tableName of Object.keys(EXPECTED_TABLES)) {
    assert.ok(existingTables.has(tableName), `Missing expected table: ${tableName}`);
  }

  for (const [tableName, expectedColumns] of Object.entries(EXPECTED_TABLES)) {
    const [columnRows] = await pool.execute(
      `SELECT COLUMN_NAME AS columnName
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
      [databaseName, tableName],
    );

    const actualColumns = new Set(columnRows.map((row) => row.columnName));
    for (const column of expectedColumns) {
      assert.ok(
        actualColumns.has(column),
        `Missing expected column ${tableName}.${column}`,
      );
    }
  }

  const [fkRows] = await pool.execute(
    `SELECT CONCAT(TABLE_NAME, '.', COLUMN_NAME, '->', REFERENCED_TABLE_NAME, '.', REFERENCED_COLUMN_NAME) AS fkRelation
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL`,
    [databaseName],
  );

  const existingFks = new Set(fkRows.map((row) => row.fkRelation));
  for (const fk of EXPECTED_FOREIGN_KEYS) {
    assert.ok(existingFks.has(fk), `Missing expected foreign key: ${fk}`);
  }
}

async function run() {
  const env = loadEnv();
  const pool = createMysqlPool(env.db);

  const createdIds = {
    orderId: null,
    conversationId: null,
    customerId: null,
  };

  try {
    // 1. Verify live connection
    const connInfo = await verifyMysqlConnection(pool);
    assert.equal(connInfo.ok, 1);
    assert.equal(connInfo.databaseName, env.db.database);
    console.log(
      `PASS [1/5]: Connected to MySQL (${connInfo.serverVersion}) database "${connInfo.databaseName}"`,
    );

    // 2. Verify schema matches relational model
    await verifySchema(pool, env.db.database);
    console.log(
      `PASS [2/5]: All 6 tables, columns, and 5 foreign key relations match the ER model`,
    );

    const customerRepo = new MysqlCustomerRepository(pool);
    const productRepo = new MysqlProductRepository(pool);
    const orderRepo = new MysqlOrderRepository(pool);
    const conversationRepo = new MysqlConversationRepository(pool);

    // 3. Query seeded records and verify relations
    const customers = await customerRepo.listAll();
    const products = await productRepo.listActive();
    const seededOrder = await orderRepo.findByOrderNumberWithItems('NX-2048');
    const seededConv = await conversationRepo.findBySessionToken(
      '11111111-1111-4111-8111-111111111101',
    );
    const seededMessages = seededConv
      ? await conversationRepo.listMessages(seededConv.id)
      : [];

    assert.ok(customers.length >= 4, 'Expected seeded customers');
    assert.ok(products.length >= 6, 'Expected seeded products');
    assert.ok(seededOrder, 'Expected seeded order NX-2048');
    assert.equal(seededOrder.items.length, 1);
    assert.equal(seededOrder.items[0].sku, 'NX-AUD-001');
    assert.ok(seededConv, 'Expected seeded conversation');
    assert.ok(seededMessages.length >= 2, 'Expected seeded messages');
    console.log(
      `PASS [3/5]: Queried seeds (${customers.length} customers, ${products.length} products, order ${seededOrder.orderNumber} with ${seededOrder.items.length} item, ${seededMessages.length} messages)`,
    );

    // 4. Insert fictional test records, query back, and verify relations
    const uniqueSuffix = crypto.randomBytes(4).toString('hex');
    const testCustomer = await customerRepo.create({
      fullName: 'Cliente Prueba Temporal',
      email: `test.persistence.${uniqueSuffix}@example.test`,
      phone: '+51-900-000-999',
    });
    createdIds.customerId = testCustomer.id;

    const testConversation = await conversationRepo.create({
      customerId: testCustomer.id,
      title: 'Prueba de persistencia temporal',
      channel: 'web',
    });
    createdIds.conversationId = testConversation.id;

    const userMsg = await conversationRepo.addMessage({
      conversationId: testConversation.id,
      role: 'user',
      content: 'Mensaje ficticio de verificacion',
    });
    const assistantMsg = await conversationRepo.addMessage({
      conversationId: testConversation.id,
      role: 'assistant',
      content: 'Respuesta ficticia de verificacion',
      aiProvider: 'simulated',
      aiModel: 'test-model',
      tokensUsed: 18,
      latencyMs: 50,
    });
    const convMessages = await conversationRepo.listMessages(testConversation.id);
    assert.equal(convMessages.length, 2);
    assert.equal(convMessages[0].id, userMsg.id);
    assert.equal(convMessages[1].id, assistantMsg.id);

    const firstProduct = products[0];
    const testOrderNumber = `NX-TEST-${uniqueSuffix.toUpperCase()}`;
    const testOrder = await orderRepo.createOrderWithItems({
      orderNumber: testOrderNumber,
      customerId: testCustomer.id,
      status: 'pending',
      subtotal: firstProduct.price,
      shippingCost: 0,
      totalAmount: firstProduct.price,
      shippingAddress: 'Calle Prueba 123, Lima',
      items: [
        {
          productId: firstProduct.id,
          productNameSnapshot: firstProduct.name,
          quantity: 1,
          unitPrice: firstProduct.price,
          lineTotal: firstProduct.price,
        },
      ],
    });
    createdIds.orderId = testOrder.id;
    assert.equal(testOrder.customerId, testCustomer.id);
    assert.equal(testOrder.items.length, 1);
    assert.equal(testOrder.items[0].productId, firstProduct.id);
    console.log(
      `PASS [4/5]: Inserted & verified transactional order ${testOrder.orderNumber}, customer, conversation, and 2 messages`,
    );

    // 5. Verify persistence error handling (UNIQUE, FK, CHECK)
    await assert.rejects(
      () =>
        customerRepo.create({
          fullName: 'Duplicado',
          email: testCustomer.email,
        }),
      (err) => err instanceof AppError && err.code === 'DB_DUPLICATE_ENTRY' && err.statusCode === 409,
    );

    await assert.rejects(
      () =>
        conversationRepo.addMessage({
          conversationId: 999999999,
          role: 'user',
          content: 'Mensaje con FK inexistente',
        }),
      (err) =>
        err instanceof AppError &&
        err.code === 'DB_FOREIGN_KEY_VIOLATION' &&
        err.statusCode === 400,
    );

    await assert.rejects(
      () =>
        productRepo.create({
          sku: `NX-BAD-${uniqueSuffix}`,
          name: 'Producto Precio Negativo',
          category: 'Test',
          description: 'Debe fallar por CHECK constraint',
          price: -10,
        }),
      (err) =>
        err instanceof AppError &&
        err.code === 'DB_CONSTRAINT_VIOLATION' &&
        err.statusCode === 400,
    );

    console.log(
      'PASS [5/5]: Persistence error handling verified (UNIQUE -> 409, FK -> 400, CHECK -> 400)',
    );
  } finally {
    // Cleanup ONLY temporary records inserted by this verification script
    if (createdIds.orderId) {
      await pool.execute('DELETE FROM orders WHERE id = ?', [createdIds.orderId]);
    }
    if (createdIds.conversationId) {
      await pool.execute('DELETE FROM conversations WHERE id = ?', [
        createdIds.conversationId,
      ]);
    }
    if (createdIds.customerId) {
      await pool.execute('DELETE FROM customers WHERE id = ?', [
        createdIds.customerId,
      ]);
    }
    await closeMysqlPool(pool);
  }
}

run().catch((error) => {
  console.error('FAIL:', error.code ? `[${error.code}] ${error.message}` : error);
  process.exit(1);
});
