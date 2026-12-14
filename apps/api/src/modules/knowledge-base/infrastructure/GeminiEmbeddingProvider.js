import { ApiError, GoogleGenAI } from '@google/genai';
import { AppError } from '../../../shared/errors/AppError.js';
import { EmbeddingProvider } from '../domain/EmbeddingProvider.js';
import { assertValidVector, normalizeVectorL2 } from '../domain/validateVector.js';

const GEMINI_DEFAULT_NATIVE_DIMENSION = 3072;

function mapGeminiEmbeddingError(error) {
  if (error instanceof AppError) {
    return error;
  }

  const status = error instanceof ApiError ? error.status : error?.status;

  if (status === 401 || status === 403) {
    return new AppError('Embedding provider authentication failed', {
      statusCode: 502,
      code: 'EMBEDDING_PROVIDER_AUTH_ERROR',
    });
  }

  if (status === 429) {
    return new AppError('Embedding provider rate limit exceeded', {
      statusCode: 429,
      code: 'EMBEDDING_RATE_LIMIT_EXCEEDED',
    });
  }

  if (status === 400 || status === 404) {
    return new AppError('Embedding provider rejected the request', {
      statusCode: 502,
      code: 'EMBEDDING_PROVIDER_REQUEST_ERROR',
    });
  }

  return new AppError('Embedding provider is temporarily unavailable', {
    statusCode: 503,
    code: 'EMBEDDING_PROVIDER_UNAVAILABLE',
  });
}

export class GeminiEmbeddingProvider extends EmbeddingProvider {
  constructor({
    apiKey,
    model = 'gemini-embedding-001',
    dimension = 768,
    client = null,
  } = {}) {
    super();

    if (!model) {
      throw new Error('GeminiEmbeddingProvider requires a valid model name');
    }

    if (!Number.isInteger(dimension) || dimension <= 0) {
      throw new Error('GeminiEmbeddingProvider requires a positive integer dimension');
    }

    this.apiKey = apiKey || '';
    this.model = model;
    this.dimension = dimension;
    this.client = client ?? (this.apiKey ? new GoogleGenAI({ apiKey: this.apiKey }) : null);
  }

  getProviderName() {
    return 'gemini';
  }

  getModelName() {
    return this.model;
  }

  getDimension() {
    return this.dimension;
  }

  async embedText(text, { taskType = 'RETRIEVAL_QUERY' } = {}) {
    const trimmed = typeof text === 'string' ? text.trim() : '';

    if (!trimmed) {
      throw new AppError('Text to embed must not be empty', {
        statusCode: 400,
        code: 'INVALID_EMBEDDING_INPUT',
      });
    }

    const [vector] = await this.embedTexts([trimmed], { taskType });
    return vector;
  }

  async embedTexts(texts, { taskType = 'RETRIEVAL_DOCUMENT' } = {}) {
    if (!this.client) {
      throw new AppError(
        'Gemini API key is not configured for embeddings. Set GEMINI_API_KEY in apps/api/.env',
        {
          statusCode: 503,
          code: 'EMBEDDING_PROVIDER_NOT_CONFIGURED',
        },
      );
    }

    if (!Array.isArray(texts) || texts.length === 0) {
      throw new AppError('At least one text is required for embeddings', {
        statusCode: 400,
        code: 'INVALID_EMBEDDING_INPUT',
      });
    }

    const sanitizedTexts = texts.map((text) =>
      typeof text === 'string' ? text.trim() : '',
    );

    if (sanitizedTexts.some((text) => text.length === 0)) {
      throw new AppError('All texts to embed must be non-empty strings', {
        statusCode: 400,
        code: 'INVALID_EMBEDDING_INPUT',
      });
    }

    try {
      const response = await this.client.models.embedContent({
        model: this.model,
        contents: sanitizedTexts,
        config: {
          outputDimensionality: this.dimension,
          taskType,
        },
      });

      const embeddings = response?.embeddings;

      if (!Array.isArray(embeddings) || embeddings.length !== sanitizedTexts.length) {
        throw new AppError('Embedding provider returned an unexpected vector count', {
          statusCode: 502,
          code: 'INVALID_EMBEDDING_RESPONSE',
        });
      }

      const shouldNormalize = this.dimension < GEMINI_DEFAULT_NATIVE_DIMENSION;

      return embeddings.map((entry, idx) => {
        const vector = assertValidVector(
          entry?.values,
          this.dimension,
          `gemini embedding[${idx}]`,
        );

        return shouldNormalize ? normalizeVectorL2(vector) : vector;
      });
    } catch (error) {
      throw mapGeminiEmbeddingError(error);
    }
  }
}
