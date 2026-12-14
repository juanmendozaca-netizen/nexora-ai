import { loadEnv } from '../../../shared/config/env.js';
import { createQdrantClient } from '../../../shared/database/qdrant.client.js';
import { IngestKnowledgeBase } from '../application/IngestKnowledgeBase.js';
import { DocumentChunker } from '../domain/DocumentChunker.js';
import { createEmbeddingProvider } from '../infrastructure/createEmbeddingProvider.js';
import { FileSystemDocumentLoader } from '../infrastructure/FileSystemDocumentLoader.js';
import { QdrantVectorStore } from '../infrastructure/QdrantVectorStore.js';

async function runIngestion() {
  const env = loadEnv();

  const documentLoader = new FileSystemDocumentLoader();
  const documentChunker = new DocumentChunker({
    chunkSize: 550,
    chunkOverlap: 100,
  });
  const embeddingProvider = createEmbeddingProvider(env.ai);
  const qdrantClient = createQdrantClient(env.qdrant);
  const vectorStore = new QdrantVectorStore({
    client: qdrantClient,
    collectionName: env.qdrant.collection,
    vectorSize: env.qdrant.vectorSize,
  });

  const ingestUseCase = new IngestKnowledgeBase({
    documentLoader,
    documentChunker,
    embeddingProvider,
    vectorStore,
  });

  const summary = await ingestUseCase.execute();

  console.log('[nexora-rag] Knowledge base ingestion completed:');
  console.log(JSON.stringify(summary, null, 2));
}

runIngestion().catch((error) => {
  console.error(
    '[nexora-rag] Ingestion failed:',
    error.code ? `[${error.code}] ${error.message}` : error.message,
  );
  process.exit(1);
});
