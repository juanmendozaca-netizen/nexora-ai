import { AppError } from '../../../shared/errors/AppError.js';

const ORDER_CODE_PATTERN = /\bNX-[A-Z0-9-]{3,20}\b/gi;

function extractUserMentionedOrderNumbers(userMessages = []) {
  const mentioned = new Set();

  for (const text of userMessages) {
    if (typeof text !== 'string') {
      continue;
    }

    const matches = text.match(ORDER_CODE_PATTERN);
    if (!matches) {
      continue;
    }

    for (const match of matches) {
      mentioned.add(match.toUpperCase());
    }
  }

  return mentioned;
}

export function createOrderStatusTool({ getOrderStatusUseCase }) {
  if (!getOrderStatusUseCase || typeof getOrderStatusUseCase.execute !== 'function') {
    throw new Error('createOrderStatusTool requires a GetOrderStatus use case');
  }

  return {
    name: 'get_order_status',
    description:
      'Consulta el estado actual, fecha de compra, productos adquiridos e información de entrega de un pedido en NEXORA Store perteneciente al cliente autenticado. Úsala solo cuando el cliente indique explícitamente su número de pedido (por ejemplo, NX-2048).',
    parameters: {
      type: 'object',
      properties: {
        orderNumber: {
          type: 'string',
          description:
            'Número de pedido proporcionado explícitamente por el cliente (ejemplo: NX-2048).',
        },
      },
      required: ['orderNumber'],
      additionalProperties: false,
    },
    async handler({ args, context }) {
      const rawOrderNumber =
        typeof args?.orderNumber === 'string'
          ? args.orderNumber.trim().replace(/^#/, '').toUpperCase()
          : '';

      if (!rawOrderNumber) {
        throw new AppError(
          'Debes proporcionar un número de pedido válido (ejemplo: NX-2048).',
          {
            statusCode: 400,
            code: 'INVALID_ORDER_NUMBER',
          },
        );
      }

      // No confiar en identificadores inventados únicamente por el LLM:
      // el número de pedido debe haber sido escrito explícitamente por el usuario.
      const userMentionedOrders = extractUserMentionedOrderNumbers(context?.userMessages);
      if (!userMentionedOrders.has(rawOrderNumber)) {
        throw new AppError(
          'Solo se pueden consultar números de pedido proporcionados directamente por el cliente en la conversación.',
          {
            statusCode: 403,
            code: 'UNVERIFIED_ORDER_IDENTIFIER',
          },
        );
      }

      // Nunca usar un customerId que venga en args del LLM;
      // usar únicamente el authenticatedCustomerId del contexto confiable de sesión.
      return getOrderStatusUseCase.execute({
        orderNumber: rawOrderNumber,
        authenticatedCustomerId: context?.authenticatedCustomerId ?? null,
      });
    },
  };
}
