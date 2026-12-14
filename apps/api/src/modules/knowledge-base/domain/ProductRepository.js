export class ProductRepository {
  async create(_product) {
    throw new Error('ProductRepository.create() must be implemented');
  }

  async findById(_id) {
    throw new Error('ProductRepository.findById() must be implemented');
  }

  async findBySku(_sku) {
    throw new Error('ProductRepository.findBySku() must be implemented');
  }

  async listActive(_filters) {
    throw new Error('ProductRepository.listActive() must be implemented');
  }
}
