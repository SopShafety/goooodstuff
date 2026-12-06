import type { PaymentMethod } from '../types';

/**
 * Normalizes persisted payment methods (including legacy values like 'apple-pay'
 * or 'paypal') safely to the active Thailand payment methods.
 */
export function normalizePaymentMethod(raw: unknown): PaymentMethod {
  if (raw === 'card') return 'card';
  return 'promptpay';
}

/**
 * Formats a booking's payment method cleanly for UI display on tickets and
 * booking cards, safely handling legacy localStorage values without crashing.
 */
export function formatPaymentMethodLabel(
  paymentMethod?: string | null,
  cardLast4?: string | null
): string {
  switch (paymentMethod) {
    case 'promptpay':
      return 'PromptPay';
    case 'card': {
      const digits = cardLast4?.replace(/\D/g, '').slice(-4);
      return digits ? `Card •••• ${digits}` : 'Card';
    }
    case 'apple-pay':
      return 'Apple Pay';
    case 'paypal':
      return 'PayPal';
    default:
      return 'PromptPay';
  }
}
