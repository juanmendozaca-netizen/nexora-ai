import express from 'express';
import { createChatModelProvider } from './modules/chat/infrastructure/createChatModelProvider.js';
import { createV1Router } from './presentation/routes/v1.routes.js';
import { parseEnv } from './shared/config/env.js';
import { attachCustomerContext } from './shared/middlewares/customerContext.js';
import { createErrorHandler } from './shared/middlewares/errorHandler.js';
import { notFoundHandler } from './shared/middlewares/notFoundHandler.js';
import { createSecurityMiddlewares } from './shared/middlewares/security.js';

export function createApp(config = parseEnv(), dependencies = {}) {
  const app = express();

  const chatModelProvider =
    dependencies.chatModelProvider ?? createChatModelProvider(config.ai);
  const conversationRepository = dependencies.conversationRepository ?? null;
  const knowledgeRetriever = dependencies.knowledgeRetriever ?? null;
  const toolRegistry = dependencies.toolRegistry ?? null;

  app.disable('x-powered-by');

  app.use(createSecurityMiddlewares({ corsOrigins: config.corsOrigins }));
  app.use(express.json({ limit: config.bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: config.bodyLimit }));
  app.use(attachCustomerContext);

  app.use(
    '/api/v1',
    createV1Router({
      nodeEnv: config.nodeEnv,
      chatModelProvider,
      conversationRepository,
      knowledgeRetriever,
      toolRegistry,
    }),
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: config.isProduction }));

  return app;
}
