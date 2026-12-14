-- Seed 004: Fictional conversations and initial messages
-- Safe / idempotent: uses INSERT IGNORE on unique session_token and NOT EXISTS for messages.

USE nexora_ai;

-- Conversation 1: Identified customer asking about order NX-2048
INSERT IGNORE INTO conversations (
  customer_id,
  session_token,
  title,
  channel,
  status
)
SELECT
  c.id,
  '11111111-1111-4111-8111-111111111101',
  'Consulta de estado del pedido NX-2048',
  'web',
  'open'
FROM customers c
WHERE c.email = 'lucia.fernandez@example.test';

-- Conversation 2: Anonymous storefront visitor asking about shipping policy
INSERT IGNORE INTO conversations (
  customer_id,
  session_token,
  title,
  channel,
  status
)
VALUES (
  NULL,
  '11111111-1111-4111-8111-111111111102',
  'Consulta sobre envios y devoluciones',
  'mobile',
  'closed'
);

-- Messages for Conversation 1
INSERT INTO messages (conversation_id, role, content, ai_provider, ai_model, tokens_used, latency_ms)
SELECT
  conv.id,
  'user',
  'Hola, quiero consultar el estado de mi pedido NX-2048.',
  NULL,
  NULL,
  NULL,
  NULL
FROM conversations conv
WHERE conv.session_token = '11111111-1111-4111-8111-111111111101'
  AND NOT EXISTS (
    SELECT 1
    FROM messages m
    WHERE m.conversation_id = conv.id
      AND m.role = 'user'
      AND m.content = 'Hola, quiero consultar el estado de mi pedido NX-2048.'
  );

INSERT INTO messages (conversation_id, role, content, ai_provider, ai_model, tokens_used, latency_ms)
SELECT
  conv.id,
  'assistant',
  'Tu pedido NX-2048 se encuentra en estado enviado con codigo de seguimiento TRK-NX-2048-PE y entrega estimada para manana.',
  'simulated',
  'seed-v1',
  42,
  120
FROM conversations conv
WHERE conv.session_token = '11111111-1111-4111-8111-111111111101'
  AND NOT EXISTS (
    SELECT 1
    FROM messages m
    WHERE m.conversation_id = conv.id
      AND m.role = 'assistant'
      AND m.content = 'Tu pedido NX-2048 se encuentra en estado enviado con codigo de seguimiento TRK-NX-2048-PE y entrega estimada para manana.'
  );

-- Messages for Conversation 2
INSERT INTO messages (conversation_id, role, content, ai_provider, ai_model, tokens_used, latency_ms)
SELECT
  conv.id,
  'user',
  'El envio es gratis?',
  NULL,
  NULL,
  NULL,
  NULL
FROM conversations conv
WHERE conv.session_token = '11111111-1111-4111-8111-111111111102'
  AND NOT EXISTS (
    SELECT 1
    FROM messages m
    WHERE m.conversation_id = conv.id
      AND m.role = 'user'
      AND m.content = 'El envio es gratis?'
  );

INSERT INTO messages (conversation_id, role, content, ai_provider, ai_model, tokens_used, latency_ms)
SELECT
  conv.id,
  'assistant',
  'Si, el envio estandar es gratuito en compras desde $99 USD. En pedidos menores tiene un costo fijo de $6.90 USD.',
  'simulated',
  'seed-v1',
  35,
  95
FROM conversations conv
WHERE conv.session_token = '11111111-1111-4111-8111-111111111102'
  AND NOT EXISTS (
    SELECT 1
    FROM messages m
    WHERE m.conversation_id = conv.id
      AND m.role = 'assistant'
      AND m.content = 'Si, el envio estandar es gratuito en compras desde $99 USD. En pedidos menores tiene un costo fijo de $6.90 USD.'
  );
