# ADR-006: Estrategia de tool calling controlado y defensa en profundidad para pedidos

- **Estado:** Aceptada
- **Fecha:** 2026-12-13

## Contexto

Permitir que un asistente con IA consulte pedidos reales en MySQL introduce riesgos críticos de seguridad: ejecución arbitraria de SQL, acceso horizontal a pedidos de otros clientes (IDOR), manipulación por *prompt injection* para inventar o enumerar números de pedido y exposición innecesaria de datos personales (PII).

## Decisión

1. **Sin SQL directo desde el LLM:** toda operación permitida se declara en un `ToolRegistry` de lista blanca (`get_order_status` con `additionalProperties: false`) y se ejecuta a través del caso de uso `GetOrderStatus` sobre consultas parametrizadas.
2. **Abstracción de tool calling:** `ChatModelProvider` define declaraciones neutrales en JSON Schema y turnos `toolCalls`/`tool`, de modo que solo `GeminiProvider` conoce el formato `functionDeclarations`/`functionResponse` de `@google/genai`.
3. **Triple defensa en acceso a pedidos:**
   - La identidad del cliente (`authenticatedCustomerId`) proviene exclusivamente del contexto confiable del servidor/sesión, ignorando cualquier `customerId` en los argumentos del LLM.
   - `createOrderStatusTool` exige que el `orderNumber` solicitado haya sido escrito explícitamente por el usuario en la conversación (`UNVERIFIED_ORDER_IDENTIFIER`).
   - `MysqlOrderRepository` filtra por `WHERE order_number = ? AND customer_id = ?` y `GetOrderStatus` devuelve el mismo `404 ORDER_NOT_FOUND` tanto si el pedido no existe como si pertenece a otro cliente.
4. **Minimización de datos:** `orderSanitizer.js` entrega al modelo únicamente estado, fecha, productos, código de seguimiento, fecha estimada y zona/ciudad, ocultando correo, teléfono, dirección exacta e IDs internos.

## Consecuencias

- **Positivas:** reduce drásticamente la superficie de ataque ante *prompt injection* e IDOR y mantiene las pruebas de seguridad totalmente automatizables.
- **Negativas / Consideraciones:** el middleware actual `customerContext.js` lee `x-customer-id` como punto de extensión para entorno de desarrollo/demostración; en producción deberá sustituirse por autenticación real (JWT o sesiones firmadas HTTP-only).
