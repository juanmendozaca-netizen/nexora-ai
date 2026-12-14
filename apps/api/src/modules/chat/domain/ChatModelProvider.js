/**
 * Contrato de dominio para proveedores de modelos de chat generativo.
 * Las capas Domain y Application dependen exclusivamente de este contrato,
 * nunca directamente de un SDK externo (Gemini, OpenAI, etc.).
 */
export class ChatModelProvider {
  getProviderName() {
    throw new Error('ChatModelProvider.getProviderName() must be implemented');
  }

  getModelName() {
    throw new Error('ChatModelProvider.getModelName() must be implemented');
  }

  /**
   * @param {object} _params
   * @param {string} _params.systemPrompt - Instrucciones del sistema.
   * @param {Array<
   *   | { role: 'user' | 'assistant', content: string }
   *   | { role: 'assistant', toolCalls: Array<{ id: string, name: string, args: Record<string, unknown> }> }
   *   | { role: 'tool', toolCallId: string, name: string, result: Record<string, unknown> }
   * >} _params.messages - Historial, mensaje actual y turnos de herramientas.
   * @param {Array<{ name: string, description: string, parameters: Record<string, unknown> }>} [_params.tools]
   * @param {number} [_params.temperature]
   * @param {number} [_params.maxOutputTokens]
   * @returns {Promise<{
   *   text: string,
   *   toolCalls: Array<{ id: string, name: string, args: Record<string, unknown> }>,
   *   provider: string,
   *   model: string,
   *   tokensUsed: number | null,
   *   latencyMs: number
   * }>}
   */
  async generateReply(_params) {
    throw new Error('ChatModelProvider.generateReply() must be implemented');
  }
}
