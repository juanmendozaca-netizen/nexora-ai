import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ApiError } from '@google/genai';
import { createApp } from '../src/app.js';
import { ChatModelProvider } from '../src/modules/chat/domain/ChatModelProvider.js';
import { IngestKnowledgeBase } from '../src/modules/knowledge-base/application/IngestKnowledgeBase.js';
import { RetrieveKnowledge } from '../src/modules/knowledge-base/application/RetrieveKnowledge.js';
import { DocumentChunker } from '../src/modules/knowledge-base/domain/DocumentChunker.js';
import { EmbeddingProvider } from '../src/modules/knowledge-base/domain/EmbeddingProvider.js';
import { VectorStore } from '../src/modules/knowledge-base/domain/VectorStore.js';
import { assertValidVector, normalizeVectorL2 } from '../src/modules/knowledge-base/domain/validateVector.js';
import { FileSystemDocumentLoader } from '../src/modules/knowledge-base/infrastructure/FileSystemDocumentLoader.js';
import { GeminiEmbeddingProvider } from '../src/modules/knowledge-base/infrastructure/GeminiEmbeddingProvider.js';
import { QdrantVectorStore } from '../src/modules/knowledge-base/infrastructure/QdrantVectorStore.js';
import { parseEnv } from '../src/shared/config/env.js';
import { AppError } from '../src/shared/errors/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const API_SRC_DIR = path.resolve(__dirname, '../src');

const SPANISH_STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'en', 'y', 'o', 'a', 'por',
  'para', 'con', 'sin', 'que', 'se', 'su', 'sus', 'es', 'son', 'al', 'como',
  'cuando', 'cuanto', 'cuantos', 'cual', 'cuales', 'que', 'tengo', 'tienen',
  'mi', 'mis', 'tu', 'tus', 'si', 'no', 'mas', 'menos', 'desde', 'hasta',
]);

function normalizeTokens(value) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !SPANISH_STOPWORDS.has(token))
    .map((token) => token.replace(/(es|s)$/, ''));
}

function hashTokenToBucket(token, dimension) {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % dimension;
}

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

class DeterministicSemanticEmbeddingProvider extends EmbeddingProvider {
  constructor(dimension = 512) {
    super();
    this.dimension = dimension;
  }

  getProviderName() {
    return 'test-semantic';
  }

  getModelName() {
    return 'semantic-hash-v1';
  }

  getDimension() {
    return this.dimension;
  }

  computeVector(text) {
    const tokens = normalizeTokens(text);
    const vector = new Array(this.dimension).fill(0);

    for (const token of tokens) {
      const bucket = hashTokenToBucket(token, this.dimension);
      vector[bucket] += 1;
    }

    return normalizeVectorL2(vector);
  }

  async embedText(text) {
    return assertValidVector(this.computeVector(text), this.dimension);
  }

  async embedTexts(texts) {
    return texts.map((text) =>
      assertValidVector(this.computeVector(text), this.dimension),
    );
  }
}

class InMemoryCosineVectorStore extends VectorStore {
  constructor({ collectionName = 'test_kb', vectorSize }) {
    super();
    this.collectionName = collectionName;
    this.vectorSize = vectorSize;
    this.points = new Map();
    this.collectionReady = false;
  }

  getCollectionName() {
    return this.collectionName;
  }

  getVectorSize() {
    return this.vectorSize;
  }

  async ensureCollection() {
    const created = !this.collectionReady;
    this.collectionReady = true;
    return {
      created,
      collectionName: this.collectionName,
      vectorSize: this.vectorSize,
      distance: 'Cosine',
    };
  }

  async upsert(points) {
    for (const point of points) {
      assertValidVector(point.vector, this.vectorSize);
      this.points.set(point.id, point);
    }
    return { upsertedCount: points.length };
  }

