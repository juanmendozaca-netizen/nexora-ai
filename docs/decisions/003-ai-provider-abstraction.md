# ADR-003: Abstracción del proveedor de IA con Google Gemini como implementación inicial

- **Estado:** Aceptada
- **Fecha:** 2026-12-13

## Contexto

El ecosistema de modelos generativos evoluciona rápidamente en costos, latencia y capacidades. Acoplar directamente las reglas de negocio al SDK de un proveedor específico dificultaría cambiar de modelo o soportar múltiples proveedores en el futuro.

## Decisión

1. Definir **contratos internos** en la capa de dominio/aplicación para las capacidades de IA (generación de respuestas y generación de embeddings).
2. Implementar **Google Gemini API** como el primer adaptador dentro de la capa `infrastructure/`.
3. No implementar otros proveedores (como OpenAI) en las fases iniciales, manteniendo el diseño preparado para añadirlos posteriormente sin alterar los casos de uso.
4. Gestionar exclusivamente las credenciales de IA en variables de entorno del backend.

## Consecuencias

- **Positivas:** independencia real del proveedor de IA, facilidad para crear dobles de prueba (*mocks/fakes*) en tests unitarios y mayor seguridad al centralizar claves en el servidor.
- **Negativas / Consideraciones:** exige mantener contratos sobrios y bien definidos que no filtren tipos específicos del SDK de Gemini hacia las capas internas.
