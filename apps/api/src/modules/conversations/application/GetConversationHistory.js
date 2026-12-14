import { z } from 'zod';
import { AppError } from '../../../shared/errors/AppError.js';

const sessionTokenSchema = z.uuid('sessionToken must be a valid UUID');

export class GetConversationHistory {
  constructor({ conversationRepository }) {
    if (
      !conversationRepository ||
      typeof conversationRepository.findBySessionToken !== 'function' ||
      typeof conversationRepository.listMessages !== 'function'
    ) {
      throw new Error(
        'GetConversationHistory requires a valid ConversationRepository implementation',
      );
    }

    this.conversationRepository = conversationRepository;
  }

  async execute({ sessionToken, authenticatedCustomerId = null, limit = 50 }) {
    const parsedToken = sessionTokenSchema.safeParse(sessionToken);

    if (!parsedToken.success) {
      throw new AppError('Invalid conversation session token', {
        statusCode: 400,
        code: 'INVALID_SESSION_TOKEN',
      });
    }

    const conversation = await this.conversationRepository.findBySessionToken(
      parsedToken.data,
    );

    if (!conversation) {
      throw new AppError('Conversation not found', {
        statusCode: 404,
        code: 'CONVERSATION_NOT_FOUND',
      });
    }

    if (
      conversation.customerId !== null &&
      Number(conversation.customerId) !== Number(authenticatedCustomerId)
    ) {
      throw new AppError('You do not have permission to access this conversation', {
        statusCode: 403,
        code: 'CONVERSATION_ACCESS_DENIED',
      });
    }

    const messages = await this.conversationRepository.listMessages(conversation.id, {
      limit,
    });

    return {
      conversationId: conversation.sessionToken,
      title: conversation.title,
      channel: conversation.channel,
      status: conversation.status,
      messages: messages
        .filter((msg) => msg.role === 'user' || msg.role === 'assistant')
        .map((msg) => ({
          id: String(msg.id),
          role: msg.role,
          content: msg.content,
          createdAt: msg.createdAt,
        })),
    };
  }
}
