import crypto from 'node:crypto';
import { AppError } from '../../../shared/errors/AppError.js';
import { NEXORA_SYSTEM_PROMPT } from '../domain/assistantSystemPrompt.js';
import { buildGroundedSystemPrompt } from '../domain/PromptContextBuilder.js';

const MAX_HISTORY_MESSAGES = 20;
const MAX_TITLE_LENGTH = 80;
const MAX_TOOL_ROUNDS = 2;

function buildConversationTitle(message) {
  if (message.length <= MAX_TITLE_LENGTH) {
    return message;
  }

  return `${message.slice(0, MAX_TITLE_LENGTH - 3).trim()}...`;
}

function summarizeRagSources(fragments) {
  return fragments.map((fragment) => ({
    source: fragment.source,
    title: fragment.title,
    section: fragment.section,
    score: fragment.score,
  }));
}

export class SendMessage {
  constructor({
    chatModelProvider,
    conversationRepository = null,
    knowledgeRetriever = null,
    toolRegistry = null,
    systemPrompt = NEXORA_SYSTEM_PROMPT,
  }) {
    if (!chatModelProvider || typeof chatModelProvider.generateReply !== 'function') {
      throw new Error('SendMessage requires a valid ChatModelProvider implementation');
    }

    if (
      knowledgeRetriever !== null &&
      typeof knowledgeRetriever.execute !== 'function'
    ) {
      throw new Error('SendMessage knowledgeRetriever must implement execute()');
    }

    if (
      toolRegistry !== null &&
      typeof toolRegistry.executeToolCall !== 'function'
    ) {
      throw new Error('SendMessage toolRegistry must implement executeToolCall()');
    }

    this.chatModelProvider = chatModelProvider;
    this.conversationRepository = conversationRepository;
    this.knowledgeRetriever = knowledgeRetriever;
    this.toolRegistry = toolRegistry;
    this.systemPrompt = systemPrompt;
  }

  async resolveGroundedPrompt(userMessage) {
    if (!this.knowledgeRetriever) {
      return {
        effectiveSystemPrompt: this.systemPrompt,
        ragMetadata: null,
      };
    }

    const retrieval = await this.knowledgeRetriever.execute({
      query: userMessage,
    });

    const effectiveSystemPrompt = buildGroundedSystemPrompt({
      baseSystemPrompt: this.systemPrompt,
      fragments: retrieval.fragments,
    });

    return {
      effectiveSystemPrompt,
      ragMetadata: {
        used: true,
        hasRelevantContext: retrieval.hasRelevantContext,
        retrievedCount: retrieval.fragments.length,
        sources: summarizeRagSources(retrieval.fragments),
      },
    };
  }

  async generateWithControlledTools({
    systemPrompt,
    initialMessages,
    trustedCustomerId,
    userMessages,
  }) {
    const workingMessages = [...initialMessages];
    const tools = this.toolRegistry?.hasTools()
      ? this.toolRegistry.getDeclarations()
      : [];
    const executedTools = [];

    let totalTokens = 0;
    let hasTokenInfo = false;
    let totalLatencyMs = 0;
    let lastReply = null;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
      const allowToolsThisRound = tools.length > 0 && round < MAX_TOOL_ROUNDS;

      lastReply = await this.chatModelProvider.generateReply({
        systemPrompt,
        messages: workingMessages,
        ...(allowToolsThisRound ? { tools } : {}),
      });

      totalLatencyMs += lastReply.latencyMs ?? 0;
      if (typeof lastReply.tokensUsed === 'number') {
        totalTokens += lastReply.tokensUsed;
        hasTokenInfo = true;
      }

      const requestedCalls = Array.isArray(lastReply.toolCalls)
        ? lastReply.toolCalls
        : [];

      if (requestedCalls.length === 0) {
        return {
          text: lastReply.text,
          provider: lastReply.provider,
          model: lastReply.model,
          tokensUsed: hasTokenInfo ? totalTokens : null,
          latencyMs: totalLatencyMs,
          executedTools,
        };
      }

      if (!allowToolsThisRound || !this.toolRegistry) {
        break;
      }

      workingMessages.push({
        role: 'assistant',
        toolCalls: requestedCalls,
      });

      for (const call of requestedCalls) {
        const outcome = await this.toolRegistry.executeToolCall({
          name: call.name,
          args: call.args,
          context: {
            authenticatedCustomerId: trustedCustomerId,
            userMessages,
          },
        });

        executedTools.push({
          name: call.name,
          ok: outcome.ok,
          code: outcome.code,
        });

        workingMessages.push({
          role: 'tool',
          toolCallId: call.id,
          name: call.name,
          result: outcome.response,
        });
      }
    }

