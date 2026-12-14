import cors from 'cors';
import helmet from 'helmet';
import { AppError } from '../errors/AppError.js';

export function createCorsMiddleware(allowedOrigins = []) {
  const allowedOriginSet = new Set(allowedOrigins);

  return cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (e.g. curl, Postman, server-to-server)
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOriginSet.has(origin)) {
        callback(null, true);
        return;
      }

      callback(
        new AppError('Origin not allowed by CORS policy', {
          statusCode: 403,
          code: 'CORS_NOT_ALLOWED',
        }),
      );
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-customer-id'],
    credentials: true,
  });
}

export function createSecurityMiddlewares({ corsOrigins = [] } = {}) {
  return [helmet(), createCorsMiddleware(corsOrigins)];
}
