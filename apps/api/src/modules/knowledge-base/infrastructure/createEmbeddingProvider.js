import { AppError } from '../../../shared/errors/AppError.js';
import { GeminiEmbeddingProvider } from './GeminiEmbeddingProvider.js';

export function createEmbeddingProvider(aiConfig) {
  switch (aiConfig.provider) {
    case 'gemini':
      return new GeminiEmbeddingProvider({
        apiKey: aiConfig.geminiApiKey,
        model: aiConfig.geminiEmbeddingModel,
        dimension: aiConfig.embeddingDimension,
      });

    default:
      throw new AppError(`Unsupported embedding provider: ${aiConfig.provider}`, {
        statusCode: 500,
        code: 'UNSUPPORTED_EMBEDDING_PROVIDER',
      });
  }
}