    throw new AppError(
      'AI provider exceeded maximum controlled tool execution rounds without a final response',
      {
        statusCode: 502,
        code: 'AI_TOOL_LOOP_EXCEEDED',
      },
    );
  }

  async execute({
    message,
    conversationId = null,
    channel = 'web',
    authenticatedCustomerId = null,
  }) {
    const trimmedMessage = typeof message === 'string' ? message.trim() : '';

    if (!trimmedMessage) {
      throw new AppError('Message content must not be empty', {
        statusCode: 400,
        code: 'EMPTY_MESSAGE',
      });
    }

    const { effectiveSystemPrompt, ragMetadata } =
      await this.resolveGroundedPrompt(trimmedMessage);

    if (!this.conversationRepository) {
      const reply = await this.generateWithControlledTools({
        systemPrompt: effectiveSystemPrompt,
        initialMessages: [{ role: 'user', content: trimmedMessage }],
        trustedCustomerId: authenticatedCustomerId,
        userMessages: [trimmedMessage],
      });

      return {
        conversationId: conversationId ?? crypto.randomUUID(),
        message: {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: reply.text,
          createdAt: new Date().toISOString(),
        },
        metadata: {
          provider: reply.provider,
          model: reply.model,
          tokensUsed: reply.tokensUsed,
          latencyMs: reply.latencyMs,
          ...(ragMetadata ? { rag: ragMetadata } : {}),
          ...(reply.executedTools.length > 0 ? { tools: reply.executedTools } : {}),
        },
      };
    }

    let conversation;
    let priorMessages = [];

    if (conversationId) {
      conversation =
        await this.conversationRepository.findBySessionToken(conversationId);

      if (!conversation) {
        throw new AppError('Conversation not found', {
          statusCode: 404,
          code: 'CONVERSATION_NOT_FOUND',
        });
      }

      if (
        conversation.customerId !== null &&
        authenticatedCustomerId !== null &&
        Number(conversation.customerId) !== Number(authenticatedCustomerId)
      ) {
        throw new AppError('You do not have permission to access this conversation', {
          statusCode: 403,
          code: 'CONVERSATION_ACCESS_DENIED',
        });
      }

      const history = await this.conversationRepository.listMessages(conversation.id, {
        limit: MAX_HISTORY_MESSAGES,
      });

      priorMessages = history
        .filter((item) => item.role === 'user' || item.role === 'assistant')
        .map((item) => ({
          role: item.role,
          content: item.content,
        }));
    } else {
      conversation = await this.conversationRepository.create({
        customerId: authenticatedCustomerId,
        title: buildConversationTitle(trimmedMessage),
        channel,
      });
    }

    const trustedCustomerId =
      conversation.customerId !== null
        ? Number(conversation.customerId)
        : authenticatedCustomerId;

    const userMessages = [
      ...priorMessages
        .filter((item) => item.role === 'user')
        .map((item) => item.content),
      trimmedMessage,
    ];

    await this.conversationRepository.addMessage({
      conversationId: conversation.id,
      role: 'user',
      content: trimmedMessage,
    });

    const reply = await this.generateWithControlledTools({
      systemPrompt: effectiveSystemPrompt,
      initialMessages: [...priorMessages, { role: 'user', content: trimmedMessage }],
      trustedCustomerId,
      userMessages,
    });

    const savedAssistantMessage = await this.conversationRepository.addMessage({
      conversationId: conversation.id,
      role: 'assistant',
      content: reply.text,
      aiProvider: reply.provider,
      aiModel: reply.model,
      tokensUsed: reply.tokensUsed,
      latencyMs: reply.latencyMs,
    });

    return {
      conversationId: conversation.sessionToken,
      message: {
        id: String(savedAssistantMessage.id),
        role: savedAssistantMessage.role,
        content: savedAssistantMessage.content,
        createdAt: savedAssistantMessage.createdAt,
      },
      metadata: {
        provider: reply.provider,
        model: reply.model,
        tokensUsed: reply.tokensUsed,
        latencyMs: reply.latencyMs,
        ...(ragMetadata ? { rag: ragMetadata } : {}),
        ...(reply.executedTools.length > 0 ? { tools: reply.executedTools } : {}),
      },
    };
  }
}
