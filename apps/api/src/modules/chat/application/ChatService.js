import { NEXORA_SYSTEM_PROMPT } from '../domain/assistantSystemPrompt.js';
import { SendMessage } from './SendMessage.js';

/**
 * Servicio de aplicación del módulo de chat.
 * Depende únicamente de contratos de dominio y casos de uso autorizados,
 * sin acoplamiento con SDKs externos.
 */
export class ChatService {
  constructor({
    chatModelProvider,
    conversationRepository = null,
    knowledgeRetriever = null,
    toolRegistry = null,
    systemPrompt = NEXORA_SYSTEM_PROMPT,
  }) {
    this.sendMessageUseCase = new SendMessage({
      chatModelProvider,
      conversationRepository,
      knowledgeRetriever,
      toolRegistry,
      systemPrompt,
    });
  }

  async sendMessage({
    message,
    conversationId = null,
    channel = 'web',
    authenticatedCustomerId = null,
  }) {
    return this.sendMessageUseCase.execute({
      message,
      conversationId,
      channel,
      authenticatedCustomerId,
    });
  }
}
