// Our own error texts, for when the server can't send one.
export const UNREACHABLE_MESSAGE = "Can't reach the server. Is `npm run server` running?"
export const INVALID_RESPONSE_MESSAGE = 'The server sent data in an unexpected format.'

// What the checkout tells the shopper. Errors from the server and Stripe come with their own text.
export const CHECKOUT_MESSAGES = {
  failed: (message: string) => `Couldn't start the checkout. ${message}`,
  missingSession: 'This page needs a payment to show. It opens by itself after you pay with Stripe.',
  notPaid: "Stripe hasn't confirmed this payment yet. Your cart is still saved.",
}
