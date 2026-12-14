import { mapMysqlError } from '../../../shared/database/mysqlErrors.js';
import { OrderRepository } from '../domain/OrderRepository.js';

function mapOrderRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    customerName: row.customer_name ?? undefined,
    customerEmail: row.customer_email ?? undefined,
    status: row.status,
    subtotal: Number(row.subtotal),
    shippingCost: Number(row.shipping_cost),
    totalAmount: Number(row.total_amount),
    currency: row.currency,
    shippingAddress: row.shipping_address,
    trackingCode: row.tracking_code,
    estimatedDeliveryDate: row.estimated_delivery_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOrderItemRow(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    sku: row.sku ?? undefined,
    productName: row.product_name_snapshot,
    quantity: row.quantity,
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
    createdAt: row.created_at,
  };
}

export class MysqlOrderRepository extends OrderRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }

  async findByOrderNumber(orderNumber) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT o.id, o.order_number, o.customer_id, c.full_name AS customer_name,
                c.email AS customer_email, o.status, o.subtotal, o.shipping_cost,
                o.total_amount, o.currency, o.shipping_address, o.tracking_code,
                o.estimated_delivery_date, o.created_at, o.updated_at
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.order_number = ?
         LIMIT 1`,
        [orderNumber],
      );

      return mapOrderRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findByOrderNumberWithItems(orderNumber) {
    try {
      const order = await this.findByOrderNumber(orderNumber);

      if (!order) {
        return null;
      }

      const [itemRows] = await this.pool.execute(
        `SELECT oi.id, oi.order_id, oi.product_id, p.sku, oi.product_name_snapshot,
                oi.quantity, oi.unit_price, oi.line_total, oi.created_at
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = ?
         ORDER BY oi.id ASC`,
        [order.id],
      );

      return {
        ...order,
        items: itemRows.map(mapOrderItemRow),
      };
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findByOrderNumberForCustomerWithItems(orderNumber, customerId) {
    try {
      const [orderRows] = await this.pool.execute(
        `SELECT o.id, o.order_number, o.customer_id, o.status, o.subtotal,
                o.shipping_cost, o.total_amount, o.currency, o.shipping_address,
                o.tracking_code, o.estimated_delivery_date, o.created_at, o.updated_at
         FROM orders o
         WHERE o.order_number = ? AND o.customer_id = ?
         LIMIT 1`,
        [orderNumber, customerId],
      );

      const order = mapOrderRow(orderRows[0]);
      if (!order) {
        return null;
      }

      const [itemRows] = await this.pool.execute(
        `SELECT oi.id, oi.order_id, oi.product_id, oi.product_name_snapshot,
                oi.quantity, oi.unit_price, oi.line_total, oi.created_at
         FROM order_items oi
         WHERE oi.order_id = ?
         ORDER BY oi.id ASC`,
        [order.id],
      );

      return {
        ...order,
        items: itemRows.map(mapOrderItemRow),
      };
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async listByCustomerId(customerId) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, order_number, customer_id, status, subtotal, shipping_cost,
                total_amount, currency, shipping_address, tracking_code,
                estimated_delivery_date, created_at, updated_at
         FROM orders
         WHERE customer_id = ?
         ORDER BY created_at DESC, id DESC`,
        [customerId],
      );

      return rows.map(mapOrderRow);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async createOrderWithItems({
    orderNumber,
    customerId,
    status = 'pending',
    subtotal,
    shippingCost = 0,
    totalAmount,
    currency = 'USD',
    shippingAddress,
    trackingCode = null,
    estimatedDeliveryDate = null,
    items = [],
  }) {
    const connection = await this.pool.getConnection();

    try {
      await connection.beginTransaction();

      const [orderResult] = await connection.execute(
        `INSERT INTO orders (
           order_number, customer_id, status, subtotal, shipping_cost,
           total_amount, currency, shipping_address, tracking_code, estimated_delivery_date
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderNumber,
          customerId,
          status,
          subtotal,
          shippingCost,
          totalAmount,
          currency,
          shippingAddress,
          trackingCode,
          estimatedDeliveryDate,
        ],
      );

      const orderId = orderResult.insertId;

      for (const item of items) {
        await connection.execute(
          `INSERT INTO order_items (
             order_id, product_id, product_name_snapshot, quantity, unit_price, line_total
           )
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            orderId,
            item.productId,
            item.productNameSnapshot,
            item.quantity,
            item.unitPrice,
            item.lineTotal,
          ],
        );
      }

      await connection.commit();
      return this.findByOrderNumberWithItems(orderNumber);
    } catch (error) {
      await connection.rollback();
      throw mapMysqlError(error);
    } finally {
      connection.release();
    }
  }
}
