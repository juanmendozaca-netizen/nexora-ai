# ADR-004: Persistencia híbrida con MySQL y Qdrant para soportar RAG

- **Estado:** Aceptada
- **Fecha:** 2026-12-13

## Contexto

NEXORA AI combina dos patrones de acceso a datos distintos:
- Datos estructurados y relacionales (conversaciones, mensajes, pedidos y metadatos de documentos).
- Recuperación semántica sobre documentación de la tienda mediante similitud vectorial para alimentar el flujo RAG.

## Decisión

Utilizar una arquitectura de persistencia especializada:
- **MySQL** como base de datos relacional principal.
- **Qdrant** como base de datos vectorial dedicada a embeddings y búsqueda semántica.

Los clientes de ambos motores se encapsularán en `apps/api/src/shared/database/` y los repositorios en la capa `infrastructure/` de cada módulo.

## Consecuencias

- **Positivas:** cada motor resuelve el problema para el que está optimizado (integridad relacional en MySQL, búsqueda aproximada de vecinos más cercanos y filtrado en Qdrant).
- **Negativas / Consideraciones:** requiere mantener sincronización entre los metadatos de documentos en MySQL y sus vectores en Qdrant, además de orquestar ambos servicios localmente (vía Docker Compose en fases posteriores).
