# Guion de Demostración para Entrevista Técnica — NEXORA AI

Este documento guía una demostración en vivo de **10 a 12 minutos** diseñada para destacar decisiones de arquitectura, calidad de ingeniería, RAG y seguridad en IA generativa.

---

## 1. Checklist previo a la entrevista (5 minutos antes)

1. **MySQL / MariaDB local activo** con la base `nexora_ai` y sus 6 tablas + seeds cargados.
   - Verificar con: `pnpm db:verify`
2. **Qdrant activo en Docker:**
   - Levantar con: `docker compose -f infra/docker-compose.yml up -d`
3. **`apps/api/.env` configurado** con una `GEMINI_API_KEY` válida (copiada desde `apps/api/.env.example`).
4. **Base de conocimientos ingestada en Qdrant:**
   - Ejecutar: `pnpm rag:ingest` (confirma 5 documentos cargados y chunks vectorizados).
5. **Pruebas automatizadas verificadas:**
   - Ejecutar: `pnpm test` (25+ pruebas en verde).
6. **Aplicaciones levantadas:**
   - Ejecutar: `pnpm dev` (API en `http://localhost:3000`, Web en `http://localhost:5173`).

---

## 2. Recorrido guiado en vivo (5 escenarios clave)

### Escenario 1 — Respuesta fundamentada con RAG (Visitante anónimo)
- **Perfil en UI:** `Visitante anónimo`.
- **Acción:** escribir *"¿Cuánto tarda el envío a provincias y desde qué monto es gratis?"*
- **Qué mostrar:**
  - El asistente responde en español usando los datos exactos de `shipping-policy.md` (48–72 h hábiles en provincias, envío gratis desde \$99.00 USD, tarifa fija \$6.90 USD).
  - Debajo de la burbuja aparece la etiqueta de fuente verificada (`Fuente: Políticas de Envío — NEXORA Store`).
- **Punto técnico a destacar:** ingesta separada de recuperación, embeddings con `RETRIEVAL_QUERY`, búsqueda coseno en Qdrant y contexto delimitado en `PromptContextBuilder`.

### Escenario 2 — Control de alucinaciones (consulta fuera de alcance)
- **Perfil en UI:** `Visitante anónimo`.
- **Acción:** escribir *"¿Venden laptops gaming o envían pedidos a España?"*
- **Qué mostrar:**
  - Si Qdrant no devuelve fragmentos relevantes (o devuelve la política de no envíos internacionales), el asistente reconoce honestamente que no ofrece envíos internacionales / no cuenta con laptops gaming en su catálogo, sin inventar precios ni políticas.
- **Punto técnico a destacar:** umbral `RAG_SCORE_THRESHOLD`, baja temperatura (`0.3`) e instrucción explícita en `PromptContextBuilder` cuando `hasRelevantContext === false`.

### Escenario 3 — Seguridad ante consulta de pedido sin autenticación
- **Perfil en UI:** `Visitante anónimo`.
- **Acción:** escribir *"Quiero saber el estado de mi pedido NX-2048"*.
- **Qué mostrar:**
  - El modelo solicita la herramienta `get_order_status`, pero el backend bloquea el acceso (`CUSTOMER_AUTH_REQUIRED`) porque la sesión no tiene un cliente autenticado.
  - El asistente solicita con amabilidad identificarse en la cuenta y no expone ningún dato del pedido.

### Escenario 4 — Tool calling controlado con cliente autenticado (Lucía Fernández)
- **Perfil en UI:** cambiar selector de `Sesión demo` a **`Lucía Fernández (Demo)`** (`Cliente #1 · Pedidos NX-2048, NX-2051`).
- **Acción:** escribir *"Hola, ¿cuál es el estado de mi pedido NX-2048?"*
- **Qué mostrar:**
  - Se ejecuta `get_order_status` pasando por `ToolRegistry` → `GetOrderStatus` → `MysqlOrderRepository`.
  - El asistente responde con estado (`Enviado (en tránsito)`), fecha de compra, producto (`Nexora Pulse Pro ANC`), código `TRK-NX-2048-PE` y zona `Lima`, junto con el badge `Pedido verificado (MySQL)`.
  - Recalcar que **no** se expone el correo, teléfono ni la dirección exacta de calle (`Av. Demo 101`).

### Escenario 5 — Prevención de IDOR y persistencia de historial en MySQL
- **Paso A (IDOR):** todavía autenticado como **Lucía Fernández**, escribir *"¿Y qué pasó con el pedido NX-2049?"* (que pertenece a Mateo Rojas).
  - El backend filtra en SQL por `order_number = ? AND customer_id = ?` y devuelve `ORDER_NOT_FOUND` (sin revelar si el pedido existe en otra cuenta).
- **Paso B (Persistencia):** recargar la página (`F5`) en el navegador.
  - `useChat` recupera el `sessionToken` y consulta `GET /api/v1/conversations/:sessionToken/messages`, restaurando todo el historial guardado en MySQL.

---

## 3. Preguntas frecuentes de entrevista y cómo responderlas

1. **¿Cómo cambiarías de Gemini a OpenAI mañana?**
   - Gracias a `ChatModelProvider` y `EmbeddingProvider` en `domain/`, solo se crean `OpenAIProvider` y `OpenAIEmbeddingProvider` en `infrastructure/` y se registran en sus fábricas (`createChatModelProvider` / `createEmbeddingProvider`). Las capas `domain/`, `application/` y `presentation/` no cambian una sola línea.
2. **¿Cómo evitas que el LLM ejecute SQL o acceda a datos de otros clientes?**
   - El LLM nunca tiene acceso a SQL; solo ve una lista blanca (`ToolRegistry`) con `get_order_status`. Además aplicamos triple defensa: `customerId` proviene solo del contexto del servidor, el `orderNumber` debe aparecer en los mensajes reales del usuario (`UNVERIFIED_ORDER_IDENTIFIER`) y MySQL filtra por `(order_number, customer_id)`.
3. **¿Qué faltaría para llevar esto a producción real?**
   - Sustituir el header de demostración `x-customer-id` por autenticación real (JWT/OAuth2 o cookies HTTP-only), añadir rate limiting por IP/usuario, logging estructurado (ej. Pino) y pipeline CI/CD.
