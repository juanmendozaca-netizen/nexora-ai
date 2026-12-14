import { mapMysqlError } from '../../../shared/database/mysqlErrors.js';
import { ProductRepository } from '../domain/ProductRepository.js';

function mapProductRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category,
    description: row.description,
    specs: row.specs,
    price: Number(row.price),
    currency: row.currency,
    stockQuantity: row.stock_quantity,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class MysqlProductRepository extends ProductRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }

  async create({
    sku,
    name,
    category,
    description,
    specs = null,
    price,
    currency = 'USD',
    stockQuantity = 0,
    isActive = true,
  }) {
    try {
      const [result] = await this.pool.execute(
        `INSERT INTO products (
           sku, name, category, description, specs, price, currency, stock_quantity, is_active
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [sku, name, category, description, specs, price, currency, stockQuantity, isActive ? 1 : 0],
      );

      return this.findById(result.insertId);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findById(id) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, sku, name, category, description, specs, price, currency,
                stock_quantity, is_active, created_at, updated_at
         FROM products
         WHERE id = ?
         LIMIT 1`,
        [id],
      );

      return mapProductRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findBySku(sku) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, sku, name, category, description, specs, price, currency,
                stock_quantity, is_active, created_at, updated_at
         FROM products
         WHERE sku = ?
         LIMIT 1`,
        [sku],
      );

      return mapProductRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async listActive({ category = null } = {}) {
    try {
      if (category) {
        const [rows] = await this.pool.execute(
          `SELECT id, sku, name, category, description, specs, price, currency,
                  stock_quantity, is_active, created_at, updated_at
           FROM products
           WHERE is_active = 1 AND category = ?
           ORDER BY id ASC`,
          [category],
        );

        return rows.map(mapProductRow);
      }

      const [rows] = await this.pool.execute(
        `SELECT id, sku, name, category, description, specs, price, currency,
                stock_quantity, is_active, created_at, updated_at
         FROM products
         WHERE is_active = 1
         ORDER BY id ASC`,
      );

      return rows.map(mapProductRow);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }
}
