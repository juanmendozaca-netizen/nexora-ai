# ADR-001: Monorepo gestionado con pnpm workspaces

- **Estado:** Aceptada
- **Fecha:** 2026-12-13

## Contexto

NEXORA AI requiere coordinar un backend (`apps/api`), un frontend (`apps/web`), configuración de infraestructura local (`infra/`) y documentación técnica (`docs/`). Mantener repositorios separados en una etapa temprana añade fricción en el desarrollo y desalineación entre contratos de API y cliente web.

## Decisión

Adoptar un **monorepo con `pnpm workspaces`** declarando `apps/*` en `pnpm-workspace.yaml`, con:

- Un único `pnpm-lock.yaml` en la raíz del repositorio.
- Un único `.gitignore` centralizado en la raíz.
- Scripts de orquestación centralizados en el `package.json` raíz (`dev`, `dev:api`, `dev:web`, `build`, `lint`).

## Consecuencias

- **Positivas:** instalación más rápida y eficiente en disco, versiones consistentes de dependencias, comandos unificados y visibilidad completa del sistema en un solo repositorio.
- **Negativas / Consideraciones:** todas las instalaciones de paquetes deben ejecutarse con `pnpm` respetando el workspace (`pnpm --filter <paquete> add ...`) para evitar lockfiles desincronizados dentro de las subcarpetas.
