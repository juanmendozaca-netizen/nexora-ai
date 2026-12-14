import { AppError } from '../../../shared/errors/AppError.js';

/**
 * Proceso dedicado de INGESTA de la base de conocimientos hacia el VectorStore.
 * Separado del flujo de recuperación en tiempo de consulta.
 */
export class IngestKnowledgeBase {
  constructor({
    documentLoader,
    documentChunker,
    embeddingProvider,
    vectorStore,
    batchSize = 20,
  }) {
    if (!documentLoader || typeof documentLoader.loadDocuments !== 'function') {
      throw new Error('IngestKnowledgeBase requires a documentLoader');
    }
    if (!documentChunker || typeof documentChunker.chunkDocuments !== 'function') {
      throw new Error('IngestKnowledgeBase requires a documentChunker');
    }
    if (!embeddingProvider || typeof embeddingProvider.embedTexts !== 'function') {
      throw new Error('IngestKnowledgeBase requires an EmbeddingProvider');
    }
    if (!vectorStore || typeof vectorStore.upsert !== 'function') {
      throw new Error('IngestKnowledgeBase requires a VectorStore');
    }

    this.documentLoader = documentLoader;
    this.documentChunker = documentChunker;
    this.embeddingProvider = embeddingProvider;
    this.vectorStore = vectorStore;
    this.batchSize = Math.max(1, batchSize);
  }

  async execute() {
    const embeddingDimension = this.embeddingProvider.getDimension();
    const storeVectorSize = this.vectorStore.getVectorSize();

    if (embeddingDimension !== storeVectorSize) {
      throw new AppError(
        `Embedding dimension (${embeddingDimension}) does not match vector store size (${storeVectorSize})`,
        {
          statusCode: 500,
          code: 'VECTOR_DIMENSION_MISMATCH',
        },
      );
    }

    const documents = await this.documentLoader.loadDocuments();

    if (documents.length === 0) {
      throw new AppError('No knowledge base documents found to ingest', {
        statusCode: 400,
        code: 'EMPTY_KNOWLEDGE_BASE',
      });
    }

    const chunks = this.documentChunker.chunkDocuments(documents);
    const collectionStatus = await this.vectorStore.ensureCollection();

    let vectorsUpserted = 0;

    for (let offset = 0; offset < chunks.length; offset += this.batchSize) {
      const batch = chunks.slice(offset, offset + this.batchSize);
      const vectors = await this.embeddingProvider.embedTexts(
        batch.map((chunk) => chunk.content),
        { taskType: 'RETRIEVAL_DOCUMENT' },
      );

      const points = batch.map((chunk, index) => ({
        id: chunk.id,
        vector: vectors[index],
        content: chunk.content,
        metadata: {
          ...chunk.metadata,
          embeddingProvider: this.embeddingProvider.getProviderName(),
          embeddingModel: this.embeddingProvider.getModelName(),
        },
      }));

      const { upsertedCount } = await this.vectorStore.upsert(points);
      vectorsUpserted += upsertedCount;
    }

    return {
      documentsLoaded: documents.length,
      chunksCreated: chunks.length,
      vectorsUpserted,
      collectionName: collectionStatus.collectionName,
      collectionCreated: collectionStatus.created,
      dimension: embeddingDimension,
      embeddingProvider: this.embeddingProvider.getProviderName(),
      embeddingModel: this.embeddingProvider.getModelName(),
    };
  }
}
