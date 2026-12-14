export const ORDER_STATUS_LABELS = Object.freeze({
  pending: 'Pendiente de confirmación',
  paid: 'Pagado',
  processing: 'En procesamiento',
  shipped: 'Enviado (en tránsito)',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
  refunded: 'Reembolsado',
});

function formatIsoDate(value) {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

/**
 * Extrae únicamente la ciudad/zona de entrega sin exponer la dirección exacta
 * del domicilio ni datos personales sensibles.
 */
export function extractSafeDeliveryZone(shippingAddress) {
  if (typeof shippingAddress !== 'string' || !shippingAddress.trim()) {
    return 'Dirección registrada en tu cuenta';
  }

  const parts = shippingAddress
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return parts[parts.length - 1];
  }

  return 'Dirección registrada en tu cuenta';
}

export function toSafeOrderStatusView(order) {
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    statusLabel: ORDER_STATUS_LABELS[order.status] ?? order.status,
    purchaseDate: formatIsoDate(order.createdAt),
    currency: order.currency,
    subtotal: order.subtotal,
    shippingCost: order.shippingCost,
    totalAmount: order.totalAmount,
    items: (order.items ?? []).map((item) => ({
      name: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    delivery: {
      trackingCode: order.trackingCode ?? null,
      estimatedDeliveryDate: formatIsoDate(order.estimatedDeliveryDate),
      destinationZone: extractSafeDeliveryZone(order.shippingAddress),
      deliveryWindow: '09:00 a 18:00 horas (días hábiles)',
    },
  };
}
