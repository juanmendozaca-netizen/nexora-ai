import { AppError } from '../../../shared/errors/AppError.js';

/**
 * Proceso dedicado de RECUPERACIÓN SEMÁNTICA (query-time) para RAG.
 * Independiente del proceso de ingesta y desacoplado del SDK de embeddings y Qdrant.
 */
export class RetrieveKnowledge {
  constructor({
    embeddingProvider,
    vectorStore,
    defaultTopK = 4,
    defaultScoreThreshold = 0.45,
  }) {
    if (!embeddingProvider || typeof embeddingProvider.embedText !== 'function') {
      throw new Error('RetrieveKnowledge requires an EmbeddingProvider');
    }
    if (!vectorStore || typeof vectorStore.search !== 'function') {
      throw new Error('RetrieveKnowledge requires a VectorStore');
    }

    const embeddingDimension = embeddingProvider.getDimension();
    const storeVectorSize = vectorStore.getVectorSize();

    if (embeddingDimension !== storeVectorSize) {
      throw new AppError(
        `Embedding dimension (${embeddingDimension}) does not match vector store size (${storeVectorSize})`,
        {
          statusCode: 500,
          code: 'VECTOR_DIMENSION_MISMATCH',
        },
      );
    }

    this.embeddingProvider = embeddingProvider;
    this.vectorStore = vectorStore;
    this.defaultTopK = defaultTopK;
    this.defaultScoreThreshold = defaultScoreThreshold;
  }

  async execute({
    query,
    topK = this.defaultTopK,
    scoreThreshold = this.defaultScoreThreshold,
    category = null,
  }) {
    const trimmedQuery = typeof query === 'string' ? query.trim() : '';

    if (!trimmedQuery) {
      throw new AppError('Search query must not be empty', {
        statusCode: 400,
        code: 'EMPTY_SEARCH_QUERY',
      });
    }

    const queryVector = await this.embeddingProvider.embedText(trimmedQuery, {
      taskType: 'RETRIEVAL_QUERY',
    });

    const filter = category
      ? { must: [{ key: 'category', match: { value: category } }] }
      : undefined;

    const results = await this.vectorStore.search({
      vector: queryVector,
      limit: topK,
      scoreThreshold,
      filter,
    });

    const fragments = results
      .filter((item) => typeof item.content === 'string' && item.content.trim().length > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => ({
        id: item.id,
        score: Number(item.score.toFixed(4)),
        content: item.content,
        source: item.metadata?.source ?? 'unknown',
        title: item.metadata?.title ?? 'Documento',
        category: item.metadata?.category ?? 'general',
        section: item.metadata?.section ?? null,
      }));

    return {
      query: trimmedQuery,
      hasRelevantContext: fragments.length > 0,
      fragments,
    };
  }
}
