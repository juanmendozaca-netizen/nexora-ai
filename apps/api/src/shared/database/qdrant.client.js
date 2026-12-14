import { QdrantClient } from '@qdrant/js-client-rest';
import { AppError } from '../errors/AppError.js';

export function createQdrantClient(qdrantConfig) {
  return new QdrantClient({
    url: qdrantConfig.url,
    apiKey: qdrantConfig.apiKey || undefined,
    checkCompatibility: false,
  });
}

export async function verifyQdrantConnection(client) {
  try {
    const result = await client.getCollections();
    return {
      ok: true,
      collections: result.collections.map((collection) => collection.name),
    };
  } catch {
    throw new AppError('Unable to connect to Qdrant vector database', {
      statusCode: 503,
      code: 'VECTOR_STORE_UNAVAILABLE',
    });
  }
}