  async search({ vector, limit = 4, scoreThreshold = 0.45, filter = undefined }) {
    assertValidVector(vector, this.vectorSize);

    const categoryFilter = filter?.must?.[0]?.match?.value ?? null;
    const scored = [];

    for (const point of this.points.values()) {
      if (categoryFilter && point.metadata?.category !== categoryFilter) {
        continue;
      }

      const score = cosineSimilarity(vector, point.vector);
      if (score >= scoreThreshold) {
        scored.push({
          id: point.id,
          score,
          content: point.content,
          metadata: point.metadata,
        });
      }
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

class RecordingChatModelProvider extends ChatModelProvider {
  constructor() {
    super();
    this.lastRequest = null;
  }

  getProviderName() {
    return 'test-chat';
  }

  getModelName() {
    return 'test-chat-v1';
  }

  async generateReply(params) {
    this.lastRequest = params;
    const hasNoContextWarning = params.systemPrompt.includes(
      'No se encontraron fragmentos relevantes',
    );

    return {
      text: hasNoContextWarning
        ? 'No cuento con información verificada en nuestra base de conocimientos sobre ese tema.'
        : 'Según nuestras políticas verificadas de NEXORA Store, el envío estándar es gratis desde $99.00 USD.',
      provider: this.getProviderName(),
      model: this.getModelName(),
      tokensUsed: 55,
      latencyMs: 12,
    };
  }
}

describe('Phase 6 - RAG architecture boundaries & document pipeline', () => {
  it('ensures knowledge-base domain and application layers do not import Gemini or Qdrant SDKs', () => {
    const protectedDirs = [
      path.join(API_SRC_DIR, 'modules/knowledge-base/domain'),
      path.join(API_SRC_DIR, 'modules/knowledge-base/application'),
    ];

    for (const dir of protectedDirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
      assert.ok(files.length > 0);

      for (const file of files) {
        const content = fs.readFileSync(path.join(dir, file), 'utf8');
        assert.equal(content.includes('@google/genai'), false);
        assert.equal(content.includes('@qdrant/js-client-rest'), false);
      }
    }
  });

  it('loads all 5 fictional store documents and chunks them deterministically', async () => {
    const loader = new FileSystemDocumentLoader();
    const docs = await loader.loadDocuments();

    const sources = docs.map((doc) => doc.source).sort();
    assert.deepEqual(sources, [
      'faq.md',
      'products-catalog.md',
      'returns-policy.md',
      'shipping-policy.md',
      'warranty-policy.md',
    ]);

    const chunker = new DocumentChunker({ chunkSize: 550, chunkOverlap: 100 });
    const chunksRun1 = chunker.chunkDocuments(docs);
    const chunksRun2 = chunker.chunkDocuments(docs);

    assert.ok(chunksRun1.length >= 10, 'Expected multiple semantic chunks');
    assert.deepEqual(
      chunksRun1.map((c) => c.id),
      chunksRun2.map((c) => c.id),
      'Chunk IDs must be deterministic across ingestion runs',
    );
  });
});

describe('Phase 6 - GeminiEmbeddingProvider & Qdrant dimension compatibility', () => {
  it('calls @google/genai embedContent with outputDimensionality, taskType, and L2 normalization', async () => {
    let capturedCall = null;

    const fakeClient = {
      models: {
        async embedContent(params) {
          capturedCall = params;
          return {
            embeddings: [{ values: [3, 4, 0, 0] }],
          };
        },
      },
    };

    const provider = new GeminiEmbeddingProvider({
      model: 'gemini-embedding-001',
      dimension: 4,
      client: fakeClient,
    });

    const vector = await provider.embedText('Política de envíos', {
      taskType: 'RETRIEVAL_QUERY',
    });

    assert.equal(capturedCall.model, 'gemini-embedding-001');
    assert.deepEqual(capturedCall.contents, ['Política de envíos']);
    assert.equal(capturedCall.config.outputDimensionality, 4);
    assert.equal(capturedCall.config.taskType, 'RETRIEVAL_QUERY');
    assert.equal(vector.length, 4);
    assert.ok(Math.abs(vector[0] - 0.6) < 1e-6);
    assert.ok(Math.abs(vector[1] - 0.8) < 1e-6);
  });

  it('rejects embeddings whose vector dimension does not match configured size', async () => {
    const provider = new GeminiEmbeddingProvider({
      model: 'gemini-embedding-001',
      dimension: 768,
      client: {
        models: {
          async embedContent() {
            return { embeddings: [{ values: [0.1, 0.2, 0.3] }] };
          },
        },
      },
    });

    await assert.rejects(
      () => provider.embedText('Hola'),
      (err) =>
        err instanceof AppError && err.code === 'VECTOR_DIMENSION_MISMATCH',
    );
  });

  it('maps missing API key and ApiError 429 cleanly in GeminiEmbeddingProvider', async () => {
    const unconfigured = new GeminiEmbeddingProvider({
      apiKey: '',
      model: 'gemini-embedding-001',
      dimension: 768,
    });

    await assert.rejects(
      () => unconfigured.embedText('Consulta'),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 503 &&
        err.code === 'EMBEDDING_PROVIDER_NOT_CONFIGURED',
    );

    const rateLimited = new GeminiEmbeddingProvider({
      model: 'gemini-embedding-001',
      dimension: 768,
      client: {
        models: {
          async embedContent() {
            throw new ApiError({ message: 'Too many requests', status: 429 });
          },
        },
      },
    });

    await assert.rejects(
      () => rateLimited.embedText('Consulta'),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 429 &&
        err.code === 'EMBEDDING_RATE_LIMIT_EXCEEDED',
    );
  });

  it('validates Qdrant collection creation and rejects incompatible existing vector dimensions', async () => {
    let createdPayload = null;
    const createClientMock = {
      async collectionExists() {
        return { exists: false };
      },
      async createCollection(name, config) {
        createdPayload = { name, config };
        return true;
      },
    };

    const storeNew = new QdrantVectorStore({
      client: createClientMock,
      collectionName: 'nexora_knowledge_base',
      vectorSize: 768,
    });

    const createdStatus = await storeNew.ensureCollection();
    assert.equal(createdStatus.created, true);
    assert.equal(createdPayload.config.vectors.size, 768);
    assert.equal(createdPayload.config.vectors.distance, 'Cosine');

    const mismatchClientMock = {
      async collectionExists() {
        return { exists: true };
      },
      async getCollection() {
        return { config: { params: { vectors: { size: 1536, distance: 'Cosine' } } } };
      },
    };

    const storeMismatch = new QdrantVectorStore({
      client: mismatchClientMock,
      collectionName: 'nexora_knowledge_base',
      vectorSize: 768,
    });

    await assert.rejects(
      () => storeMismatch.ensureCollection(),
      (err) =>
        err instanceof AppError && err.code === 'VECTOR_DIMENSION_MISMATCH',
    );
  });
});

describe('Phase 6 - Semantic retrieval & grounded RAG chat flow', () => {
  it('ingests fictional documents and retrieves the right knowledge fragments semantically', async () => {
    const embeddingProvider = new DeterministicSemanticEmbeddingProvider();
    const vectorStore = new InMemoryCosineVectorStore({
      vectorSize: embeddingProvider.getDimension(),
    });

    const ingestUseCase = new IngestKnowledgeBase({
      documentLoader: new FileSystemDocumentLoader(),
      documentChunker: new DocumentChunker({ chunkSize: 550, chunkOverlap: 100 }),
      embeddingProvider,
      vectorStore,
    });

    const ingestionSummary = await ingestUseCase.execute();
    assert.equal(ingestionSummary.documentsLoaded, 5);
    assert.ok(ingestionSummary.vectorsUpserted >= 10);

    const retriever = new RetrieveKnowledge({
      embeddingProvider,
      vectorStore,
      defaultTopK: 3,
      defaultScoreThreshold: 0.25,
    });

    const retrievalCases = [
      {
        query: '¿Cuánto tarda el envío y cuándo es gratis?',
        expectedSource: 'shipping-policy.md',
      },
      {
        query: '¿Cuántos días tengo para devolución y reembolso?',
        expectedSource: 'returns-policy.md',
      },
      {
        query: '¿Qué cubre la garantía oficial contra defectos de fábrica?',
        expectedSource: 'warranty-policy.md',
      },
      {
        query: 'Información de los auriculares Pulse Pro con cancelación de ruido',
        expectedSource: 'products-catalog.md',
      },
      {
        query: '¿Qué métodos de pago aceptan y emiten factura?',
        expectedSource: 'faq.md',
      },
    ];

    for (const testCase of retrievalCases) {
      const result = await retriever.execute({ query: testCase.query });
      assert.equal(result.hasRelevantContext, true, `Expected hits for: ${testCase.query}`);
      assert.equal(
        result.fragments[0].source,
        testCase.expectedSource,
        `Expected top hit ${testCase.expectedSource} for query "${testCase.query}", got ${result.fragments[0].source}`,
      );
    }

    // Out-of-scope query must return no relevant fragments
    const outOfScope = await retriever.execute({
      query: '¿Venden refrigeradoras industriales o llantas para camión?',
    });
    assert.equal(outOfScope.hasRelevantContext, false);
    assert.equal(outOfScope.fragments.length, 0);
  });

  it('grounds POST /api/v1/chat responses with retrieved fragments and handles missing context', async () => {
    const embeddingProvider = new DeterministicSemanticEmbeddingProvider();
    const vectorStore = new InMemoryCosineVectorStore({
      vectorSize: embeddingProvider.getDimension(),
    });

    const ingestUseCase = new IngestKnowledgeBase({
      documentLoader: new FileSystemDocumentLoader(),
      documentChunker: new DocumentChunker({ chunkSize: 550, chunkOverlap: 100 }),
      embeddingProvider,
      vectorStore,
    });
    await ingestUseCase.execute();

    const knowledgeRetriever = new RetrieveKnowledge({
      embeddingProvider,
      vectorStore,
      defaultTopK: 3,
      defaultScoreThreshold: 0.25,
    });
    const chatModelProvider = new RecordingChatModelProvider();

    const app = createApp(parseEnv({}), {
      chatModelProvider,
      knowledgeRetriever,
    });

    const server = await new Promise((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });

    try {
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}`;

      // 1. Grounded query
      const groundedRes = await fetch(`${baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: '¿Cuál es el costo de envío y cuándo es gratis?',
        }),
      });
      const groundedBody = await groundedRes.json();

      assert.equal(groundedRes.status, 200);
      assert.equal(groundedBody.data.metadata.rag.used, true);
      assert.equal(groundedBody.data.metadata.rag.hasRelevantContext, true);
      assert.equal(
        groundedBody.data.metadata.rag.sources[0].source,
        'shipping-policy.md',
      );
      assert.match(
        chatModelProvider.lastRequest.systemPrompt,
        /CONTEXTO VERIFICADO DE NEXORA STORE/,
      );
      assert.match(chatModelProvider.lastRequest.systemPrompt, /\$99\.00 USD/);

      // 2. Out-of-scope query
      const noContextRes = await fetch(`${baseUrl}/api/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: '¿Venden bicicletas eléctricas o llantas para tractor?',
        }),
      });
      const noContextBody = await noContextRes.json();

      assert.equal(noContextRes.status, 200);
      assert.equal(noContextBody.data.metadata.rag.used, true);
      assert.equal(noContextBody.data.metadata.rag.hasRelevantContext, false);
      assert.equal(noContextBody.data.metadata.rag.retrievedCount, 0);
      assert.match(
        chatModelProvider.lastRequest.systemPrompt,
        /No se encontraron fragmentos relevantes/,
      );
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
