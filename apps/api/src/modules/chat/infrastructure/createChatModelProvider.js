import { AppError } from '../../../shared/errors/AppError.js';
import { GeminiProvider } from './GeminiProvider.js';

export function createChatModelProvider(aiConfig) {
  switch (aiConfig.provider) {
    case 'gemini':
      return new GeminiProvider({
        apiKey: aiConfig.geminiApiKey,
        model: aiConfig.geminiModel,
        temperature: aiConfig.temperature,
        maxOutputTokens: aiConfig.maxOutputTokens,
      });

    default:
      throw new AppError(`Unsupported AI provider: ${aiConfig.provider}`, {
        statusCode: 500,
        code: 'UNSUPPORTED_AI_PROVIDER',
      });
  }
}
