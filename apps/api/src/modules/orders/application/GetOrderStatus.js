import { z } from 'zod';
import { AppError } from '../../../shared/errors/AppError.js';
import { toSafeOrderStatusView } from '../domain/orderSanitizer.js';

const orderNumberSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^#/, '').toUpperCase())
  .refine((value) => /^NX-[A-Z0-9-]{3,20}$/.test(value), {
    message: 'Invalid orderNumber format. Expected format like NX-2048',
  });

const customerIdSchema = z.coerce.number().int().positive();

export class GetOrderStatus {
  constructor({ orderRepository }) {
    if (
      !orderRepository ||
      typeof orderRepository.findByOrderNumberForCustomerWithItems !== 'function'
    ) {
      throw new Error('GetOrderStatus requires a valid OrderRepository implementation');
    }

    this.orderRepository = orderRepository;
  }

  /**
   * Consulta un pedido validando estrictamente pertenencia al cliente autenticado.
   * Nunca confía en un customerId proveniente del LLM: debe venir del contexto
   * confiable de sesión/autenticación.
   */
  async execute({ orderNumber, authenticatedCustomerId }) {
    const parsedCustomerId = customerIdSchema.safeParse(authenticatedCustomerId);
    if (!parsedCustomerId.success) {
      throw new AppError(
        'Para consultar el estado de un pedido debes estar identificado en tu cuenta.',
        {
          statusCode: 401,
          code: 'CUSTOMER_AUTH_REQUIRED',
        },
      );
    }

    const parsedOrderNumber = orderNumberSchema.safeParse(orderNumber);
    if (!parsedOrderNumber.success) {
      throw new AppError(
        'El número de pedido no tiene un formato válido (ejemplo: NX-2048).',
        {
          statusCode: 400,
          code: 'INVALID_ORDER_NUMBER',
        },
      );
    }

    const order = await this.orderRepository.findByOrderNumberForCustomerWithItems(
      parsedOrderNumber.data,
      parsedCustomerId.data,
    );

    if (!order) {
      throw new AppError(
        'No se encontró un pedido con ese número asociado a tu cuenta.',
        {
          statusCode: 404,
          code: 'ORDER_NOT_FOUND',
        },
      );
    }

    return toSafeOrderStatusView(order);
  }
}
