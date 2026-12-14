# NEXORA AI

**NEXORA AI** es una plataforma de atención al cliente para tiendas online mediante un asistente virtual impulsado por **IA generativa (Google Gemini)**, **búsqueda semántica RAG con Qdrant**, **persistencia relacional en MySQL** y ***tool calling* controlado** para consulta segura de pedidos.

---

## ¿De qué trata este proyecto?

En el comercio electrónico, gran parte de las consultas de atención al cliente son repetitivas (tiempos y costos de envío, políticas de devolución, garantías, especificaciones de productos y estado de pedidos), mientras que los chatbots tradicionales o los LLM sin contexto suelen dar respuestas rígidas o inventar información (*alucinaciones*).

**NEXORA AI** resuelve este problema combinando:
1. **Un escaparate web interactivo (`apps/web`)** de una tienda online ficticia (*NEXORA Store*) con un asistente virtual integrado en tiempo real.
2. **Recuperación Aumentada por Generación (RAG)** sobre documentos reales de políticas, catálogo y preguntas frecuentes almacenados como vectores en **Qdrant**, obligando al modelo a fundamentar sus respuestas y reconocer cuando no dispone de datos.
3. ***Tool calling* controlado y seguro** conectado a **MySQL**, que permite consultar el estado real de un pedido sin dar acceso SQL al LLM ni exponer información de otros clientes o datos personales sensibles.
4. **Arquitectura desacoplada del proveedor de IA**, preparada para incorporar otros modelos (como OpenAI) sin modificar las reglas de negocio.

---

## Público objetivo

- **Tiendas online y negocios e-commerce (pymes y retail digital):** comercios que necesitan automatizar la atención al cliente 24/7 reduciendo carga operativa, sin sacrificar precisión en precios, políticas ni seguridad en datos de pedidos.
- **Compradores y usuarios finales de la tienda:** clientes que buscan respuestas inmediatas y verificadas sobre productos, envíos, devoluciones, garantías y seguimiento de sus compras.
- **Equipos de ingeniería y evaluadores técnicos:** desarrolladores y arquitectos interesados en un caso práctico de producción que integra Clean Architecture en Node.js/Express, React, RAG con Qdrant, MySQL y seguridad aplicada a IA generativa.

---

## Requisitos previos

