import { AppError } from '../../../shared/errors/AppError.js';

export function assertValidVector(vector, expectedDimension, label = 'embedding') {
  if (!Array.isArray(vector) || vector.length === 0) {
    throw new AppError(`Invalid ${label}: expected a non-empty numeric vector`, {
      statusCode: 500,
      code: 'INVALID_EMBEDDING_VECTOR',
    });
  }

  if (expectedDimension && vector.length !== expectedDimension) {
    throw new AppError(
      `Invalid ${label} dimension: expected ${expectedDimension}, received ${vector.length}`,
      {
        statusCode: 500,
        code: 'VECTOR_DIMENSION_MISMATCH',
      },
    );
  }

  for (let i = 0; i < vector.length; i += 1) {
    if (typeof vector[i] !== 'number' || !Number.isFinite(vector[i])) {
      throw new AppError(`Invalid ${label}: vector contains non-finite numeric values`, {
        statusCode: 500,
        code: 'INVALID_EMBEDDING_VECTOR',
      });
    }
  }

  return vector;
}

export function normalizeVectorL2(vector) {
  let sumOfSquares = 0;
  for (let i = 0; i < vector.length; i += 1) {
    sumOfSquares += vector[i] * vector[i];
  }

  const magnitude = Math.sqrt(sumOfSquares);
  if (magnitude === 0) {
    return vector;
  }

  return vector.map((value) => value / magnitude);
}
