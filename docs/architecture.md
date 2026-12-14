# Arquitectura de NEXORA AI

## 1. Visión general del sistema

**NEXORA AI** implementa una arquitectura cliente-servidor dentro de un monorepo `pnpm`, donde toda la lógica de negocio, seguridad, acceso a datos y comunicación con modelos generativos reside exclusivamente en el backend (`apps/api`):

```text
[apps/web: React 19 + Vite]
   │ HTTP/JSON (POST /api/v1/chat, GET /api/v1/conversations/:id/messages)
   ▼
[apps/api: Express 5 + Zod + Helmet + CORS]
   ├──► Presentation (rutas, esquemas Zod, controladores)
   ├──► Application (ChatService, SendMessage, ToolRegistry,
   │                 GetConversationHistory, GetOrderStatus,
   │                 IngestKnowledgeBase, RetrieveKnowledge)
   ├──► Domain (contratos ChatModelProvider, EmbeddingProvider, VectorStore,
   │            Repositorios, SystemPrompt, PromptContextBuilder,
   │            DocumentChunker, OrderSanitizer)
   └──► Infrastructure
          ├──► Google Gemini (@google/genai) — Chat y Embeddings
          ├──► MySQL / MariaDB (mysql2/promise) — Datos transaccionales e historial
          └──► Qdrant (@qdrant/js-client-rest) — Vectores y búsqueda semántica RAG
```

---

## 2. Arquitectura modular inspirada en Clean Architecture (`apps/api`)

Cada módulo de negocio separa responsabilidades con dependencias dirigidas hacia `domain/`:

```text
presentation ──► application ──► domain
                      ▲
                infrastructure
```

### Módulos implementados

- **`modules/chat/`**:
  - `domain/`: contrato `ChatModelProvider`, `NEXORA_SYSTEM_PROMPT`, `PromptContextBuilder`.
  - `application/`: `SendMessage`, `ChatService`, `ToolRegistry` (lista blanca de herramientas).
  - `infrastructure/`: `GeminiProvider` (único adaptador del SDK `@google/genai` para chat), `createChatModelProvider`.
  - `presentation/`: `chat.schemas.js`, `chat.controller.js`, `chat.routes.js`.
- **`modules/conversations/`**:
  - `domain/`: contrato `ConversationRepository`.
  - `application/`: `GetConversationHistory` (con validación UUID y control de propiedad).
  - `infrastructure/`: `MysqlConversationRepository`.
  - `presentation/`: `conversations.controller.js`, `conversations.routes.js`.
- **`modules/knowledge-base/`**:
  - `data/`: 5 documentos Markdown ficticios (`shipping-policy.md`, `returns-policy.md`, `warranty-policy.md`, `products-catalog.md`, `faq.md`).
  - `domain/`: `EmbeddingProvider`, `VectorStore`, `ProductRepository`, `DocumentChunker`, `validateVector`.
  - `application/`: pipelines estrictamente separados — `IngestKnowledgeBase` (offline) y `RetrieveKnowledge` (query-time).
  - `infrastructure/`: `GeminiEmbeddingProvider`, `createEmbeddingProvider`, `QdrantVectorStore`, `FileSystemDocumentLoader`, `MysqlProductRepository`.
  - `presentation/`: `ingest.cli.js` (`pnpm rag:ingest`).
- **`modules/orders/`**:
  - `domain/`: `OrderRepository`, `CustomerRepository`, `orderSanitizer` (DTO seguro sin PII).
  - `application/`: `GetOrderStatus`, `createOrderStatusTool` (`get_order_status`).
  - `infrastructure/`: `MysqlOrderRepository` (consulta con `WHERE order_number = ? AND customer_id = ?`), `MysqlCustomerRepository`.
