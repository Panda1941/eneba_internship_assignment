import { getJson, postJson } from './client'

export type PaymentMethod = {
  id: string
  name: string
  description: string
  // How to get through the payment provider's test mode.
  testHint: string
}

export async function getPaymentMethods(signal?: AbortSignal): Promise<PaymentMethod[]> {
  return (await getJson<{ methods: PaymentMethod[] }>('/api/checkout/methods', signal)).methods
}

export type CheckoutRequest = {
  items: { offerId: number; quantity: number }[]
  method: string
  // What the buyer was shown. The API refuses if the real total differs.
  totalCents: number
}

// Reserves the keys and returns the page where the buyer pays for them.
export function startCheckout(request: CheckoutRequest, token: string): Promise<{ orderId: number; paymentUrl: string }> {
  return postJson('/api/checkout', request, token)
}
