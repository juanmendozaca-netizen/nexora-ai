/**
 * Contrato de dominio para proveedores de embeddings vectoriales.
 * Mantiene desacoplados los procesos de ingesta y recuperación RAG
 * del SDK específico (Gemini, OpenAI, etc.).
 */
export class EmbeddingProvider {
  getProviderName() {
    throw new Error('EmbeddingProvider.getProviderName() must be implemented');
  }

  getModelName() {
    throw new Error('EmbeddingProvider.getModelName() must be implemented');
  }

  getDimension() {
    throw new Error('EmbeddingProvider.getDimension() must be implemented');
  }

  /**
   * @param {string} _text
   * @param {{ taskType?: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' }} [_options]
   * @returns {Promise<number[]>}
   */
  async embedText(_text, _options) {
    throw new Error('EmbeddingProvider.embedText() must be implemented');
  }

  /**
   * @param {string[]} _texts
   * @param {{ taskType?: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' }} [_options]
   * @returns {Promise<number[][]>}
   */
  async embedTexts(_texts, _options) {
    throw new Error('EmbeddingProvider.embedTexts() must be implemented');
  }
}
