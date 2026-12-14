import { createApp } from './app.js';
import { ToolRegistry } from './modules/chat/application/ToolRegistry.js';
import { createChatModelProvider } from './modules/chat/infrastructure/createChatModelProvider.js';
import { MysqlConversationRepository } from './modules/conversations/infrastructure/MysqlConversationRepository.js';
import { RetrieveKnowledge } from './modules/knowledge-base/application/RetrieveKnowledge.js';
import { createEmbeddingProvider } from './modules/knowledge-base/infrastructure/createEmbeddingProvider.js';
import { QdrantVectorStore } from './modules/knowledge-base/infrastructure/QdrantVectorStore.js';
import { createOrderStatusTool } from './modules/orders/application/createOrderStatusTool.js';
import { GetOrderStatus } from './modules/orders/application/GetOrderStatus.js';
import { MysqlOrderRepository } from './modules/orders/infrastructure/MysqlOrderRepository.js';
import { loadEnv } from './shared/config/env.js';
import { closeMysqlPool, createMysqlPool } from './shared/database/mysql.pool.js';
import { createQdrantClient } from './shared/database/qdrant.client.js';

let env;

try {
  env = loadEnv();
} catch (error) {
  console.error(`[nexora-api] Startup aborted: ${error.message}`);
  process.exit(1);
}

const dbPool = createMysqlPool(env.db);
const conversationRepository = new MysqlConversationRepository(dbPool);
const orderRepository = new MysqlOrderRepository(dbPool);
const chatModelProvider = createChatModelProvider(env.ai);

const getOrderStatusUseCase = new GetOrderStatus({ orderRepository });
const toolRegistry = new ToolRegistry([
  createOrderStatusTool({ getOrderStatusUseCase }),
]);

let knowledgeRetriever = null;

if (env.rag.enabled) {
  const embeddingProvider = createEmbeddingProvider(env.ai);
  const qdrantClient = createQdrantClient(env.qdrant);
  const vectorStore = new QdrantVectorStore({
    client: qdrantClient,
    collectionName: env.qdrant.collection,
    vectorSize: env.qdrant.vectorSize,
  });

  knowledgeRetriever = new RetrieveKnowledge({
    embeddingProvider,
    vectorStore,
    defaultTopK: env.rag.topK,
    defaultScoreThreshold: env.rag.scoreThreshold,
  });
}

const app = createApp(env, {
  chatModelProvider,
  conversationRepository,
  knowledgeRetriever,
  toolRegistry,
});

const server = app.listen(env.port, () => {
  console.log(
    `[nexora-api] Server listening on http://localhost:${env.port} (${env.nodeEnv}, ai=${chatModelProvider.getProviderName()}:${chatModelProvider.getModelName()}, rag=${env.rag.enabled ? 'enabled' : 'disabled'}, tools=${toolRegistry.getDeclarations().map((t) => t.name).join(',')})`,
  );
});

async function shutdown(signal) {
  console.log(`[nexora-api] Received ${signal}. Closing server and MySQL pool...`);
  server.close(async () => {
    try {
      await closeMysqlPool(dbPool);
      console.log('[nexora-api] HTTP server and MySQL pool closed.');
      process.exit(0);
    } catch (error) {
      console.error('[nexora-api] Error closing MySQL pool:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
