import { mapMysqlError } from '../../../shared/database/mysqlErrors.js';
import { CustomerRepository } from '../domain/CustomerRepository.js';

function mapCustomerRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class MysqlCustomerRepository extends CustomerRepository {
  constructor(pool) {
    super();
    this.pool = pool;
  }

  async create({ fullName, email, phone = null, status = 'active' }) {
    try {
      const [result] = await this.pool.execute(
        `INSERT INTO customers (full_name, email, phone, status)
         VALUES (?, ?, ?, ?)`,
        [fullName, email, phone, status],
      );

      return this.findById(result.insertId);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findById(id) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, full_name, email, phone, status, created_at, updated_at
         FROM customers
         WHERE id = ?
         LIMIT 1`,
        [id],
      );

      return mapCustomerRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async findByEmail(email) {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, full_name, email, phone, status, created_at, updated_at
         FROM customers
         WHERE email = ?
         LIMIT 1`,
        [email],
      );

      return mapCustomerRow(rows[0]);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }

  async listAll() {
    try {
      const [rows] = await this.pool.execute(
        `SELECT id, full_name, email, phone, status, created_at, updated_at
         FROM customers
         ORDER BY id ASC`,
      );

      return rows.map(mapCustomerRow);
    } catch (error) {
      throw mapMysqlError(error);
    }
  }
}