- **`shared/`**:
  - `config/env.js`: carga y validación *fail-fast* de variables de entorno con Zod.
  - `database/`: `mysql.pool.js`, `mysqlErrors.js`, `qdrant.client.js`, `migrations/`, `seeds/`, `verifyPersistence.js`.
  - `errors/AppError.js`: jerarquía de errores operacionales.
  - `middlewares/`: `security.js`, `customerContext.js`, `notFoundHandler.js`, `errorHandler.js`.

---

## 3. Flujo de una conversación (RAG + Tool Calling + Persistencia)

1. El frontend envía `POST /api/v1/chat` con `{ message, conversationId?, channel? }` y el header opcional `x-customer-id`.
2. Express aplica seguridad (`helmet`, `cors`), parsing con límite de tamaño (`BODY_LIMIT`), `attachCustomerContext` y validación Zod en `chat.controller.js`.
3. `SendMessage` crea o recupera la conversación en MySQL, verifica que no pertenezca a otro cliente y carga el historial reciente.
4. Si RAG está activo, `RetrieveKnowledge` genera el embedding de la consulta (`RETRIEVAL_QUERY`), consulta Qdrant por similitud coseno con `topK` y `scoreThreshold`, y `PromptContextBuilder` construye el contexto verificado (o la instrucción explícita de no inventar datos si no hubo coincidencias).
5. `SendMessage` invoca `ChatModelProvider.generateReply()` exponiendo únicamente las herramientas registradas en `ToolRegistry` (`get_order_status`).
6. Si el modelo solicita `get_order_status`:
   - `ToolRegistry` verifica que la herramienta esté autorizada (bloquea cualquier otra operación o SQL).
   - `createOrderStatusTool` verifica que el `orderNumber` haya sido escrito explícitamente por el usuario en la conversación e ignora cualquier `customerId` enviado por el LLM.
   - `GetOrderStatus` consulta MySQL filtrando por el `authenticatedCustomerId` de sesión y devuelve solo campos no sensibles (`toSafeOrderStatusView`).
   - El resultado se retorna al modelo como `functionResponse` (máximo `2` rondas) para redactar la respuesta final en español.
7. Se persisten los mensajes en MySQL (incluyendo `ai_provider`, `ai_model`, `tokens_used`, `latency_ms`) y se devuelve la respuesta estructurada al frontend junto con `metadata.rag` y `metadata.tools`.

---

## 4. Arquitectura del Frontend (`apps/web`)

Organizado por responsabilidades sin exponer claves ni lógica sensible:

- **`src/services/`**: `chatService.js` (cliente HTTP hacia `/api/v1/chat` y `/api/v1/conversations/:id/messages` con traducción amigable de errores) y `storeCatalog.js`.
- **`src/hooks/`**: `useChat.js` (estado de conversación, persistencia de `sessionToken` por perfil en `localStorage`, hidratación de historial desde MySQL y envío de mensajes).
- **`src/components/`**: componentes reutilizables (`Button`, `Badge`, `Avatar`, `Icons`, `ProductCard`, `StoreHeader`).
- **`src/features/chat/`**: componentes presentacionales (`ChatPanel`, `EmptyChatState`, `MessageList`, `MessageBubble`, `TypingIndicator`, `ChatInput`).
- **`src/pages/`**: `StorefrontPage.jsx` con diseño responsive (panel fijo en escritorio y drawer móvil).

---

## 5. Seguridad y reglas transversales

- **Cero secretos en el frontend:** verificado automáticamente en pruebas (`foundation.security.test.js`).
- **Aislamiento de SDKs:** verificado automáticamente que `domain/` y `application/` nunca importan `@google/genai` ni `@qdrant/js-client-rest`.
- **Consultas parametrizadas:** todas las consultas SQL usan placeholders `?` (`mysql2/promise`).
- **Prevención de IDOR y fugas de privacidad:** el acceso a pedidos y conversaciones se filtra por `customer_id` confiable del servidor; las respuestas omiten correos, teléfonos y direcciones exactas de calle.
- **Manejo centralizado de errores:** códigos HTTP y formato `{ success: false, error: { code, message } }` consistente, ocultando errores internos en producción.
