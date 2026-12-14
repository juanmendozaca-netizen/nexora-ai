# ADR-005: Separación entre ingesta y recuperación RAG con validación estricta de dimensiones

- **Estado:** Aceptada
- **Fecha:** 2026-12-13

## Contexto

Un sistema RAG combina dos cargas de trabajo con ciclos de vida distintos: la indexación periódica de documentos de la tienda (lectura, fragmentación, embeddings por lotes y escritura en Qdrant) y la recuperación en tiempo real al responder un mensaje del cliente. Además, los cambios de modelo o dimensión de embeddings pueden provocar inconsistencias silenciosas con colecciones ya creadas en Qdrant.

## Decisión

1. Separar el pipeline en dos casos de uso independientes en `modules/knowledge-base/application/`:
   - `IngestKnowledgeBase` ejecutado de forma dedicada vía CLI (`pnpm rag:ingest`), utilizando `taskType: 'RETRIEVAL_DOCUMENT'` y UUIDs deterministas por archivo y fragmento para garantizar idempotencia.
   - `RetrieveKnowledge` ejecutado en tiempo de consulta por `SendMessage`, utilizando `taskType: 'RETRIEVAL_QUERY'`, `topK` y `scoreThreshold`.
2. Validar dimensiones vectoriales en `validateVector.js` y al verificar colecciones existentes en `QdrantVectorStore.ensureCollection()`, fallando rápido con `VECTOR_DIMENSION_MISMATCH` si existe incompatibilidad.
3. Aplicar normalización L2 en `GeminiEmbeddingProvider` cuando se usan dimensiones reducidas por Matryoshka (`dimension < 3072`) sobre `gemini-embedding-001`.

## Consecuencias

- **Positivas:** el servidor HTTP nunca sufre latencia por re-indexación, las re-ingestas no duplican vectores y los errores de dimensión se detectan antes de corromper resultados de búsqueda.
- **Negativas / Consideraciones:** al cambiar `EMBEDDING_DIMENSION` o el modelo de embeddings en el futuro, es necesario recrear la colección en Qdrant y re-ejecutar `pnpm rag:ingest`.
