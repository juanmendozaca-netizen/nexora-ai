import mysql from 'mysql2/promise';
import { mapMysqlError } from './mysqlErrors.js';

export function createMysqlPool(dbConfig) {
  return mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    connectionLimit: dbConfig.connectionLimit,
    waitForConnections: true,
    queueLimit: 0,
    decimalNumbers: true,
  });
}

export async function verifyMysqlConnection(pool) {
  try {
    const [rows] = await pool.query(
      'SELECT 1 AS ok, DATABASE() AS databaseName, VERSION() AS serverVersion',
    );
    return rows[0];
  } catch (error) {
    throw mapMysqlError(error);
  }
}

export async function closeMysqlPool(pool) {
  if (pool) {
    await pool.end();
  }
}
