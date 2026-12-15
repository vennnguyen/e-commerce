// Literal values keep Swagger metadata independent of source-file paths.

/**
 * pending → confirmed → shipping → delivered; pending/confirmed → cancelled.
 * Stock is taken when the order is placed and given back when it is cancelled.
 */
export const OrderStatus = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  SHIPPING: 'shipping',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/** `pending`: a payment (e.g. a PayOS link) was started but not completed. */
export const OrderPaymentStatus = {
  UNPAID: 'unpaid',
  PENDING: 'pending',
  PAID: 'paid',
  REFUNDED: 'refunded',
} as const;
export type OrderPaymentStatus =
  (typeof OrderPaymentStatus)[keyof typeof OrderPaymentStatus];

/** Same values as the reference spec; only cod and bank_transfer (PayOS) are accepted. */
export const PaymentMethod = {
  COD: 'cod',
  BANK_TRANSFER: 'bank_transfer',
  VNPAY: 'vnpay',
  MOMO: 'momo',
  ZALOPAY: 'zalopay',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

/** Allowed status changes by an admin (`PUT /orders/:id`). */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const MAX_ORDER_LINES = 20;
export const MAX_ORDER_ITEM_QUANTITY = 99;
