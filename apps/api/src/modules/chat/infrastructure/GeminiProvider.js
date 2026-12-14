import { performance } from 'node:perf_hooks';
import { ApiError, GoogleGenAI } from '@google/genai';
import { AppError } from '../../../shared/errors/AppError.js';
import { ChatModelProvider } from '../domain/ChatModelProvider.js';

function mapGeminiError(error) {
  if (error instanceof AppError) {
    return error;
  }

  const status = error instanceof ApiError ? error.status : error?.status;

  if (status === 401 || status === 403) {
    return new AppError('AI provider authentication failed', {
      statusCode: 502,
      code: 'AI_PROVIDER_AUTH_ERROR',
    });
  }

  if (status === 429) {
    return new AppError('AI provider rate limit exceeded. Please try again shortly', {
      statusCode: 429,
      code: 'AI_RATE_LIMIT_EXCEEDED',
    });
  }

  if (status === 400 || status === 404) {
    return new AppError('AI provider rejected the generation request', {
      statusCode: 502,
      code: 'AI_PROVIDER_REQUEST_ERROR',
    });
  }

  return new AppError('AI provider is temporarily unavailable', {
    statusCode: 503,
    code: 'AI_PROVIDER_UNAVAILABLE',
  });
}

function toGeminiContents(messages) {
  return messages.map((msg) => {
    if (msg.role === 'assistant' && Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
      return {
        role: 'model',
        parts: msg.toolCalls.map((call) => ({
          functionCall: {
            ...(call.id ? { id: call.id } : {}),
            name: call.name,
            args: call.args ?? {},
          },
        })),
      };
    }

    if (msg.role === 'tool') {
      return {
        role: 'user',
        parts: [
          {
            functionResponse: {
              ...(msg.toolCallId ? { id: msg.toolCallId } : {}),
              name: msg.name,
              response: msg.result ?? {},
            },
          },
        ],
      };
    }

    return {
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    };
  });
}

function toGeminiTools(tools) {
  if (!Array.isArray(tools) || tools.length === 0) {
    return undefined;
  }

  return [
    {
      functionDeclarations: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        parametersJsonSchema: tool.parameters,
      })),
    },
  ];
}

export class GeminiProvider extends ChatModelProvider {
  constructor({
    apiKey,
    model,
    temperature = 0.3,
    maxOutputTokens = 1024,
    client = null,
  } = {}) {
    super();

    if (!model) {
      throw new Error('GeminiProvider requires a valid model name');
    }

    this.apiKey = apiKey || '';
    this.model = model;
    this.defaultTemperature = temperature;
    this.defaultMaxOutputTokens = maxOutputTokens;
    this.client = client ?? (this.apiKey ? new GoogleGenAI({ apiKey: this.apiKey }) : null);
  }

  getProviderName() {
    return 'gemini';
  }

  getModelName() {
    return this.model;
  }

  async generateReply({
    systemPrompt,
    messages,
    tools = [],
    temperature = this.defaultTemperature,
    maxOutputTokens = this.defaultMaxOutputTokens,
  }) {
    if (!this.client) {
      throw new AppError(
        'Gemini API key is not configured. Set GEMINI_API_KEY in apps/api/.env',
        {
          statusCode: 503,
          code: 'AI_PROVIDER_NOT_CONFIGURED',
        },
      );
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      throw new AppError('At least one message is required to generate a reply', {
        statusCode: 400,
        code: 'INVALID_CHAT_MESSAGES',
      });
    }

    const startedAt = performance.now();

    try {
      const config = {
        systemInstruction: systemPrompt,
        temperature,
        maxOutputTokens,
      };

      const geminiTools = toGeminiTools(tools);
      if (geminiTools) {
        config.tools = geminiTools;
      }

      const response = await this.client.models.generateContent({
        model: this.model,
        contents: toGeminiContents(messages),
        config,
      });

      const rawCalls = Array.isArray(response?.functionCalls)
        ? response.functionCalls
        : [];
      const toolCalls = rawCalls
        .filter((call) => typeof call?.name === 'string' && call.name.length > 0)
        .map((call, index) => ({
          id: call.id ?? `call-${Date.now()}-${index}`,
          name: call.name,
          args:
            call.args && typeof call.args === 'object' && !Array.isArray(call.args)
              ? call.args
              : {},
        }));

      const text = typeof response?.text === 'string' ? response.text.trim() : '';

      if (!text && toolCalls.length === 0) {
        throw new AppError('AI provider returned an empty response', {
          statusCode: 502,
          code: 'AI_EMPTY_RESPONSE',
        });
      }

      const latencyMs = Math.max(0, Math.round(performance.now() - startedAt));
      const tokensUsed = response?.usageMetadata?.totalTokenCount ?? null;

      return {
        text,
        toolCalls,
        provider: this.getProviderName(),
        model: this.getModelName(),
        tokensUsed,
        latencyMs,
      };
    } catch (error) {
      throw mapGeminiError(error);
    }
  }
}
