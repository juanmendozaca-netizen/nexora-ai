import { AppError } from '../errors/AppError.js';

export function attachCustomerContext(req, _res, next) {
  const rawHeader = req.get('x-customer-id');

  if (rawHeader === undefined || rawHeader === null || rawHeader.trim() === '') {
    req.customerContext = { customerId: null };
    next();
    return;
  }

  const parsed = Number(rawHeader.trim());
  if (!Number.isInteger(parsed) || parsed <= 0) {
    next(
      new AppError('Invalid x-customer-id header. Expected a positive integer', {
        statusCode: 400,
        code: 'INVALID_CUSTOMER_CONTEXT',
      }),
    );
    return;
  }

  req.customerContext = { customerId: parsed };
  next();
}
