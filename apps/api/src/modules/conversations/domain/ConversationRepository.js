export class ConversationRepository {
  async create(_conversation) {
    throw new Error('ConversationRepository.create() must be implemented');
  }

  async findById(_id) {
    throw new Error('ConversationRepository.findById() must be implemented');
  }

  async findBySessionToken(_sessionToken) {
    throw new Error('ConversationRepository.findBySessionToken() must be implemented');
  }

  async listByCustomerId(_customerId) {
    throw new Error('ConversationRepository.listByCustomerId() must be implemented');
  }

  async updateStatus(_id, _status) {
    throw new Error('ConversationRepository.updateStatus() must be implemented');
  }

  async addMessage(_message) {
    throw new Error('ConversationRepository.addMessage() must be implemented');
  }

  async listMessages(_conversationId, _options) {
    throw new Error('ConversationRepository.listMessages() must be implemented');
  }
}
