# ADR-002: Arquitectura modular inspirada en Clean Architecture y ES Modules

- **Estado:** Aceptada
- **Fecha:** 2026-12-13

## Contexto

El backend integrará múltiples capacidades (chat con IA, historial de conversaciones, base de conocimiento RAG y consulta de pedidos) junto con servicios externos (API de IA, MySQL y Qdrant). Mezclar rutas Express, consultas SQL y llamadas a SDKs externos en los mismos archivos dificulta el mantenimiento y las pruebas unitarias.

## Decisión

1. Estructurar `apps/api/src/` por **módulos de dominio** (`chat`, `conversations`, `knowledge-base`, `orders`) y utilidades transversales (`shared/`).
2. Separar cada módulo en cuatro capas: `domain`, `application`, `infrastructure` y `presentation`, con flujo de dependencias dirigido hacia el dominio.
3. Usar **JavaScript moderno con ES Modules** (`"type": "module"`) de forma uniforme en backend y frontend.

## Consecuencias

- **Positivas:** responsabilidades claras, casos de uso probables de forma aislada, menor acoplamiento con Express y librerías externas, y sintaxis consistente entre frontend y backend.
- **Negativas / Consideraciones:** mayor cantidad de carpetas y archivos respecto a un proyecto Express plano; se debe aplicar con pragmatismo evitando abstracciones innecesarias.
