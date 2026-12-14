import { AppError } from '../errors/AppError.js';

function normalizeError(err) {
  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new AppError('Malformed JSON request body', {
      statusCode: 400,
      code: 'INVALID_JSON',
    });
  }

  if (err?.type === 'entity.too.large') {
    return new AppError('Request payload exceeds allowed size limit', {
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
    });
  }

  if (err?.name === 'ZodError' && Array.isArray(err.issues)) {
    return new AppError('Request validation failed', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  return null;
}

export function createErrorHandler({ isProduction = false } = {}) {
  return function errorHandler(err, _req, res, _next) {
    const operationalError = normalizeError(err);

    if (operationalError) {
      const errorPayload = {
        code: operationalError.code,
        message: operationalError.message,
      };

      if (operationalError.details !== null && operationalError.details !== undefined) {
        errorPayload.details = operationalError.details;
      }

      res.status(operationalError.statusCode).json({
        success: false,
        error: errorPayload,
      });
      return;
    }

    console.error('[nexora-api] Unhandled error:', err);

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: isProduction
          ? 'Internal server error'
          : err?.message || 'Internal server error',
      },
    });
  };
}
