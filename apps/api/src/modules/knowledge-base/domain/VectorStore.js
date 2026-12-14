/**
 * Contrato de dominio para almacenamiento y búsqueda vectorial (Qdrant u otros).
 */
export class VectorStore {
  getCollectionName() {
    throw new Error('VectorStore.getCollectionName() must be implemented');
  }

  getVectorSize() {
    throw new Error('VectorStore.getVectorSize() must be implemented');
  }

  async ensureCollection() {
    throw new Error('VectorStore.ensureCollection() must be implemented');
  }

  async upsert(_points) {
    throw new Error('VectorStore.upsert() must be implemented');
  }

  async search(_params) {
    throw new Error('VectorStore.search() must be implemented');
  }
}
