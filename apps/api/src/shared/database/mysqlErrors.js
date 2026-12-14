import { AppError } from '../errors/AppError.js';

const DUPLICATE_ENTRY = {
  statusCode: 409,
  code: 'DB_DUPLICATE_ENTRY',
  message: 'A record with the same unique value already exists',
};

const FOREIGN_KEY_VIOLATION = {
  statusCode: 400,
  code: 'DB_FOREIGN_KEY_VIOLATION',
  message: 'Referenced related record does not exist',
};

const REFERENCED_RESOURCE = {
  statusCode: 409,
  code: 'DB_REFERENCED_RESOURCE',
  message: 'Record cannot be deleted because it is referenced by other records',
};

const CONSTRAINT_VIOLATION = {
  statusCode: 400,
  code: 'DB_CONSTRAINT_VIOLATION',
  message: 'Database constraint validation failed',
};

const MISSING_REQUIRED_FIELD = {
  statusCode: 400,
  code: 'DB_MISSING_REQUIRED_FIELD',
  message: 'A required database field was null',
};

const DATA_TOO_LONG = {
  statusCode: 400,
  code: 'DB_DATA_TOO_LONG',
  message: 'Input value exceeds the allowed column length',
};

const CONNECTION_ERROR = {
  statusCode: 503,
  code: 'DB_CONNECTION_ERROR',
  message: 'Unable to connect to MySQL database',
};

const AUTH_ERROR = {
  statusCode: 503,
  code: 'DB_AUTH_ERROR',
  message: 'Database authentication failed',
};

const DB_NOT_FOUND = {
  statusCode: 503,
  code: 'DB_NOT_FOUND',
  message: 'Configured database does not exist',
};

const MYSQL_ERROR_MAP = {
  ER_DUP_ENTRY: DUPLICATE_ENTRY,
  ER_NO_REFERENCED_ROW_2: FOREIGN_KEY_VIOLATION,
  ER_ROW_IS_REFERENCED_2: REFERENCED_RESOURCE,
  ER_CHECK_CONSTRAINT_VIOLATED: CONSTRAINT_VIOLATION,
  ER_CONSTRAINT_FAILED: CONSTRAINT_VIOLATION,
  ER_BAD_NULL_ERROR: MISSING_REQUIRED_FIELD,
  ER_DATA_TOO_LONG: DATA_TOO_LONG,
  ECONNREFUSED: CONNECTION_ERROR,
  ETIMEDOUT: CONNECTION_ERROR,
  ER_ACCESS_DENIED_ERROR: AUTH_ERROR,
  ER_BAD_DB_ERROR: DB_NOT_FOUND,
};

const MYSQL_ERRNO_MAP = {
  1062: DUPLICATE_ENTRY,
  1452: FOREIGN_KEY_VIOLATION,
  1451: REFERENCED_RESOURCE,
  3819: CONSTRAINT_VIOLATION, // MySQL 8 CHECK constraint violation
  4025: CONSTRAINT_VIOLATION, // MariaDB CHECK constraint violation
  1048: MISSING_REQUIRED_FIELD,
  1406: DATA_TOO_LONG,
  1045: AUTH_ERROR,
  1049: DB_NOT_FOUND,
};

export function mapMysqlError(error) {
  if (error instanceof AppError) {
    return error;
  }

  const mapped = MYSQL_ERROR_MAP[error?.code] ?? MYSQL_ERRNO_MAP[error?.errno];

  if (mapped) {
    return new AppError(mapped.message, {
      statusCode: mapped.statusCode,
      code: mapped.code,
    });
  }

  return new AppError('Unexpected database persistence error', {
    statusCode: 500,
    code: 'DB_PERSISTENCE_ERROR',
  });
}
