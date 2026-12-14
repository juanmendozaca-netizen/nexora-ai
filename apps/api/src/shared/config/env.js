import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ENV_PATH = path.resolve(__dirname, '../../../.env');

const originListSchema = z
  .string()
  .default('http://localhost:5173')
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .refine((origins) => origins.length > 0, {
    message: 'CORS_ORIGIN must include at least one valid origin',
  })
  .refine(
    (origins) =>
      origins.every((origin) => {
        try {
          const parsed = new URL(origin);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      }),
    {
      message: 'Every origin in CORS_ORIGIN must be a valid http:// or https:// URL',
    },
  );

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid http:// or https:// URL' },
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGIN: originListSchema,
  BODY_LIMIT: z.string().trim().min(1).default('100kb'),
  DB_HOST: z.string().trim().min(1).default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().trim().min(1).default('root'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().trim().min(1).default('nexora_ai'),
  DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(100).default(10),
  AI_PROVIDER: z.enum(['gemini']).default('gemini'),
  GEMINI_API_KEY: z.string().trim().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.8-flash'),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default('gemini-embedding-001'),
  EMBEDDING_DIMENSION: z.coerce.number().int().min(64).max(3072).default(768),
  AI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(8192).default(1024),
  QDRANT_URL: httpUrlSchema.default('http://127.0.0.1:6333'),
  QDRANT_API_KEY: z.string().trim().default(''),
  QDRANT_COLLECTION: z.string().trim().min(1).default('nexora_knowledge_base'),
  RAG_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  RAG_TOP_K: z.coerce.number().int().min(1).max(20).default(4),
  RAG_SCORE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.45),
});

export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formattedIssues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('; ');

    throw new Error(`Invalid environment configuration: ${formattedIssues}`);
  }

  const data = result.data;

  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === 'production',
    port: data.PORT,
    corsOrigins: Object.freeze(data.CORS_ORIGIN),
    bodyLimit: data.BODY_LIMIT,
    db: Object.freeze({
      host: data.DB_HOST,
      port: data.DB_PORT,
      user: data.DB_USER,
      password: data.DB_PASSWORD,
      database: data.DB_NAME,
      connectionLimit: data.DB_CONNECTION_LIMIT,
    }),
    ai: Object.freeze({
      provider: data.AI_PROVIDER,
      geminiApiKey: data.GEMINI_API_KEY,
      geminiModel: data.GEMINI_MODEL,
      geminiEmbeddingModel: data.GEMINI_EMBEDDING_MODEL,
      embeddingDimension: data.EMBEDDING_DIMENSION,
      temperature: data.AI_TEMPERATURE,
      maxOutputTokens: data.AI_MAX_OUTPUT_TOKENS,
    }),
    qdrant: Object.freeze({
      url: data.QDRANT_URL,
      apiKey: data.QDRANT_API_KEY,
      collection: data.QDRANT_COLLECTION,
      vectorSize: data.EMBEDDING_DIMENSION,
    }),
    rag: Object.freeze({
      enabled: data.RAG_ENABLED,
      topK: data.RAG_TOP_K,
      scoreThreshold: data.RAG_SCORE_THRESHOLD,
    }),
  });
}

export function loadEnv({ envPath = DEFAULT_ENV_PATH } = {}) {
  dotenv.config({ path: envPath, quiet: true });
  return parseEnv(process.env);
}
