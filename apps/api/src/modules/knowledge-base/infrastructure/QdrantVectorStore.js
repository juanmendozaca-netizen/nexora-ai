import { AppError } from '../../../shared/errors/AppError.js';
import { VectorStore } from '../domain/VectorStore.js';
import { assertValidVector } from '../domain/validateVector.js';

function extractCollectionVectorSize(collectionInfo) {
  const vectorsConfig = collectionInfo?.config?.params?.vectors;
  if (!vectorsConfig) {
    return null;
  }

  if (typeof vectorsConfig.size === 'number') {
    return vectorsConfig.size;
  }

  return null;
}

function mapQdrantError(error) {
  if (error instanceof AppError) {
    return error;
  }

  return new AppError('Qdrant vector store operation failed', {
    statusCode: 503,
    code: 'VECTOR_STORE_UNAVAILABLE',
  });
}

export class QdrantVectorStore extends VectorStore {
  constructor({ client, collectionName, vectorSize, distance = 'Cosine' }) {
    super();

    if (!client) {
      throw new Error('QdrantVectorStore requires a Qdrant client instance');
    }

    if (!collectionName) {
      throw new Error('QdrantVectorStore requires a collectionName');
    }

    if (!Number.isInteger(vectorSize) || vectorSize <= 0) {
      throw new Error('QdrantVectorStore requires a positive integer vectorSize');
    }

    this.client = client;
    this.collectionName = collectionName;
    this.vectorSize = vectorSize;
    this.distance = distance;
  }

  getCollectionName() {
    return this.collectionName;
  }

  getVectorSize() {
    return this.vectorSize;
  }

  async ensureCollection() {
    try {
      const { exists } = await this.client.collectionExists(this.collectionName);

      if (!exists) {
        await this.client.createCollection(this.collectionName, {
          vectors: {
            size: this.vectorSize,
            distance: this.distance,
          },
        });

        return {
          created: true,
          collectionName: this.collectionName,
          vectorSize: this.vectorSize,
          distance: this.distance,
        };
      }

      const info = await this.client.getCollection(this.collectionName);
      const existingSize = extractCollectionVectorSize(info);

      if (existingSize !== this.vectorSize) {
        throw new AppError(
          `Qdrant collection "${this.collectionName}" vector size (${existingSize}) does not match configured embedding dimension (${this.vectorSize})`,
          {
            statusCode: 500,
            code: 'VECTOR_DIMENSION_MISMATCH',
          },
        );
      }

      return {
        created: false,
        collectionName: this.collectionName,
        vectorSize: existingSize,
        distance: this.distance,
      };
    } catch (error) {
      throw mapQdrantError(error);
    }
  }

  async upsert(points) {
    if (!Array.isArray(points) || points.length === 0) {
      return { upsertedCount: 0 };
    }

    const formattedPoints = points.map((point, idx) => {
      assertValidVector(point.vector, this.vectorSize, `point[${idx}].vector`);

      return {
        id: point.id,
        vector: point.vector,
        payload: {
          content: point.content,
          ...(point.metadata ?? {}),
        },
      };
    });

    try {
      await this.client.upsert(this.collectionName, {
        wait: true,
        points: formattedPoints,
      });

      return { upsertedCount: formattedPoints.length };
    } catch (error) {
      throw mapQdrantError(error);
    }
  }

  async search({ vector, limit = 4, scoreThreshold = 0.45, filter = undefined }) {
    assertValidVector(vector, this.vectorSize, 'query vector');

    try {
      const response = await this.client.query(this.collectionName, {
        query: vector,
        limit,
        score_threshold: scoreThreshold,
        with_payload: true,
        filter,
      });

      const points = Array.isArray(response?.points) ? response.points : [];

      return points.map((point) => {
        const { content = '', ...metadata } = point.payload ?? {};
        return {
          id: point.id,
          score: point.score,
          content,
          metadata,
        };
      });
    } catch (error) {
      throw mapQdrantError(error);
    }
  }
}
