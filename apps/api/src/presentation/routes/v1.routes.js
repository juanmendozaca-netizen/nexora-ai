import { Router } from 'express';
import { ChatService } from '../../modules/chat/application/ChatService.js';
import { createChatController } from '../../modules/chat/presentation/chat.controller.js';
import { createChatRouter } from '../../modules/chat/presentation/chat.routes.js';
import { GetConversationHistory } from '../../modules/conversations/application/GetConversationHistory.js';
import { createConversationsController } from '../../modules/conversations/presentation/conversations.controller.js';
import { createConversationsRouter } from '../../modules/conversations/presentation/conversations.routes.js';
import { createHealthController } from '../controllers/health.controller.js';
import { createHealthRouter } from './health.routes.js';

export function createV1Router({
  nodeEnv,
  chatModelProvider,
  conversationRepository = null,
  knowledgeRetriever = null,
  toolRegistry = null,
}) {
  const router = Router();

  const healthController = createHealthController({ nodeEnv });
  router.use('/health', createHealthRouter({ healthController }));

  const chatService = new ChatService({
    chatModelProvider,
    conversationRepository,
    knowledgeRetriever,
    toolRegistry,
  });
  const chatController = createChatController({ chatService });
  router.use('/chat', createChatRouter({ chatController }));

  const getConversationHistoryUseCase = conversationRepository
    ? new GetConversationHistory({ conversationRepository })
    : null;
  const conversationsController = createConversationsController({
    getConversationHistoryUseCase,
  });
  router.use(
    '/conversations',
    createConversationsRouter({ conversationsController }),
  );

  return router;
}