- **Node.js** `>= 20.0.0` (probado en `v22.24.0`)
- **pnpm** `12.29.0`
- **MySQL / MariaDB** local + **HeidiSQL** (o cliente SQL equivalente)
- **Docker Desktop** (para ejecutar Qdrant localmente)
- **API Key de Google Gemini** ([Google AI Studio](https://aistudio.google.com/apikey))

---

## Funcionalidades implementadas

- **Tienda online ficticia y chat responsive (`apps/web`):** catálogo filtrable por categorías, panel lateral fijo en escritorio, drawer deslizable en móvil, estado vacío con sugerencias, indicador de carga, etiquetas de fuentes RAG/herramientas y restauración de historial por sesión.
- **API REST modular (`apps/api`):** arquitectura modular inspirada en Clean Architecture (`domain`, `application`, `infrastructure`, `presentation`, `shared`), seguridad con `helmet` + CORS por entorno, validación estricta con `zod` y manejo centralizado de errores.
- **Persistencia en MySQL (`mysql2/promise`):** modelo relacional normalizado de 6 tablas (`customers`, `conversations`, `messages`, `products`, `orders`, `order_items`), migraciones SQL versionadas y seeds ficticios ejecutables en HeidiSQL, pool de conexiones y consultas 100 % parametrizadas.
- **Independencia del proveedor de IA:** contratos `ChatModelProvider` y `EmbeddingProvider` en `domain/` con adaptadores Google Gemini (`@google/genai`) aislados en `infrastructure/`.
- **Sistema RAG con Qdrant:** procesos separados de ingesta (`pnpm rag:ingest`) y recuperación semántica (`RetrieveKnowledge`), fragmentación determinista, validación estricta de dimensiones vectoriales y contexto fundamentado para evitar alucinaciones.
- **Consulta segura de pedidos (*tool calling* controlado):** herramienta `get_order_status` en lista blanca (`ToolRegistry`), validación de pertenencia por `customer_id`, verificación de mención explícita del número de pedido por el usuario y respuesta sanitizada sin exponer PII innecesaria.

---

## Stack tecnológico

| Capa | Tecnologías |
| --- | --- |
| **Frontend** | React 19, Vite 8, ES Modules, CSS moderno, ESLint 10 |
| **Backend** | Node.js (>= 20 / probado en v22), Express 5, ES Modules, Zod 4, Helmet, CORS |
| **IA generativa y Embeddings** | `@google/genai` (`gemini-3.8-flash` y `gemini-embedding-001`) |
| **Base de datos relacional** | MySQL / MariaDB (`mysql2/promise`), HeidiSQL |
| **Base de datos vectorial** | Qdrant (`@qdrant/js-client-rest`, Docker Compose) |
| **Monorepo y pruebas** | `pnpm workspaces`, `node:test`, `node:assert/strict` |

---

## Estructura del proyecto

```text
nexora-ai/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── chat/            # domain, application, infrastructure, presentation
│   │   │   │   ├── conversations/   # domain, application, infrastructure, presentation
│   │   │   │   ├── knowledge-base/  # data (.md), domain, application, infrastructure, presentation
│   │   │   │   └── orders/          # domain, application, infrastructure
│   │   │   ├── presentation/        # enrutador /api/v1 y /health
│   │   │   ├── shared/              # config, database (MySQL + Qdrant + migrations/seeds), errors, middlewares
│   │   │   ├── app.js
│   │   │   └── server.js
│   │   ├── test/                    # pruebas unitarias, integración, RAG y seguridad
│   │   ├── .env.example
│   │   └── package.json
│   └── web/
│       ├── src/
│       │   ├── components/
│       │   ├── features/chat/
│       │   ├── hooks/
│       │   ├── pages/
│       │   ├── services/
│       │   └── App.jsx
│       ├── .env.example
│       └── package.json
├── infra/
│   └── docker-compose.yml           # Qdrant local
├── docs/
│   ├── architecture.md
│   ├── demo-script.md               # Guion de demostración para entrevista técnica
│   └── decisions/                   # ADRs 001–006
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

---

## Variables de entorno

### Backend (`apps/api/.env` — plantilla en `apps/api/.env.example`)

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `NODE_ENV` | `development` | Entorno (`development`, `test`, `production`) |
| `PORT` | `3000` | Puerto HTTP del backend Express |
| `CORS_ORIGIN` | `http://localhost:5173` | Orígenes permitidos separados por coma (`http://` o `https://`) |
| `BODY_LIMIT` | `100kb` | Límite máximo de payload JSON/urlencoded |
| `DB_HOST` | `127.0.0.1` | Host de MySQL / MariaDB |
| `DB_PORT` | `3306` | Puerto de MySQL / MariaDB |
| `DB_USER` | `root` | Usuario de base de datos |
| `DB_PASSWORD` | *(vacío)* | Contraseña de base de datos |
| `DB_NAME` | `nexora_ai` | Nombre de la base de datos |
| `DB_CONNECTION_LIMIT` | `10` | Límite máximo de conexiones en el pool |
| `AI_PROVIDER` | `gemini` | Proveedor activo de IA generativa y embeddings |
| `GEMINI_API_KEY` | *(requerido para IA real)* | Clave de Google AI Studio (solo en backend, nunca en frontend) |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Modelo generativo de chat |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001` | Modelo de embeddings |
| `EMBEDDING_DIMENSION` | `768` | Dimensión de vectores (validada contra Qdrant) |
| `AI_TEMPERATURE` | `0.3` | Temperatura del modelo |
| `AI_MAX_OUTPUT_TOKENS` | `1024` | Máximo de tokens de respuesta |
| `QDRANT_URL` | `http://127.0.0.1:6333` | URL del servidor Qdrant |
| `QDRANT_API_KEY` | *(vacío)* | Clave opcional de Qdrant (para instancias protegidas) |
| `QDRANT_COLLECTION` | `nexora_knowledge_base` | Colección vectorial de conocimientos |
| `RAG_ENABLED` | `true` | Habilita (`true`) o deshabilita (`false`) la recuperación RAG |
| `RAG_TOP_K` | `4` | Número máximo de fragmentos recuperados |
| `RAG_SCORE_THRESHOLD` | `0.45` | Umbral mínimo de similitud coseno |

### Frontend (`apps/web/.env` — plantilla en `apps/web/.env.example`)

| Variable | Por defecto | Descripción |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:3000/api/v1` | URL base pública de la API REST (sin secretos) |

---

## Instalación y ejecución paso a paso

### 1. Instalar dependencias

```bash
pnpm install
```

### 2. Crear la base de datos MySQL en HeidiSQL

Ejecuta los scripts SQL no destructivos en orden:

1. Migraciones (`apps/api/src/shared/database/migrations/`): `001_create_database.sql` hasta `007_create_order_items_table.sql`.
2. Seeds ficticios (`apps/api/src/shared/database/seeds/`): `001_seed_customers.sql` hasta `004_seed_conversations_and_messages.sql`.

### 3. Configurar variables de entorno

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Edita `apps/api/.env` y coloca tu `GEMINI_API_KEY` (y credenciales de MySQL si difieren de las locales por defecto).

### 4. Levantar Qdrant e ingestar la base de conocimientos

```bash
docker compose -f infra/docker-compose.yml up -d
pnpm rag:ingest
```

### 5. Ejecutar backend y frontend

```bash
# En paralelo (backend en :3000 y frontend en :5173)
pnpm dev

# O por separado
pnpm dev:api
pnpm dev:web
```

---

## Endpoints principales de la API

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Diagnóstico de disponibilidad del backend |
| `POST` | `/api/v1/chat` | Envía mensaje al asistente (RAG + *tool calling* + persistencia MySQL). Header opcional `x-customer-id` para sesión autenticada |
| `GET` | `/api/v1/conversations/:sessionToken/messages` | Recupera historial de mensajes de una conversación (con verificación de propiedad) |

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `pnpm dev` | Ejecuta `api` y `web` en paralelo |
| `pnpm dev:api` / `pnpm dev:web` | Ejecuta backend o frontend individualmente |
| `pnpm test` | Ejecuta todas las pruebas unitarias, integración, RAG y seguridad del backend |
| `pnpm db:verify` | Verifica conexión MySQL, esquema de 6 tablas, seeds, transacciones y errores |
| `pnpm rag:ingest` | Ingesta los documentos Markdown de `knowledge-base/data/` hacia Qdrant |
| `pnpm lint` | Ejecuta ESLint en el frontend |
| `pnpm build` | Compila el frontend para producción |

---

## Documentación técnica y demo

- [Arquitectura final del sistema](docs/architecture.md)
- [Registro de decisiones arquitectónicas (ADRs 001–006)](docs/decisions/README.md)
- [Escenario de demostración para entrevista técnica](docs/demo-script.md)
