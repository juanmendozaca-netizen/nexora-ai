-- Seed 003: Fictional orders and order_items
-- Safe / idempotent: uses INSERT IGNORE on unique order_number and (order_id, product_id).

USE nexora_ai;

INSERT IGNORE INTO orders (
  order_number,
  customer_id,
  status,
  subtotal,
  shipping_cost,
  total_amount,
  currency,
  shipping_address,
  tracking_code,
  estimated_delivery_date
)
SELECT
  'NX-2048',
  c.id,
  'shipped',
  189.00,
  0.00,
  189.00,
  'USD',
  'Av. Demo 101, Lima',
  'TRK-NX-2048-PE',
  DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY)
FROM customers c
WHERE c.email = 'lucia.fernandez@example.test';

INSERT IGNORE INTO orders (
  order_number,
  customer_id,
  status,
  subtotal,
  shipping_cost,
  total_amount,
  currency,
  shipping_address,
  tracking_code,
  estimated_delivery_date
)
SELECT
  'NX-2049',
  c.id,
  'delivered',
  233.00,
  0.00,
  233.00,
  'USD',
  'Calle Ficticia 250, Arequipa',
  'TRK-NX-2049-PE',
  DATE_SUB(CURRENT_DATE, INTERVAL 2 DAY)
FROM customers c
WHERE c.email = 'mateo.rojas@example.test';

INSERT IGNORE INTO orders (
  order_number,
  customer_id,
  status,
  subtotal,
  shipping_cost,
  total_amount,
  currency,
  shipping_address,
  tracking_code,
  estimated_delivery_date
)
SELECT
  'NX-2050',
  c.id,
  'processing',
  79.00,
  6.90,
  85.90,
  'USD',
  'Jr. Prueba 412, Trujillo',
  NULL,
  DATE_ADD(CURRENT_DATE, INTERVAL 3 DAY)
FROM customers c
WHERE c.email = 'camila.silva@example.test';

INSERT IGNORE INTO orders (
  order_number,
  customer_id,
  status,
  subtotal,
  shipping_cost,
  total_amount,
  currency,
  shipping_address,
  tracking_code,
  estimated_delivery_date
)
SELECT
  'NX-2051',
  c.id,
  'pending',
  487.00,
  0.00,
  487.00,
  'USD',
  'Av. Demo 101, Lima',
  NULL,
  DATE_ADD(CURRENT_DATE, INTERVAL 4 DAY)
FROM customers c
WHERE c.email = 'lucia.fernandez@example.test';

-- Order items for NX-2048
INSERT IGNORE INTO order_items (
  order_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  line_total
)
SELECT o.id, p.id, p.name, 1, 189.00, 189.00
FROM orders o
JOIN products p ON p.sku = 'NX-AUD-001'
WHERE o.order_number = 'NX-2048';

-- Order items for NX-2049
INSERT IGNORE INTO order_items (
  order_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  line_total
)
SELECT o.id, p.id, p.name, 1, 139.00, 139.00
FROM orders o
JOIN products p ON p.sku = 'NX-DSK-003'
WHERE o.order_number = 'NX-2049';

INSERT IGNORE INTO order_items (
  order_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  line_total
)
SELECT o.id, p.id, p.name, 1, 94.00, 94.00
FROM orders o
JOIN products p ON p.sku = 'NX-ACC-004'
WHERE o.order_number = 'NX-2049';

-- Order items for NX-2050
INSERT IGNORE INTO order_items (
  order_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  line_total
)
SELECT o.id, p.id, p.name, 1, 79.00, 79.00
FROM orders o
JOIN products p ON p.sku = 'NX-DSK-006'
WHERE o.order_number = 'NX-2050';

-- Order items for NX-2051
INSERT IGNORE INTO order_items (
  order_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  line_total
)
SELECT o.id, p.id, p.name, 1, 249.00, 249.00
FROM orders o
JOIN products p ON p.sku = 'NX-WCH-002'
WHERE o.order_number = 'NX-2051';

INSERT IGNORE INTO order_items (
  order_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  line_total
)
SELECT o.id, p.id, p.name, 2, 119.00, 238.00
FROM orders o
JOIN products p ON p.sku = 'NX-AUD-005'
WHERE o.order_number = 'NX-2051';
