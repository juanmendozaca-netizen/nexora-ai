export class OrderRepository {
  async findByOrderNumber(_orderNumber) {
    throw new Error('OrderRepository.findByOrderNumber() must be implemented');
  }

  async findByOrderNumberWithItems(_orderNumber) {
    throw new Error('OrderRepository.findByOrderNumberWithItems() must be implemented');
  }

  async findByOrderNumberForCustomerWithItems(_orderNumber, _customerId) {
    throw new Error(
      'OrderRepository.findByOrderNumberForCustomerWithItems() must be implemented',
    );
  }

  async listByCustomerId(_customerId) {
    throw new Error('OrderRepository.listByCustomerId() must be implemented');
  }

  async createOrderWithItems(_orderData) {
    throw new Error('OrderRepository.createOrderWithItems() must be implemented');
  }
}
