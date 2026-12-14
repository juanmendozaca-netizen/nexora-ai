export class CustomerRepository {
  async create(_customer) {
    throw new Error('CustomerRepository.create() must be implemented');
  }

  async findById(_id) {
    throw new Error('CustomerRepository.findById() must be implemented');
  }

  async findByEmail(_email) {
    throw new Error('CustomerRepository.findByEmail() must be implemented');
  }

  async listAll() {
    throw new Error('CustomerRepository.listAll() must be implemented');
  }
}
